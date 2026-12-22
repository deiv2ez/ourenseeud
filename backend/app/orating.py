"""
orating.py — oRating v3: nota de rendemento por xogador e partido (0-10).

IDEA (adaptada do proxecto de HQE sobre os ratings de NBA 2K):
  1. Todas as accións se traducen a UNHA soa unidade: goles que engaden ou evitan.
  2. Cada acción cóntase UNHA vez (Sofascore mete aéreos, entradas, regates e faltas dentro
     de "duelos": aquí úsanse por separado e o total de duelos non se suma).
  3. O pase mídese SOBRE O ESPERADO segundo onde se dá (campo propio, rival, longo).
  4. Compárase co xogador medio DA LIGA no mesmo rol e cos mesmos minutos.
  5. A escala sae dos percentís reais do Grupo 1, non de axustar pesos a ollo.

DOUS NIVEIS DE DATOS, mesma escala:
  · completo: extracto JSON do script do panel (xG, xA, intercepcións, paradas...).
  · básico:   volcado clásico (goles, asist., pases, duelos, aéreos, entradas). Os seus pesos
              están axustados para aproximar o valor completo. En porteiros é POUCO fiable.

As constantes da liga están en data/orating_calib.json (xéranse con
scripts/calibrar_orating.py). Os pesos (W) son criterio futbolístico razoado, NON un axuste:
probouse a optimizalos con 32.768 combinacións de Sobol e sobreaxustaban (ver PROCESO.md).
"""
import json
import math
import re
import unicodedata
from pathlib import Path

# ---------------------------------------------------------------- pesos --------
# Goles que engade (ou evita) cada unidade de acción. Nas accións negativas a variable xa
# leva o signo menos, así que TODOS os pesos son positivos.
W = {
    # creación e remate
    "xg": 0.60, "gol_extra": 0.35, "pen": 0.35, "xa": 0.50, "asist_extra": 0.12, "pen_prov": 0.30,
    # balón
    "pase_exp": 0.020, "pase_campo": 0.003, "centro_exp": 0.030, "regate": 0.015, "regate_f": 0.012,
    "conduccion": 0.040, "falta_rec": 0.008, "perdida": 0.012,
    # defensa
    "entrada": 0.025, "superado": 0.015, "intercep": 0.022, "recup": 0.008, "despeje": 0.010,
    "bloqueo": 0.012, "aereo": 0.014, "aereo_p": 0.012, "falta": 0.008,
    # erros graves e definición: pesan menos do que custan en goles, porque case non se repiten
    # dun partido a outro. Con 0.45 un penalti mandaba a nota ao percentil 4 da liga; Sofascore
    # déixao no 24. Con 0.15 queda nese nivel (v3.1)
    "error_tiro": 0.05, "error_gol": 0.15, "pen_com": 0.15, "roja": 0.15,
    # porteiro
    "parada": 0.70, "porteria": 0.025,
    # o que lle pasou ao equipo mentres el estaba no campo (goles e xG a medias)
    "equipo": 0.50,
}
# canto conta o ataque / a defensa do equipo segundo o rol
EQ_ATT = {"D": 0.5, "M": 1.0, "F": 1.3, "G": 0.0}
EQ_DEF = {"D": 1.5, "M": 1.0, "F": 0.5, "G": 1.0}

# As accións defensivas dos defensas ocorren máis preto da propia portería: valen máis.
# Con x1.5 a nota dos defensas é máis estable e depende menos do equipo; con x2 xa premia
# de máis aos centrais (v3.3, ver PROCESO.md).
DEFENSIVAS = ("entrada", "intercep", "recup", "despeje", "bloqueo", "aereo", "aereo_p")
PESO_DEFENSAS = 1.5
PENALTI_PARADO = 0.5 * 0.76   # medio crédito: parar un penalti é, en boa parte, azar

