"""
report_copy.py — Textos do informe previo, escritos a partir dos DATOS.

Regra: cada frase sae dun número medido, case sempre comparado cos 20 equipos do grupo. Aquí non
hai "estilo de xogo" suposto: se a UDO presiona pouco ou ten pouco balón, dío. Se non hai datos
dabondo (inicio de tempada), o bloque queda máis curto; nunca se enche con tópicos.

Entrada: a resposta de /api/scouting (totais por xogador e equipo) e os partidos xogados.
"""
from __future__ import annotations
from math import exp

UDO = "UD Ourense"


def _n(x: float, d: int = 1) -> str:
    return f"{x:.{d}f}".replace(".", ",")


def _ord(r: int, que: str) -> str:
    """1 → 'o que máis', 3 → 'o 3º que máis'."""
    return f"o que {que}" if r == 1 else f"o {r}º que {que}"


# ------------------------------------------------------------------ medidas --
# id: (función sobre os totais do equipo, True se MÁIS é mellor)
MEDIDAS = {
    "xgf": (lambda e: e["xgf"] / e["pj"], True),
    "xga": (lambda e: e["xga"] / e["pj"], False),
    "remates": (lambda e: e["remates"] / e["pj"], True),
    "balon": (lambda e: 100 * e["pases"] / (e["pases"] + e["pasesRival"]), True),
    "curto": (lambda e: 100 * (1 - e["longos"] / e["pases"]), True),
    "acerto": (lambda e: 100 * e["pasesOk"] / e["pases"], True),
    "ppda": (lambda e: e["pasesRival"] / e["accionsDef"], False),
    "aereo": (lambda e: 100 * e["aeG"] / (e["aeG"] + e["aeP"]), True),
    "chan": (lambda e: 100 * (e["duG"] - e["aeG"]) / (e["duG"] + e["duP"] - e["aeG"] - e["aeP"]), True),
    "perdas": (lambda e: 100 * (e["dis"] + e["mal"]) / e["pases"], False),
    "regates": (lambda e: e["reO"] / e["pj"], True),
    "centros": (lambda e: e["ceT"] / e["pj"], True),
    "graves": (lambda e: e["erT"] + e["erG"] + e["penC"] + e["roj"], False),
}
_DE_XOGADORES = ("aeG", "aeP", "duG", "duP", "dis", "mal", "reO", "ceT", "erT", "erG", "penC", "roj")


class Liga:
    """Medidas de cada equipo e o seu posto no grupo."""

    def __init__(self, sc: dict, played: list[dict]):
        self.xog = [dict(zip(sc["cols"], x)) for x in sc["players"]]
        self.eq = {e["name"]: dict(e) for e in sc["teams"] if e["pj"]}
        slug = {e["slug"]: e for e in self.eq.values()}
        for e in self.eq.values():
            e.update(dict.fromkeys(_DE_XOGADORES, 0))
        for p in self.xog:
            if p["team"] in slug:
                for k in _DE_XOGADORES:
                    slug[p["team"]][k] += p[k]
        self.v = {k: {n: f(e) for n, e in self.eq.items()} for k, (f, _) in MEDIDAS.items()}
        self.lugar = {n: {True: [0, 0, 0, 0], False: [0, 0, 0, 0]} for n in self.eq}   # pj, puntos, gf, gc
        for m in played:
            h, a, hg, ag = m["home"], m["away"], int(m["hg"]), int(m["ag"])
            for t, casa, f, c in ((h, True, hg, ag), (a, False, ag, hg)):
                if t in self.lugar:
                    x = self.lugar[t][casa]
                    x[0] += 1; x[1] += 3 if f > c else 1 if f == c else 0; x[2] += f; x[3] += c

    def val(self, t: str, k: str) -> float:
        return self.v[k][t]

    def maior(self, t: str, k: str) -> int:
        """Posto de maior a menor valor (1 = o que máis ten)."""
        return 1 + sum(x > self.v[k][t] for x in self.v[k].values())

    def menor(self, t: str, k: str) -> int:
        return 1 + sum(x < self.v[k][t] for x in self.v[k].values())

    def bo(self, t: str, k: str) -> int:
        """1 = o mellor do grupo nesa medida."""
        return self.maior(t, k) if MEDIDAS[k][1] else self.menor(t, k)

    def ppp(self, t: str, casa: bool) -> tuple[float, int] | None:
        """(puntos por partido, posto) na casa ou fóra."""
        x = self.lugar[t][casa]
        if x[0] < 3:
            return None
        v = x[1] / x[0]
        return v, 1 + sum(y[casa][1] / y[casa][0] > v for y in self.lugar.values() if y[casa][0])

    def perigo(self, t: str) -> list[dict]:
        """Os que máis perigo xeran (xG + xA), con 450 minutos ou máis."""
        s = self.eq[t]["slug"]
        return sorted((p for p in self.xog if p["team"] == s and p["min"] >= 450), key=lambda p: -(p["xg"] + p["xa"]))


