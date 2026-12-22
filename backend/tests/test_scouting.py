"""Datos da sección Scouting. Corre con:  cd backend && python -m pytest tests -q"""
from app import orating as o, scouting as sc
from app.main import _recs_equipo

S1 = dict(pOk=30, pTo=40, duG=5, duP=5, rec=4, tir=2, xg=0.5, gol=1, enO=1)
SLUGS = {"UD Ourense": "ourense", "CD Lugo": "lugo"}


def fila(team, jornada, players, ev=1):
    return {"team": team, "jornada": jornada, "event_id": ev, "players": players}


def xog(i, name="Un Xogador", pos="M", mins=90, **s):
    return {"id": i, "name": name, "pos": pos, "mins": mins, "s": {**S1, **s}}


def liga(stats=(), xogados=None):
    por = {"UD Ourense": [fila("UD Ourense", 1, [xog(1), xog(2, "Porteiro", "G", gpr=0.4, xg=0, gol=0)])],
           "CD Lugo": [fila("CD Lugo", 1, [xog(3, xg=1.5)])]}
    xogados = [{"home": "CD Lugo", "away": "UD Ourense", "hg": 2, "ag": 1}] if xogados is None else xogados
    nomear = lambda t, k, n: ("Alcume", "Alcume") if k == "1" else (k, n)
    d = sc.montar(por, xogados, list(stats), SLUGS, _recs_equipo, nomear)
    return d, {e["slug"]: e for e in d["teams"]}, [dict(zip(d["cols"], x)) for x in d["players"]]


def test_a_nota_e_a_mesma_ca_na_ficha():
    recs = _recs_equipo([fila("CD Lugo", j, [xog(3, xg=j / 10)]) for j in range(1, 6)])["3"]["recs"]
    f = dict(zip(sc.COLS, sc.fila_xogador("3", "lugo", "X", "M", recs, 5)))
    t = o.tempada(recs, 5)
    assert (f["nota"], f["min"], f["achega"]) == (t["nota"], 450, t["achega"])
    assert f["gol"] == 5 and f["pTo"] == 200 and abs(f["xg"] - 1.5) < 1e-9
    assert abs(sum(f[b] for b in sc.BLOQUES) - f["valor"]) < 0.01


def test_goles_e_xg_do_equipo_visitante():
    _, e, ps = liga()
    u = e["ourense"]
    assert (u["gf"], u["ga"], u["xgf"], u["xga"], u["evitados"]) == (1, 2, 0.5, 1.5, 0.4)
    assert any(p["name"] == "Alcume" and p["team"] == "ourense" for p in ps)


def test_o_xg_oficial_manda_sobre_a_suma():
    st = [{"home": "CD Lugo", "away": "UD Ourense", "stats_home": {"xg": 1.9, "possession": 60},
           "stats_away": {"xg": 0.7, "possession": 40}}]
    _, e, _ = liga(st)
    assert (e["ourense"]["xgf"], e["ourense"]["xga"], e["ourense"]["posesion"]) == (0.7, 1.9, 40)
    assert (e["lugo"]["xgf"], e["lugo"]["posesion"]) == (1.9, 60)


def test_liga_baleira():
    assert sc.montar({}, [], [], SLUGS, _recs_equipo, None)["players"] == []