NOTA_CERO_MIN = 5.0       # nota de quen case non xogou
K_MINUTOS = 2.0           # peso dos minutos na nota de tempada (0 = só calidade)
PESO_GOLES = 0.30         # na nota de tempada: goles achegados fronte a notas de partido
MIN_PROVISIONAL = 270     # por debaixo, a nota de tempada é provisional
# Porteiros: o 97 % da súa nota son goles evitados, e en media tempada só ≈25 % diso é sinal
# (nos xogadores de campo, ≈56 %). A nota de TEMPADA achégase ao 5.5 por √(0.25/0.56).
EVIDENCIA_PORTEIRO = 0.7
SD_PARTIDO = 1.25         # canto varía a nota dun mesmo xogador dun partido a outro (liga)

_CAL_FILE = Path(__file__).resolve().parent.parent / "data" / "orating_calib.json"
_CAL = None


def calib() -> dict:
    global _CAL
    if _CAL is None:
        _CAL = json.loads(_CAL_FILE.read_text(encoding="utf-8"))
    return _CAL


# -------------------------------------------------------------- variables ------
def features(p: dict, ep: list, gol90: float) -> dict:
    """Accións dun partido (datos completos) → variables mutuamente excluíntes."""
    s = p["s"]
    g = lambda k: s.get(k) or 0.0
    pos, m = p["pos"], p["mins"]
    poe = g("pOk") - (ep[0] * g("poT") + ep[1] * g("prT") + ep[2] * g("lbT"))
    npxg = max(0.0, g("xg") - 0.79 * g("penT"))
    base = gol90 * m / 90
    por = pos == "G"
    f = {
        "xg": npxg, "gol_extra": g("gol") - g("penG") - npxg, "pen": g("penG") - 0.72 * g("penT"),
        "xa": g("xa"), "asist_extra": g("asi") - g("xa"), "pen_prov": g("penP"),
        "pase_exp": poe, "pase_campo": g("prO") if poe >= 0 else 0.0,
        "centro_exp": g("ceO") - 0.237 * g("ceT"),
        "regate": g("reO"), "regate_f": -(g("reT") - g("reO")), "conduccion": g("con") / 100,
        "falta_rec": g("faR"), "perdida": -(g("dis") + 0.5 * g("mal")),
        "entrada": g("enO"), "superado": -g("sup"), "intercep": g("int"), "recup": g("rec"),
        "despeje": g("des"), "bloqueo": g("blo"), "aereo": g("aeG"), "aereo_p": -g("aeP"),
        "falta": -g("fal"), "error_tiro": -g("erT"), "error_gol": -(g("erG") + g("pp")),
        "pen_com": -g("penC"), "roja": -g("roj"),
        "parada": g("gpr") - PENALTI_PARADO * g("pps") if por else 0.0,
        "porteria": (g("sal") + g("lib") + 0.5 * g("pun")) if por else 0.0,
        "equipo": (EQ_ATT[pos] * ((g("gfC") + g("xfC")) / 2 - base)
                   - EQ_DEF[pos] * ((g("gcC") + g("xcC")) / 2 - base)) / 11,
    }
    if pos == "D":
        for k in DEFENSIVAS:
            f[k] *= PESO_DEFENSAS
    return f


def features_basicas(p: dict) -> dict:
    """O mesmo co volcado clásico. Os duelos inclúen aéreos e entradas: descóntanse."""
    g = lambda k: p.get(k) or 0
    perd = max(0, g("duels_tot") - g("duels_won"))
    aer_p = max(0, g("aerial_tot") - g("aerial_won"))
    return {
        "gol": g("goals"), "asist": g("assists"), "pase_ok": g("pass_ok"),
        "pase_f": -max(0, g("pass_tot") - g("pass_ok")),
        "aer_g": g("aerial_won"), "aer_p": -aer_p, "ent": g("tackles_won"),
        "duelo_g": max(0, g("duels_won") - g("aerial_won") - g("tackles_won")),
        "duelo_p": -max(0, perd - aer_p),
    }