# --------------------------------------------------------------- entrada -----
def entrada(liga: Liga | None, rival: str, casa: bool, pw: int, pd: int, pl: int) -> str:
    if pw >= pl + 10:
        t = f"A UDO é favorita ({pw} % de opcións de gañar)."
    elif pl >= pw + 10:
        t = f"O rival é favorito: {pl} % de opcións fronte ao {pw} % da UDO."
    else:
        t = f"Partido igualado: {pw} % de opcións para a UDO, {pd} % de empate e {pl} % para o rival."
    if liga and rival in liga.eq and UDO in liga.eq:
        nos, eles = liga.ppp(UDO, casa), liga.ppp(rival, not casa)
        if nos and eles:
            ca, cb = ("Na casa", "fóra") if casa else ("Fóra", "na casa")
            t += (f" {ca}, a UDO suma {_n(nos[0], 2)} puntos por partido ({nos[1]}º do grupo);"
                  f" o rival, {_n(eles[0], 2)} {cb} ({eles[1]}º).")
    return t


# ------------------------------------------------- que funciona / que evitar --
def _favor(l: Liga, r: str) -> list[tuple]:
    """Puntos febles do rival: (peso, feito, consello). Só se está entre os 7 peores nesa medida."""
    v, out = (lambda k, t=r: l.val(t, k)), []

    def feble(k):
        return 21 - l.bo(r, k)          # 1 = o peor do grupo

    def pon(k, feito, consello, nosa=None):
        if feble(k) <= 7:
            forza = (8 - feble(k)) + (max(0, 8 - l.bo(UDO, nosa)) * 0.6 if nosa else 0)
            out.append((forza, feito, consello))

    pon("xga", f"Concede {_n(v('xga'), 2)} xG por partido: é {_ord(l.maior(r, 'xga'), 'máis')}.",
        "Rematar máis: é unha defensa que deixa ocasións a case todos.", "xgf")
    # só é vantaxe se a UDO é mellor ca el
    if v("aereo", UDO) >= v("aereo") + 2:
        pon("aereo", f"Só gaña o {_n(v('aereo'), 0)} % dos duelos aéreos, {_ord(l.menor(r, 'aereo'), 'menos')}; a UDO, o {_n(v('aereo', UDO), 0)} %.",
            "Buscar centros, saques de esquina e faltas laterais: por arriba sofre.", "aereo")
    pouco = l.bo(UDO, "ppda") >= 14
    pon("perdas", f"Perde {_n(v('perdas'))} balóns por cada 100 pases, {_ord(l.maior(r, 'perdas'), 'máis')}.",
        "Apertar máis do habitual: a UDO presiona pouco e este rival perde balóns." if pouco
        else "Apertar ao que recibe de costas: é un equipo que perde balóns.", "ppda")
    pon("acerto", f"Falla moitos pases: acerta o {_n(v('acerto'), 0)} %, {_ord(l.menor(r, 'acerto'), 'menos')}.",
        "Gañar as segundas xogadas: moitos dos seus pases acaban en balón dividido.", "chan")
    pon("chan", f"Gaña só o {_n(v('chan'), 0)} % dos duelos polo chan, {_ord(l.menor(r, 'chan'), 'menos')}.",
        "Encarar no un contra un, sobre todo preto da área.", "chan")
    pon("graves", f"Regala: {int(v('graves'))} erros graves (penaltis, vermellas ou fallos que deixan rematar), {_ord(l.maior(r, 'graves'), 'máis')}.",
        "Non dar ningunha xogada por perdida: comete erros graves con frecuencia.")
    pon("ppda", f"Deixa xogar: permite {_n(v('ppda'))} pases antes de cada acción defensiva, {_ord(l.maior(r, 'ppda'), 'máis')}.",
        "Saír xogando desde atrás: é dos que menos presionan.", "curto")
    e = l.eq[r]
    if e["xga"] - e["ga"] >= 3:
        out.append((4 + (e["xga"] - e["ga"]) / 3, f"Encaixou {e['ga']} goles con {_n(e['xga'])} xG en contra: permite máis do que di o marcador.",
                    "Insistir aínda que non entre: concede máis do que encaixa."))
    return sorted(out, key=lambda x: -x[0])


