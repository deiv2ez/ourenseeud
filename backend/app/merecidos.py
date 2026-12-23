"""
merecidos.py — oPts: puntos que MERECEU cada equipo polas ocasións de cada partido.

De cada partido collemos o xG dos dous equipos e calculamos con que probabilidade gañaría,
empataría ou perdería alguén que xera esas ocasións: 3·P(gaña) + 1·P(empata).

Antes o oPts saía das forzas do propio modelo, que están moi achegadas á media: a diferenza cos
puntos reais era case un espello deles (correlación −0,96) e saía esaxerada arriba e abaixo.
Co xG de cada partido, o oPts anticipa moito mellor os puntos seguintes (0,40 fronte a 0,13,
metades da tempada ao chou, 169 partidos). Se un partido non ten xG, úsase o modelo.
"""
from __future__ import annotations
import numpy as np

from .models.montecarlo import _poisson_pmf

# Diferenza oPts − puntos habitual entre os 20 equipos (desvío típico medido: 3,2 en 17 xornadas).
# Por debaixo disto non sinala nada especial: a app píntaa en gris.
RUIDO_POR_PARTIDO = 0.77    # ×√partidos


def puntos(xg_h: float, xg_a: float) -> tuple[float, float]:
    """(oPts local, oPts visitante) dun partido a partir do xG dos dous."""
    g = np.outer(_poisson_pmf(max(xg_h, 0.05), 10), _poisson_pmf(max(xg_a, 0.05), 10))
    g /= g.sum()
    v, e, d = float(np.tril(g, -1).sum()), float(np.trace(g)), float(np.triu(g, 1).sum())
    return 3 * v + e, 3 * d + e


def por_partido(played: list[dict], stats: list[dict], model) -> dict:
    """{(local, visitante): (oPts local, oPts visitante)} de todos os partidos xogados."""
    xg = {}
    for s in stats:
        h, a = (s.get("stats_home") or {}).get("xg"), (s.get("stats_away") or {}).get("xg")
        if h is not None and a is not None:
            xg[(s["home"], s["away"])] = (float(h), float(a))
    out = {}
    for m in played:
        k = (m["home"], m["away"])
        if k in xg:
            out[k] = puntos(*xg[k])
        else:
            p = model.match_probs(*k)
            out[k] = (3 * p["home_win"] + p["draw"], 3 * p["away_win"] + p["draw"])
    return out


def totais(por: dict) -> dict:
    out: dict = {}
    for (h, a), (oh, oa) in por.items():
        out[h] = out.get(h, 0.0) + oh
        out[a] = out.get(a, 0.0) + oa
    return out
