"""Textos e formato do informe previo. Corre con:  cd backend && python -m pytest tests -q"""
import random
import re

import pytest

from app import report_copy as rc, scouting as sc
from app.report import build_report
from app.store import NAMES, SLUG_BY_NAME

UDO, RIVAIS = "UD Ourense", [n for n in NAMES if n != "UD Ourense"]


def liga(seed=1):
    """Unha liga inventada pero completa: 20 equipos, 14 xogadores cada un, 380 partidos."""
    g = random.Random(seed)
    players = []
    for t in NAMES:
        nivel = g.uniform(.7, 1.3)
        for i in range(14):
            x = dict.fromkeys(sc.COLS, 0) | {"key": f"{t}{i}", "team": SLUG_BY_NAME[t], "name": f"Xogador {i}", "pos": "M", "min": 1000}
            x |= {k: g.randint(5, 40) for k in ("aeG", "aeP", "dis", "mal", "reO", "ceT", "kp", "tir")} | {"duG": 60, "duP": g.randint(40, 80)}
            x |= {"xg": round(g.uniform(0, 5) * nivel, 1), "xa": round(g.uniform(0, 3) * nivel, 1), "gol": g.randint(0, 6), "asi": g.randint(0, 3), "erG": g.randint(0, 2)}
            players.append([x[c] for c in sc.COLS])
    teams = [{"slug": SLUG_BY_NAME[t], "name": t, "pj": 17, "gf": g.randint(8, 33), "ga": g.randint(10, 34), "xgf": g.uniform(14, 34), "xga": g.uniform(16, 31),
              "posesion": 50, "pases": g.randint(5500, 8200), "pasesOk": 5200, "longos": g.randint(800, 1400), "remates": g.randint(150, 260), "rematesC": 200,
              "duelos": 1700, "duelosG": 850, "recup": 800, "roubos": 330, "pasesRival": g.randint(5500, 8200), "accionsDef": g.randint(550, 900), "evitados": 0} for t in NAMES]
    played = [{"home": a, "away": b, "hg": g.randint(0, 3), "ag": g.randint(0, 2), "jornada": 1} for a in NAMES for b in NAMES if a != b]
    return rc.Liga({"cols": sc.COLS, "players": players, "teams": teams}, played)


@pytest.mark.parametrize("seed", range(4))
def test_cada_frase_ten_un_dato_e_o_informe_cabe_nunha_paxina(seed):
    l = liga(seed)
    for r in RIVAIS:
        f, c, k = rc.claves(l, r, seed)
        assert 2 <= len(f) <= 3 and 2 <= len(c) <= 3 and len(k) == 3 and len(set(f + c)) == len(f + c) and len(set(k)) == 3
        assert all(re.search(r"\d", x) or "o que m" in x or "1ª" in x for x in f + c), f + c
        a, b = rc.escenarios(l, r, .7, 2.1)
        d = {"jornada": 18, "home": r, "away": UDO, "is_home": False, "venue_context": "a domicilio", "p_win": 11, "p_draw": 19, "p_loss": 70,
             "expected_score": [2, 0], "og_home": 2.1, "og_away": .7, "lead": rc.entrada(l, r, False, 11, 19, 70),
             "rival": dict(gf=33, ga=23, xgf=26.6, xga=20.7, form_label="V D V V"),
             "udo": dict(gf=8, ga=29, xgf=14.4, finish_label="Escasa (xera máis do que marca)", defense_label="Correcta"),
             "players": [{"name": f"Xogador {i}", "pos": "GK", "oRating": 5.5, "form_txt": "5.1 · 5.1"} for i in range(6)],
             "keys_for": f, "keys_against": c, "advice": k, "venue_analysis": rc.como_sera(l, r, 2.1, .7), "scenario_lead": a, "scenario_behind": b,
             "context_news": None, "analysis_page": None}
        assert len(re.findall(rb"/Type /Page\b", build_report(d))) == 1, r


def test_non_recomenda_o_que_a_udo_fai_igual_de_mal():
    l = liga()
    r = RIVAIS[0]
    for x in l.v["aereo"]:
        l.v["aereo"][x] = 52.0
    l.v["aereo"][r], l.v["aereo"][UDO] = 44.0, 44.4
    assert not any("aéreos" in x[1] for x in rc._favor(l, r))
    l.v["aereo"][UDO] = 55.0
    assert any("aéreos" in x[1] for x in rc._favor(l, r))


def test_postos_na_direccion_correcta():
    l = liga()
    peor = max(l.v["xga"], key=l.v["xga"].get)
    assert l.maior(peor, "xga") == 1 and l.bo(peor, "xga") == 20
    if peor != UDO:
        assert any(x[1].endswith("é o que máis.") for x in rc._favor(l, peor))


def test_primeiro_gol():
    v, e, d = rc.primeiro_gol(1.2, 1.2, True)
    v2, e2, d2 = rc.primeiro_gol(1.2, 1.2, False)
    assert v + e + d == 100 and abs(v - d2) <= 1 and v > 55 and d < 25
    assert rc.primeiro_gol(.7, 2.1, True)[0] < v


def test_sen_datos_non_inventa():
    assert rc.claves(None, RIVAIS[0]) == ([], [], [])
    assert "igualado" in rc.entrada(None, RIVAIS[0], True, 35, 30, 35)
    d = {"jornada": 1, "home": UDO, "away": RIVAIS[0], "is_home": True, "venue_context": "O Couto", "p_win": 35, "p_draw": 30, "p_loss": 35,
         "expected_score": [1, 1], "og_home": 1.2, "og_away": 1.2, "lead": rc.entrada(None, RIVAIS[0], True, 35, 30, 35),
         "rival": dict(gf=0, ga=0, xgf="—", xga="—", form_label="—"), "udo": dict(gf=0, ga=0, xgf="—", finish_label="Axustada", defense_label="Correcta"),
         "players": [], "keys_for": [], "keys_against": [], "advice": [], "venue_analysis": rc.como_sera(None, RIVAIS[0], 1.2, 1.2),
         "scenario_lead": rc.escenarios(None, RIVAIS[0], 1.2, 1.2)[0], "scenario_behind": "", "context_news": None, "analysis_page": None}
    assert build_report(d).startswith(b"%PDF")