def _nosas(l: Liga) -> list[tuple]:
    """Argumentos propios, para completar cando o rival ten poucos puntos febles."""
    e, out = l.eq[UDO], []
    if e["xgf"] - e["gf"] >= 3:
        out.append((3.5, f"A UDO marcou {e['gf']} goles con {_n(e['xgf'])} xG: co mesmo xogo, o normal é marcar máis.",
                    "Non renunciar ao remate polas rachas: o normal é que a puntería mellore."))
    ps = l.perigo(UDO)
    if ps:
        p = ps[0]
        out.append((3, f"{p['name']} é quen máis perigo xera na UDO: {_n(p['xg'])} xG e {_n(p['xa'])} xA en {p['min']} minutos.",
                    f"Que o balón chegue a {p['name']} no último terzo."))
    k = min((k for k in MEDIDAS if k not in ("graves", "xga", "xgf")), key=lambda k: l.bo(UDO, k))
    nome = {"remates": "remates por partido", "balon": "tempo de balón", "curto": "pases curtos", "acerto": "acerto no pase", "ppda": "presión",
            "aereo": "duelos aéreos", "chan": "duelos polo chan", "perdas": "coidado do balón", "regates": "regates", "centros": "centros"}[k]
    out.append((2, f"No que mellor está a UDO é en {nome}: {l.bo(UDO, k)}ª do grupo.", f"Levar o partido ao que mellor facemos: {nome}."))
    return out


def _contra(l: Liga, r: str) -> list[tuple]:
    """Ameazas do rival e fallos propios: (peso, feito, consello)."""
    v, out = (lambda k, t=r: l.val(t, k)), []
    ps = l.perigo(r)
    if ps:
        p = ps[0]
        g = f"{p['gol']} gol{'es' if p['gol'] != 1 else ''} e {p['asi']} asistencia{'s' if p['asi'] != 1 else ''}"
        out.append((9, f"Ollo con {p['name']}: {g}, con {_n(p['xg'])} xG e {_n(p['xa'])} xA.", f"Non deixar recibir solto a {p['name']} preto da área."))

    def forte(k, feito, consello, nosa=None):
        b = l.bo(r, k)
        if b <= 7:
            debil = max(0, l.bo(UDO, nosa) - 13) * 0.6 if nosa else 0
            out.append((8 - b + debil, feito, consello))

    forte("xgf", f"Xera {_n(v('xgf'), 2)} xG por partido: é {_ord(l.maior(r, 'xgf'), 'máis')}.", "Defender con xente por detrás do balón: chega moito e con perigo.", "xga")
    forte("aereo", f"Gaña o {_n(v('aereo'), 0)} % dos duelos aéreos, {_ord(l.maior(r, 'aereo'), 'máis')}; a UDO, o {_n(v('aereo', UDO), 0)} %.",
          "Evitar faltas laterais e saques de esquina: por arriba é dos mellores.", "aereo")
    forte("ppda", f"Aperta arriba: só permite {_n(v('ppda'))} pases por acción defensiva, {_ord(l.menor(r, 'ppda'), 'menos')}.",
          "Non arriscar na saída: se aperta, xogar en longo.", "perdas")
    forte("regates", f"Completa {_n(v('regates'))} regates por partido, {_ord(l.maior(r, 'regates'), 'máis')}.", "Axudas nas bandas: non deixar sós aos laterais no un contra un.", "chan")
    forte("centros", f"Centra moito: {_n(v('centros'), 0)} veces por partido, {_ord(l.maior(r, 'centros'), 'máis')}.", "Pechar as bandas: busca o centro unha e outra vez.", "aereo")
    forte("balon", f"Adoita ter o balón ({_n(v('balon'), 0)} % dos pases do partido, {l.maior(r, 'balon')}º do grupo).", "Xuntar liñas e ter paciencia: haberá tramos longos sen balón.", "balon")
    if l.bo(UDO, "graves") >= 14:
        n = int(l.val(UDO, "graves"))
        out.append((l.bo(UDO, "graves") - 13, f"Os regalos propios: a UDO leva {n} erros graves, {_ord(l.maior(UDO, 'graves'), 'máis')}.",
                    "Nada de riscos na nosa área: os erros graves xa custaron puntos."))
    e = l.eq[r]
    if len(out) < 2 and e["gf"] - e["xgf"] >= 3:
        out.append((3, f"Marca máis do que xera ({e['gf']} goles con {_n(e['xgf'])} xG): calquera ocasión pode custar.", "Non conceder remates cómodos: está moi acertado."))
    if len(out) < 2:
        x = l.bo(UDO, "xga")
        out.append((1, f"A UDO concede {_n(l.val(UDO, 'xga'), 2)} xG por partido ({l.maior(UDO, 'xga')}ª que máis).", "Reducir os remates en contra dentro da área."))
    return sorted(out, key=lambda x: -x[0])


