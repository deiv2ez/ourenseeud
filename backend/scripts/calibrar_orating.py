"""
calibrar_orating.py — Xera data/orating_calib.json desde actuacións de TODA a liga.

Uso:  python scripts/calibrar_orating.py liga.json
liga.json: mesmo formato que o extractor do panel, pero cos 20 equipos do grupo.
Só hai que correlo se se cambian os pesos (W) de orating.py ou para refrescar a escala
a final de tempada. Precisa numpy e scipy (só aquí, non no servidor).
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.optimize import nnls

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app import orating as o  # noqa: E402

# percentil da liga (titulares, ≥60 min, por rol) → nota
PERCENTIS = [(1, 2.6), (10, 4.0), (25, 4.7), (50, 5.5), (75, 6.4), (90, 7.3), (97, 8.2), (99, 8.8)]
ROLES = "GDMF"


def clasico(p):
    g = lambda k: int(p["s"].get(k) or 0)
    return {"pos": p["p"], "mins": p["m"], "goals": g("gol"), "assists": g("asi"), "pass_ok": g("pOk"),
            "pass_tot": g("pTo"), "duels_tot": g("duG") + g("duP"), "duels_won": g("duG"),
            "aerial_tot": g("aeG") + g("aeP"), "aerial_won": g("aeG"), "tackles_won": g("enO")}


def calibrar(ps: list[dict]) -> dict:
    s = lambda k: np.array([p["s"].get(k) or 0 for p in ps], float)
    pos = np.array([p["p"] for p in ps])
    m = np.array([p["m"] for p in ps], float)
    ep = np.linalg.lstsq(np.c_[s("poT"), s("prT"), s("lbT")], s("pOk"), rcond=None)[0].tolist()
    gol90 = float((s("gfC") + s("xfC")).sum() / 2 / m.sum() * 90)
    A = np.array([[o.W[k] * f[k] for k in o.W] for f in
                  (o.features({"s": p["s"], "pos": p["p"], "mins": p["m"]}, ep, gol90) for p in ps)])
    full = A.sum(1)
    cal = {"ep": [round(x, 5) for x in ep], "gol90": round(gol90, 4), "media90": {}, "anclas": {},
           "cero": {}, "basico": {}, "n": len(ps)}
    B = [o.features_basicas(clasico(p)) for p in ps]
    names = list(B[0])
    X = np.array([[b[k] for k in names] for b in B], float)
    v = np.zeros(len(ps))
    for r in ROLES:
        q = pos == r
        mu_f = [round(float(x), 6) for x in A[q].sum(0) / m[q].sum() * 90]   # media por acción
        mu = sum(mu_f)
        v[q] = full[q] - mu * m[q] / 90
        t = q & (m >= 60)
        anc = [[float(np.percentile(v[t], p)), n] for p, n in PERCENTIS]
        cal["media90"][r] = dict(zip(o.W, mu_f))
        cal["anclas"][r] = [[round(a, 4), n] for a, n in anc]
        cal["cero"][r] = round(float(np.interp(o.NOTA_CERO_MIN, [a[1] for a in anc], [a[0] for a in anc])), 4)
        mx = X[q].sum(0) / m[q].sum()
        w, _ = nnls(X[q] - np.outer(m[q], mx), v[q])
        cal["basico"][r] = {"w": {k: round(float(x), 5) for k, x in zip(names, w)},
                            "media90": round(float(w @ mx * 90), 5)}
    # nivel de substituto: o decil máis baixo dos xogadores habituais da liga (≥600 min)
    ids = np.array([p["_id"] for p in ps])
    hab = [v[ids == i].sum() / m[ids == i].sum() * 90 for i in set(ids.tolist()) if m[ids == i].sum() >= 600]
    cal["substituto90"] = round(float(-np.percentile(hab, 10)), 4)
    return cal


if __name__ == "__main__":
    liga = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    ps = [p for mt in liga["matches"] for p in mt["players"]]
    cal = calibrar(ps)
    o._CAL_FILE.write_text(json.dumps(cal, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{cal['n']} actuacións → {o._CAL_FILE}")