# ------------------------------------------------------------- valor e nota ----
BLOQUES = {
    "ataque": ("xg", "gol_extra", "pen", "xa", "asist_extra", "pen_prov"),
    "balon": ("pase_exp", "pase_campo", "centro_exp", "regate", "regate_f", "conduccion", "falta_rec", "perdida"),
    "defensa": ("entrada", "superado", "intercep", "recup", "despeje", "bloqueo", "aereo", "aereo_p", "falta"),
    "erros": ("error_tiro", "error_gol", "pen_com", "roja"),
    "porteria": ("parada", "porteria"),
    "equipo": ("equipo",),
}


def desglose(p: dict) -> dict:
    """De onde sae a nota: goles sobre a media do rol por bloque (só con datos completos)."""
    c = calib()
    pos = p["pos"] if p.get("pos") in ("G", "D", "M", "F") else "M"
    m = p.get("mins") or 0
    f = features({**p, "pos": pos, "mins": m}, c["ep"], c["gol90"])
    mu = c["media90"][pos]
    return {b: sum(W[k] * f[k] - mu[k] * m / 90 for k in ks) for b, ks in BLOQUES.items()}


def valor(p: dict) -> float:
    """Goles engadidos respecto do xogador MEDIO da liga no seu rol cos mesmos minutos."""
    c = calib()
    pos = p["pos"] if p.get("pos") in ("G", "D", "M", "F") else "M"
    m = p.get("mins") or 0
    if p.get("s"):
        return sum(desglose(p).values())
    b = c["basico"][pos]
    f = features_basicas(p)
    return sum(b["w"][k] * v for k, v in f.items()) - b["media90"] * m / 90


def _escala(v: float, anclas: list) -> float:
    """Percentís da liga → nota. Lineal entre anclas; nas puntas achégase a 0/10 sen chegar."""
    xs, ys = [a[0] for a in anclas], [a[1] for a in anclas]
    if v <= xs[0]:
        k = (ys[1] - ys[0]) / (xs[1] - xs[0]) / ys[0]
        return ys[0] * math.exp(k * (v - xs[0]))
    if v >= xs[-1]:
        k = (ys[-1] - ys[-2]) / (xs[-1] - xs[-2]) / (10 - ys[-1])
        return 10 - (10 - ys[-1]) * math.exp(-k * (v - xs[-1]))
    for (x0, y0), (x1, y1) in zip(anclas, anclas[1:]):
        if v <= x1:
            return y0 + (y1 - y0) * (v - x0) / (x1 - x0)
    return ys[-1]


def nota_exacta(p: dict) -> float:
    c = calib()
    pos = p["pos"] if p.get("pos") in ("G", "D", "M", "F") else "M"
    # con 0 minutos a nota é 5.0; ese punto de partida esvaécese ata os 90'
    falta = max(0.0, 1 - (p.get("mins") or 0) / 90)
    return _escala(valor(p) + c["cero"][pos] * falta, c["anclas"][pos])


def orating(p: dict) -> float:
    """Nota 0-10 do partido (1 decimal)."""
    return round(nota_exacta(p), 1)


def achega(p: dict) -> float:
    """
    Goles engadidos por riba dun SUBSTITUTO: o nivel do 10% máis baixo dos habituais da
    liga. Valora calidade E minutos → mide canto IMPORTA cada xogador, non só como xoga.
    """
    return valor(p) + calib()["substituto90"] * (p.get("mins") or 0) / 90


def bruto_tempada(recs: list[dict], partidos_equipo: int, pos: str) -> tuple[float, float]:
    """
    Dúas medidas da tempada, por 90' e respecto do nivel 5.0: (notas de partido, goles).
    O divisor suma os minutos que puido xogar o equipo: a igual nivel, conta máis quen xogou
    máis, e quen xogou pouco queda preto do nivel 5.0 dun partido (≈4,6 na escala de tempada).
    """
    n = max(partidos_equipo, 1)
    mins = sum(r["mins"] for r in recs)
    div = mins + K_MINUTOS * 90 * n
    c = calib()
    cero, sub = c["cero"][pos] / 90, c["substituto90"] / 90
    notas = sum(r["mins"] * (r["orating"] - NOTA_CERO_MIN) for r in recs) / div
    goles = sum((r.get("achega") or 0) - (sub + cero) * r["mins"] for r in recs) / div * 90
    return notas, goles


