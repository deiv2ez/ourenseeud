"""
scouting.py — Datos da sección Scouting: unha fila por xogador dos 20 equipos e unha por
equipo, con TOTAIS da tempada. Os /90, percentís, filtros e parecidos calcúlaos o navegador
(lib/scout.js), para que filtrar e cambiar de gráfica sexa inmediato.

Funcións puras: main.py le os datos, chama aquí e garda o resultado en memoria.
"""
from . import orating as _or

# Sumas que viaxan ao navegador (claves do extracto de Sofascore, ver lib/extractor.js)
SUMAS = ("gol", "penG", "penT", "xg", "asi", "xa", "kp", "tir", "pOk", "pTo", "prT", "poT", "lbT",
         "ceO", "ceT", "reO", "reT", "con", "faR", "fal", "dis", "mal", "enO", "sup", "int", "rec",
         "des", "blo", "aeG", "aeP", "duG", "duP", "erT", "erG", "pp", "penC", "roj",
         "par", "gpr", "gcC", "sal", "lib")
BLOQUES = ("ataque", "balon", "defensa", "erros", "porteria", "equipo")

# Minutos "de proba" que se engaden ao impacto por 90: con pouca mostra achégase á media do
# posto. Saen da fiabilidade medida entre metades da tempada (campo 56 %, porteiros 25 %).
K_IMPACTO = {"G": 3000, "D": 800, "M": 800, "F": 800}

COLS = ("key", "team", "name", "pos", "min", "pj", "nota", "media", "marxe", "achega", "prov",
        "valor", "impacto", *BLOQUES, *SUMAS)


def fila_xogador(key: str, slug: str, name: str, pos: str, recs: list[dict], partidos: int) -> list:
    """recs: actuacións dun xogador, como as devolve _recs_equipo. Devolve os valores na orde de COLS."""
    suma = dict.fromkeys(SUMAS, 0.0)
    blo = dict.fromkeys(BLOQUES, 0.0)
    for r in recs:
        for b, v in _or.desglose(r["detail"]).items():
            blo[b] += v
        for k in SUMAS:
            suma[k] += r["detail"]["s"].get(k) or 0
    t = _or.tempada(recs, partidos)      # a mesma nota que na ficha
    valor = sum(blo.values())
    lim = lambda x, d=2: int(x) if x == int(x) else round(x, d)
    return [key, slug, name, pos, t["mins"], t["partidos"], t["nota"], t["media"], t["marxe"], t["achega"],
            t["provisional"], round(valor, 3), round(valor / (t["mins"] + K_IMPACTO[pos]) * 90, 4),
            *(round(blo[b], 3) for b in BLOQUES), *(lim(suma[k]) for k in SUMAS)]


def fila_equipo(slug: str, name: str, filas: list[dict], rivais: list[dict], res: list[dict]) -> dict:
    """
    Totais dun equipo. filas/rivais: actuacións propias e dos rivais nos mesmos partidos
    [{jornada, players}]. res: un dict por partido {gf, ga, xgf, xga, pos}, coas claves que haxa.
    """
    def suma(fs, *ks, so=None):
        return sum(x["s"].get(k) or 0 for f in fs for x in f["players"] if so is None or x["pos"] == so for k in ks)

    tot = lambda k: round(sum(r.get(k) or 0 for r in res), 2)
    pos = [r["pos"] for r in res if r.get("pos")]
    return {
        "slug": slug, "name": name, "pj": len(filas),
        "gf": tot("gf"), "ga": tot("ga"), "xgf": tot("xgf"), "xga": tot("xga"),
        "posesion": round(sum(pos) / len(pos)) if pos else None,
        "pases": suma(filas, "pTo"), "pasesOk": suma(filas, "pOk"), "longos": suma(filas, "lbT"),
        "remates": suma(filas, "tir"), "rematesC": suma(rivais, "tir"),
        "duelos": suma(filas, "duG", "duP"), "duelosG": suma(filas, "duG"),
        "recup": suma(filas, "rec"), "roubos": suma(filas, "enO", "int"),
        "pasesRival": suma(rivais, "pTo"), "accionsDef": suma(filas, "enO", "int", "fal", "sup"),
        "evitados": round(suma(filas, "gpr", so="G"), 2),
    }


def montar(por_equipo: dict, xogados: list[dict], stats: list[dict], slugs: dict, agrupar, nomear) -> dict:
    """
    por_equipo: {equipo: filas de team_ratings}. xogados: partidos do calendario con goles.
    stats: estatísticas oficiais por partido (xG, posesión). agrupar(filas) → {key: {name, pos,
    recs}}; nomear(equipo, key, name) → (key, name) para a UDO, que usa os apodos da plantilla.
    """
    marcador = {(m["home"], m["away"]): m for m in xogados}
    oficial = {(m["home"], m["away"]): m for m in stats}
    por_evento: dict = {}
    for team, filas in por_equipo.items():
        for f in filas:
            por_evento.setdefault(f["event_id"], {})[team] = f
    xg = lambda f: sum(x["s"].get("xg") or 0 for x in f["players"])
    xogadores, equipos = [], []
    for team, filas in por_equipo.items():
        slug = slugs[team]
        for key, j in agrupar(filas).items():
            k, n = nomear(team, key, j["name"])
            xogadores.append(fila_xogador(k, slug, n, j["pos"], j["recs"], len(filas)))
        rivais, res = [], []
        for f in filas:
            rival = next(((t, g) for t, g in por_evento[f["event_id"]].items() if t != team), None)
            r: dict = {"xgf": xg(f)}
            if rival:
                t2, f2 = rival
                rivais.append(f2)
                r["xga"] = xg(f2)
                casa = (team, t2) in marcador or (team, t2) in oficial
                par = (team, t2) if casa else (t2, team)
                m, o = marcador.get(par), oficial.get(par)
                if m:
                    r["gf"], r["ga"] = (m["hg"], m["ag"]) if casa else (m["ag"], m["hg"])
                if o:   # o xG oficial do partido manda sobre a suma dos xogadores
                    meu, seu = (o["stats_home"], o["stats_away"]) if casa else (o["stats_away"], o["stats_home"])
                    if meu.get("xg") is not None and seu.get("xg") is not None:
                        r["xgf"], r["xga"] = meu["xg"], seu["xg"]
                    r["pos"] = meu.get("possession")
            res.append(r)
        equipos.append(fila_equipo(slug, team, filas, rivais, res))
    return {"jornada": max((f["jornada"] for fs in por_equipo.values() for f in fs), default=None),
            "cols": COLS, "players": xogadores, "teams": equipos}
