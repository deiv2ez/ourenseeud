"""
Batería do oRating v3. Corre con:  cd backend && python -m pytest tests -q
Regra: se un cambio de pesos rompe algo de aquí, o cambio non se sobe.
"""
import json

import pytest

from app import orating as o

BASE = dict(pOk=30, pTo=38, poT=18, prT=20, prO=14, lbT=4, xg=0.08, xa=0.05, duG=5, duP=5, enO=1, int=1,
            rec=4, des=2, aeG=1, aeP=1, fal=1, faR=1, dis=1, mal=1, reO=1, reT=2,
            gfC=1, gcC=1, xfC=1.2, xcC=1.2)
CLAS = dict(goals=0, assists=0, pass_ok=30, pass_tot=38, duels_tot=10, duels_won=5, aerial_tot=2, aerial_won=1, tackles_won=1)


def full(pos="M", mins=90, **k):
    return o.nota_exacta({"pos": pos, "mins": mins, "s": {**BASE, **k}})


def cero(pos="M", mins=90, **k):
    return o.nota_exacta({"pos": pos, "mins": mins, "s": k})


def basico(pos="M", mins=90, **k):
    return o.nota_exacta({"pos": pos, "mins": mins, **CLAS, **k})


POS = ["D", "M", "F"]


@pytest.mark.parametrize("pos", POS)
def test_accions_boas_soben(pos):
    b = full(pos)
    assert full(pos, gol=1, xg=0.3) > b + 0.8
    assert full(pos, asi=1) > b
    assert full(pos, xa=0.3) > b
    assert full(pos, enO=2, duG=6) > b
    assert full(pos, int=2) > b and full(pos, des=3) > b and full(pos, aeG=2, duG=6) > b
    assert full(pos, pOk=31, pTo=39, prT=21, prO=15) > b     # un pase bo máis


@pytest.mark.parametrize("pos", POS)
def test_un_erro_non_tapa_o_partido(pos):
    """Un penalti cometido baixa a nota, pero non a manda ao fondo (v3.1)."""
    assert 1.0 < full(pos) - full(pos, penC=1) < 2.5
    assert full(pos, asi=1, xa=0.3, penC=1) > 4.0


@pytest.mark.parametrize("pos", POS)
def test_accions_malas_baixan(pos):
    b = full(pos)
    assert full(pos, pTo=39, prT=21) < b                      # un pase fallado máis
    assert full(pos, aeP=2, duP=6) < b and full(pos, sup=1) < b and full(pos, dis=2) < b
    for grave in ("erG", "penC", "roj", "pp"):
        assert full(pos, **{grave: 1}) < b - 1
    assert full(pos, penT=1, xg=0.87) < b                     # penalti fallado
    assert full(pos, gcC=3) < b


@pytest.mark.parametrize("pos", POS + ["G"])
def test_basico_monotono(pos):
    b = basico(pos)
    assert basico(pos, pass_ok=31, pass_tot=39) >= b >= basico(pos, pass_tot=39)
    assert basico(pos, duels_tot=11, duels_won=6) >= b >= basico(pos, duels_tot=11)
    assert basico(pos, goals=1) >= b and basico(pos, assists=1) >= b


def test_volume_xogando_mal_non_premia():
    malo = dict(poT=0, lbT=0, prO=0)
    assert full(pOk=20, pTo=45, **{**malo, "prT": 45, "prO": 20}) < full(pOk=10, pTo=22, **{**malo, "prT": 22, "prO": 10})


def test_suplente_sen_accion_queda_en_neutro():
    for pos in POS:
        n = cero(pos, 12, pOk=2, pTo=2, poT=1, prT=1, prO=1)
        assert 4.7 <= n <= 5.4
        assert abs(cero(pos, 0) - 5.0) < 0.06


def test_porteiro():
    assert full("G", gpr=1.2, gcC=0) > full("G", gpr=0, gcC=0) > full("G", gpr=-1.2, gcC=3)


def test_escala_sen_topes_ríxidos():
    c = o.calib()["anclas"]["F"]
    v = [o._escala(x / 20, c) for x in range(-80, 81)]
    assert all(a < b for a, b in zip(v, v[1:])) and 0 < v[0] and v[-1] < 10


def test_equilibrio_de_roles():
    """O xogador medio da liga ten que sacar o mesmo sexa cal sexa o seu posto."""
    med = [n for a in o.calib()["anclas"].values() for _, n in a if n == 5.5]
    assert len(med) == 4