def claves(liga: Liga | None, rival: str, seed: int = 0) -> tuple[list[str], list[str], list[str]]:
    """(que funciona, que evitar, consellos). Os consellos son o que facer con eses mesmos feitos."""
    if not liga or rival not in liga.eq or UDO not in liga.eq or min(liga.eq[rival]["pj"], liga.eq[UDO]["pj"]) < 4:
        return [], [], []
    febles = _favor(liga, rival)[:2]
    nosas = _nosas(liga)
    k = seed % len(nosas)                            # os argumentos propios rotan coas xornadas
    a = (febles + nosas[k:] + nosas[:k])[:3]
    b = _contra(liga, rival)[:3]
    ameaza = next((x for x in b if not x[1].startswith("Ollo con")), b[0])     # mellor unha do equipo
    return [x[1] for x in a], [x[1] for x in b], [x[2] for x in a[:2]] + [ameaza[2]]


# ------------------------------------------------------- como será o partido --
def como_sera(liga: Liga | None, rival: str, lam_h: float, lam_a: float) -> str:
    goles = lam_h + lam_a
    t = f"Espéranse {_n(goles)} goles: probabilidade de tres ou máis, {round(100 * (1 - exp(-goles) * (1 + goles + goles ** 2 / 2)))} %."
    if not liga or rival not in liga.eq or UDO not in liga.eq:
        return t
    nb, rb = liga.val(UDO, "balon"), liga.val(rival, "balon")
    if abs(nb - rb) < 3:
        b = f"Ningún dos dous adoita mandar máis ca o outro no balón (UDO {_n(nb, 0)} %, rival {_n(rb, 0)} %)."
    elif rb > nb:
        b = f"O normal é que o balón sexa do rival: ten o {_n(rb, 0)} % de media e a UDO, o {_n(nb, 0)} % ({liga.maior(UDO, 'balon')}ª)."
    else:
        b = f"O normal é que a UDO teña máis balón: {_n(nb, 0)} % de media fronte ao {_n(rb, 0)} % do rival."
    c, p = liga.maior(rival, "curto"), liga.bo(rival, "ppda")
    estilo = "xoga en curto" if c <= 7 else "xoga directo" if c >= 14 else "mestura xogo curto e longo"
    presion = "presiona arriba" if p <= 7 else "presiona pouco" if p >= 14 else "presiona o xusto"
    nos = liga.bo(UDO, "ppda")
    propia = f" A UDO é {'a que menos presiona' if nos == len(liga.eq) else f'a {nos}ª que máis presiona'} do grupo ({_n(liga.val(UDO, 'ppda'))} pases do rival por acción defensiva)."
    return f"{b} O rival {estilo} e {presion}.{propia} {t}"


# --------------------------------------------------------------- escenarios --
def primeiro_gol(lam_nos: float, lam_eles: float, marcamos: bool, pasos: int = 90) -> tuple[int, int, int]:
    """
    (vitoria, empate, derrota) da UDO en % se o primeiro gol é noso (ou deles), co ritmo de goles
    previsto. Súmase sobre o minuto no que pode chegar ese primeiro gol.
    """
    from .models.montecarlo import _poisson_pmf
    import numpy as np
    tot, acc = 0.0, np.zeros(3)
    for i in range(pasos):
        t = (i + 0.5) / pasos
        w = exp(-(lam_nos + lam_eles) * t)                       # ninguén marcou antes
        g = np.outer(_poisson_pmf(max(lam_nos * (1 - t), 1e-6), 8), _poisson_pmf(max(lam_eles * (1 - t), 1e-6), 8))
        d = 1 if marcamos else -1
        x, y = np.indices(g.shape)
        dif = x - y + d
        acc += w * np.array([g[dif > 0].sum(), g[dif == 0].sum(), g[dif < 0].sum()])
        tot += w
    a, b, _ = (round(100 * float(z)) for z in acc / tot)
    return a, b, 100 - a - b


def escenarios(liga: Liga | None, rival: str, lam_nos: float, lam_eles: float) -> tuple[str, str]:
    v, e, d = primeiro_gol(lam_nos, lam_eles, True)
    v2, e2, d2 = primeiro_gol(lam_nos, lam_eles, False)
    a = f"Vitoria {v} %, empate {e} %, derrota {d} %."
    b = f"Vitoria {v2} %, empate {e2} %, derrota {d2} %."
    if liga and rival in liga.eq and UDO in liga.eq:
        xga, r = liga.val(rival, "xga"), liga.bo(rival, "xga")
        at = liga.maior(rival, "xgf")
        a += (f" {'Tocará defender: o rival xera' if at <= 7 else 'O rival non xera moito:' if at >= 14 else 'O rival xera'}"
              f" {_n(liga.val(rival, 'xgf'), 2)} xG por partido ({at}º do grupo).")
        b += (f" Para remontar, o rival concede {_n(xga, 2)} xG por partido "
              f"({'das defensas máis firmes' if r <= 6 else 'das defensas que máis conceden' if r >= 15 else 'na media do grupo'}).")
    return a, b