def tempada(recs: list[dict], partidos_equipo: int | None = None) -> dict:
    """
    Agrega partidos ({orating, mins, achega, pos}) nunha nota de tempada con ESCALA PROPIA:
    compárase coas tempadas dos demais do seu posto, non con partidos soltos (unha media de
    partidos sempre queda preto do 5 e non distingue unha gran tempada).
      nota   = 70 % notas de partido + 30 % goles achegados, con peso dos minutos
      media  = media simple das notas de partido, ponderada por minutos
      achega = goles sobre o substituto
      marxe  = ±1 erro típico da nota, na súa escala
    """
    v = [{**r, "mins": r.get("mins") or 0} for r in recs if r.get("orating") is not None]
    if not v:
        return {"nota": None, "media": None, "achega": None, "mins": 0, "partidos": 0, "marxe": None,
                "provisional": True, "completo": False}
    mins = sum(r["mins"] for r in v)
    n = max(partidos_equipo or 0, len(v))
    peso: dict = {}
    for r in v:
        k = r.get("pos") if r.get("pos") in ("G", "D", "M", "F") else "M"
        peso[k] = peso.get(k, 0) + r["mins"]
    pos = max(peso, key=peso.get)
    c = calib()["tempada"]
    notas, goles = bruto_tempada(v, n, pos)
    # con poucas xornadas as medias dispersan máis; este factor mantén a escala toda a tempada
    ancho = math.sqrt(1 - c["ruido"] / c["xornadas"] + c["ruido"] / n)
    x = ((1 - PESO_GOLES) * notas / c["sd_notas"] + PESO_GOLES * goles / c["sd_goles"]) / ancho
    anclas = c["anclas"][pos]
    if pos == "G":
        medio = next(a for a, y in anclas if y == 5.5)
        anclas = [[medio + (a - medio) / EVIDENCIA_PORTEIRO, y] for a, y in anclas]
    nota = _escala(x, anclas)
    div = mins + K_MINUTOS * 90 * n
    se = SD_PARTIDO * math.sqrt(sum(r["mins"] ** 2 for r in v)) / div / c["sd_notas"] / ancho
    marxe = (_escala(x + se, anclas) - _escala(x - se, anclas)) / 2
    ach = [r["achega"] for r in v if r.get("achega") is not None]
    return {"nota": round(nota, 1), "media": round(sum(r["mins"] * r["orating"] for r in v) / mins, 1) if mins else None,
            "achega": round(sum(ach), 1) + 0.0 if ach else None, "mins": mins, "partidos": len(v),
            "marxe": round(marxe, 1), "provisional": mins < MIN_PROVISIONAL,
            "completo": all(r.get("completo") for r in v)}


def _palabras(nome: str) -> frozenset:
    x = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode().lower()
    return frozenset(x.replace(".", " ").replace("-", " ").split())


def mesmo_xogador(a: dict, b: dict) -> bool:
    """
    Sofascore ás veces abre dúas fichas para a mesma persoa ("Hugo Rios" / "Hugo Ríos Coto").
    Únense só se son do mesmo equipo, o nome dunha está contido no da outra (con dúas palabras
    ou máis en común) e NUNCA coincidiron nun partido. a, b: {name, recs:[{jornada}]}.
    """
    x, y = _palabras(a["name"]), _palabras(b["name"])
    if not (x <= y or y <= x) or len(x & y) < 2:
        return False
    return not {r["jornada"] for r in a["recs"]} & {r["jornada"] for r in b["recs"]}


# ---------------------------------------------------- volcado clásico ----------
_PASS = re.compile(r'^(\d+)/(\d+)')
_VW = re.compile(r'^(\d+)\s*\((\d+)\)$')   # "19 (6)" → total 19, gañados 6
_MIN = re.compile(r"^\d+'$")
_INT = re.compile(r'^\d+$')