def test_desglose_suma_o_valor():
    p = {"pos": "D", "mins": 77, "s": BASE}
    assert abs(sum(o.desglose(p).values()) - o.valor(p)) < 1e-9


def _t(nota, mins, n, ach, equipo=17, pos="M"):
    return o.tempada([{"orating": nota, "mins": mins, "achega": ach, "pos": pos}] * n, equipo)


def test_tempada():
    assert o.tempada([])["nota"] is None
    bo = _t(8.5, 15, 1, 0.5)
    assert bo["provisional"] and bo["nota"] < 5.5             # un bo cuarto de hora non fai unha tempada
    gran = _t(6.8, 85, 15, 0.38)
    assert not gran["provisional"] and gran["nota"] > 8       # unha gran tempada vese como tal
    assert gran["media"] == 6.8                               # e a media dos partidos segue a ser a media
    assert _t(4.0, 85, 15, -0.1)["nota"] < 4.2


def test_tempada_conta_os_minutos():
    assert _t(6.2, 90, 16, 0.25)["nota"] > _t(6.2, 90, 8, 0.25)["nota"] > _t(6.2, 90, 3, 0.25)["nota"]
    assert _t(6.2, 90, 16, 0.25)["marxe"] > 0


def test_porteiro_menos_extremo_e_penaltis():
    """Menos evidencia → menos extremo; e parar un penalti non vale coma unha parada normal."""
    assert _t(6.8, 90, 15, 0.38, pos="G")["nota"] < _t(6.8, 90, 15, 0.38, pos="D")["nota"]
    sen, con = cero("G", gpr=0.8, pTo=20, pOk=12), cero("G", gpr=0.8, pps=1, pTo=20, pOk=12)
    assert cero("G", gpr=0, pTo=20, pOk=12) < con < sen


def test_accions_defensivas_valen_mais_nos_defensas():
    v = lambda pos, **k: o.valor({"pos": pos, "mins": 90, "s": k})
    assert v("D", int=3) - v("D") > 1.4 * (v("M", int=3) - v("M"))


def test_tempada_estable_ao_avanzar():
    """O mesmo nivel e reparto de minutos non pode dar notas disparadas ao comezo de liga."""
    assert abs(_t(6.2, 90, 17, 0.25, 17)["nota"] - _t(6.2, 90, 34, 0.25, 34)["nota"]) < 1.2
    assert _t(6.2, 90, 2, 0.25, 2)["nota"] < _t(6.2, 90, 17, 0.25, 17)["nota"]


def test_mesmo_xogador():
    x = lambda n, *js: {"name": n, "recs": [{"jornada": j} for j in js]}
    assert o.mesmo_xogador(x("Hugo Rios", 1, 2), x("Hugo Ríos Coto", 3))
    assert not o.mesmo_xogador(x("Hugo Rios", 1, 2), x("Hugo Ríos Coto", 2))          # coincidiron
    assert not o.mesmo_xogador(x("Álvaro", 1), x("Álvaro Peña", 2))                   # só unha palabra
    assert not o.mesmo_xogador(x("Rafael Núñez", 1, 5), x("Benjamín Rafael Núñez", 5))


def test_parse():
    raw = json.dumps({"fmt": "orating3", "matches": [{"j": 4, "h": "A", "a": "B", "players": [
        {"n": "X", "p": "M", "m": 90, "s": BASE}]}]})
    mt = o.parse_completo(raw)[0]
    p = mt["players"][0]
    assert mt["jornada"] == 4 and p["duels_tot"] == 10 and p["pass_ok"] == 30 and 0 < p["oRating"] < 10
    assert mt["team"] is None                                  # extracto vello: só UDO
    liga = json.dumps({"fmt": "orating3", "matches": [{"j": 4, "e": 99, "t": "Mirandés", "h": "A", "a": "Mirandés",
        "players": [{"i": 7, "n": "X", "p": "M", "m": 90, "s": BASE}]}]})
    m2 = o.parse_completo(liga)[0]
    assert (m2["team"], m2["event_id"], m2["players"][0]["id"]) == ("Mirandés", 99, 7)
    assert m2["players"][0]["oRating"] == p["oRating"]
    with pytest.raises(ValueError):
        o.parse_completo(raw[:-20])
    assert o.parse_lineup("Fulano\t0\t1\t30/38 (79%)\t10 (5)\t2 (1)\t1 (1)\t90'\tM")[0]["assists"] == 1
