"""Marcador previsto, simulación, oPts e aprazados. Corre con:  cd backend && python -m pytest tests -q"""
import numpy as np
import pytest

from app import merecidos
from app.main import _atrasado, _proximos
from app.models.montecarlo import SeasonModel
from app.store import NAMES

A, B, C, D = NAMES[:4]


def partido(h, a, hg=None, ag=None, x=1, **k):
    return {"home": h, "away": a, "jornada": x, **({} if hg is None else {"hg": hg, "ag": ag}), **k}


def modelo(played=()):
    return SeasonModel(NAMES).fit(list(played))


def con_goles(lh, la, odds=None):
    m = modelo()
    m._lambdas = lambda h, a: (lh, la)
    return m.match_probs(A, B, odds=odds)


@pytest.mark.parametrize("lh,la", [(1.3, .9), (1.4, 1.1), (2.1, .7), (1.3, 1.55), (1.7, 1.2), (1.2, 1.2), (.6, .5), (3.2, .4)])
def test_marcador_signo_e_barras_nunca_se_contradin(lh, la):
    p = con_goles(lh, la)
    h, a = p["likely_score"]
    assert p["likely_1x2"] == ("1" if h > a else "2" if h < a else "X")
    if abs(p["home_win"] - p["away_win"]) >= 0.1:
        assert p["likely_1x2"] == ("1" if p["home_win"] > p["away_win"] else "2")
    assert abs(p["home_win"] + p["draw"] + p["away_win"] - 1) < 0.01
    assert p["top_scores"][0]["p"] >= p["top_scores"][1]["p"] >= p["top_scores"][2]["p"] > 0


def test_non_todo_e_1_1():
    vistos = {tuple(con_goles(*l)["likely_score"]) for l in [(1.3, .9), (1.4, 1.15), (2.1, .7), (1.3, 1.55), (1.2, 1.2)]}
    assert len(vistos) >= 4 and (1, 1) in vistos


def test_as_cuotas_poden_cambiar_o_signo_e_o_marcador_segue():
    p = con_goles(1.3, 1.2, odds={"home": 9.0, "draw": 5.0, "away": 1.25})
    assert p["likely_1x2"] == "2" and p["likely_score"][0] < p["likely_score"][1]


def test_simulacion():
    played = [partido(A, B, 5, 0), partido(C, D, 0, 0)]
    res = modelo(played).simulate(played, [partido(B, A, x=2)], n_sims=2000)
    for k, prazas in (("pChamp", 1), ("pPO", 5), ("pRel", 5)):
        assert sum(v[k] for v in res.values()) == pytest.approx(100 * prazas, abs=1.5)
    assert res[A]["avgPos"] < res[B]["avgPos"]
    # sen partidos por xogar, a clasificación é a que hai
    fin = modelo(played).simulate(played, [], n_sims=500)
    assert fin[A]["avgPos"] == 1 and fin[A]["pChamp"] == 100 and fin[B]["pRel"] == 100


def test_opts_saen_das_ocasions():
    h, a = merecidos.puntos(2.5, 0.3)
    assert h > 2.3 and a < 0.4
    assert merecidos.puntos(1.2, 1.2)[0] == pytest.approx(merecidos.puntos(1.2, 1.2)[1])
    played = [partido(A, B, 0, 1), partido(C, D, 1, 0)]
    st = [{"home": A, "away": B, "stats_home": {"xg": 2.5}, "stats_away": {"xg": 0.3}}]
    por = merecidos.por_partido(played, st, modelo(played))
    assert por[(A, B)] == merecidos.puntos(2.5, 0.3)             # merecía gañar aínda que perdeu
    assert 0 < por[(C, D)][0] < 3                                # sen xG, o modelo
    assert merecidos.totais(por)[A] == por[(A, B)][0]


def test_os_aprazados_non_tapan_a_xornada_seguinte():
    data = {"played": [partido(C, D, 1, 0, x=17)],
            "remaining": [partido(A, B, x=16), partido(A, C, x=18), partido(A, D, x=19, postponed=True)]}
    assert [_atrasado(m, data) for m in data["remaining"]] == [True, False, True]
    assert [m["jornada"] for m in _proximos(data, A)] == [18, 16, 19]


def test_curriculum_reparte_os_mesmos_puntos():
    played = [partido(A, B, 2, 0), partido(C, D, 0, 1), partido(B, C, 1, 1, x=2), partido(D, A, 0, 3, x=2)]
    b = modelo(played).resume_board(played)
    assert sum(v["resume"] for v in b.values()) == pytest.approx(sum(v["pts"] for v in b.values()), abs=0.5)
    assert np.isfinite([v["resume"] for v in b.values()]).all()