def parse_player(cells: list[str]) -> dict | None:
    """Parsea unha fila de xogador. Devolve None se non hai datos de pases fiables."""
    cells = [c.strip() for c in cells]
    if not cells or not cells[0]:
        return None
    name = cells[0]
    pos = next((c for c in reversed(cells) if c in ("D", "M", "F", "G")), "M")
    min_cell = next((c for c in cells if _MIN.match(c)), "90'")
    mins = int(min_cell.rstrip("'"))
    # índice dos pases (áncora)
    pi = next((i for i, c in enumerate(cells) if _PASS.match(c)), None)
    if pi is None:
        return None
    pm = _PASS.match(cells[pi])
    pass_ok, pass_tot = int(pm.group(1)), int(pm.group(2))
    # goles/asistencias: enteiros simples antes dos pases
    pre = [c for c in cells[1:pi] if _INT.match(c)]
    goals = int(pre[0]) if len(pre) >= 1 else 0
    assists = int(pre[1]) if len(pre) >= 2 else 0
    # duelos/aéreos/tackles: celas "N (M)" despois dos pases
    post = [c for c in cells[pi + 1:] if _VW.match(c)]

    def vw(s):
        m = _VW.match(s)
        return int(m.group(1)), int(m.group(2))

    dt = dw = at = aw = tk_w = 0
    if len(post) >= 1:
        dt, dw = vw(post[0])        # duelos terrestres: total, gañados
    if len(post) >= 2:
        at, aw = vw(post[1])        # aéreos
    if len(post) >= 3:
        _, tk_w = vw(post[2])       # tackles: só nos interesan os gañados
    return {
        "name": name, "pos": pos, "mins": mins,
        "goals": goals, "assists": assists,
        "pass_ok": pass_ok, "pass_tot": pass_tot,
        "duels_tot": dt, "duels_won": dw,
        "aerial_tot": at, "aerial_won": aw,
        "tackles_won": tk_w,
    }


def _con_nota(p: dict) -> dict:
    p["oRating"] = orating(p)
    p["achega"] = round(achega(p), 3)
    return p


def parse_lineup(raw: str) -> list[dict]:
    """Volcado clásico dun equipo (unha liña por xogador, separada por tabuladores)."""
    out = []
    for line in raw.split("\n"):
        if not line.strip() or line.startswith("textStyle"):
            continue
        p = parse_player(line.split("\t"))
        if p is not None:
            out.append(_con_nota(p))
    return out


# ---------------------------------------------------- extracto completo --------
FORMATO = "orating3"


def e_completo(raw: str) -> bool:
    return raw.lstrip().startswith("{")


def expandir(name: str, pos: str, mins: int, s: dict) -> dict:
    """Datos completos dun partido → rexistro con nota e cos campos clásicos que usa a ficha."""
    s = {k: v for k, v in s.items() if v}
    g = lambda k: int(s.get(k) or 0)
    return _con_nota({
        "name": name, "pos": pos, "mins": int(mins),
        "goals": g("gol"), "assists": g("asi"), "pass_ok": g("pOk"), "pass_tot": g("pTo"),
        "duels_tot": g("duG") + g("duP"), "duels_won": g("duG"),
        "aerial_tot": g("aeG") + g("aeP"), "aerial_won": g("aeG"),
        "tackles_won": g("enO"), "s": s,
    })


def parse_completo(raw: str) -> list[dict]:
    """
    Extracto JSON do script do panel, cun ou varios partidos. Devolve
    [{jornada, home, away, team, event_id, players:[...]}], unha entrada por equipo e partido.
    `team` é None nos extractos vellos, que só traían a UDO. Lanza ValueError se non é válido.
    """
    try:
        d = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise ValueError(f"JSON incompleto ou cortado: {exc}")
    if d.get("fmt") != FORMATO or not d.get("matches"):
        raise ValueError("Non é un extracto oRating v3.")
    out = []
    for mt in d["matches"]:
        players = []
        for x in mt["players"]:
            p = expandir(x["n"], x["p"], x["m"], x["s"])
            if x.get("i"):
                p["id"] = int(x["i"])
            players.append(p)
        out.append({"jornada": int(mt["j"]), "home": mt["h"], "away": mt["a"],
                    "team": mt.get("t"), "event_id": mt.get("e"), "players": players})
    return out
