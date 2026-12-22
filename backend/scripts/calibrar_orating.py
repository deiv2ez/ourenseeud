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
# o mesmo para a nota de TEMPADA, entre os xogadores do seu posto con ≥450 minutos
PERCENTIS_TEMPADA = [(1, 3.2), (10, 4.2), (25, 4.8), (50, 5.5), (75, 6.5), (90, 7.5), (97, 8.4), (99, 9.0)]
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


def _xogadores(liga: dict) -> list[dict]:
    """Actuacións por xogador e equipo, coas fichas duplicadas de Sofascore xa unidas."""
    por: dict = {}
    for mt in liga["matches"]:
        for p in mt["players"]:
            q = {"pos": p["p"], "mins": p["m"], "s": p["s"]}
            j = por.setdefault((mt["_t"], p["_id"]), {"team": mt["_t"], "name": p["n"], "recs": []})
            j["recs"].append({"jornada": mt["j"], "mins": p["m"], "pos": p["p"],
                              "orating": o.nota_exacta(q), "achega": o.achega(q)})
    out: list = []
    for j in sorted(por.values(), key=lambda x: -len(x["recs"])):
        igual = next((k for k in out if k["team"] == j["team"] and o.mesmo_xogador(k, j)), None)
        if igual:
            print(f"  unido: {j['name']} → {igual['name']} ({j['team']})")
            igual["recs"] += j["recs"]
        else:
            out.append(j)
    return out


def calibrar_tempada(liga: dict) -> dict:
    """Escala da nota de tempada. Precisa que o._CAL teña xa a escala de partido."""
    js = _xogadores(liga)
    xor = sorted({mt["j"] for mt in liga["matches"]})

    def brutos(xs):
        xs = set(xs)
        n = {}
        for mt in liga["matches"]:
            if mt["j"] in xs:
                n[mt["_t"]] = n.get(mt["_t"], 0) + 1
        out = []
        for j in js:
            r = [x for x in j["recs"] if x["jornada"] in xs]
            m = sum(x["mins"] for x in r)
            if m >= 450 * len(xs) / len(xor):
                pos = max(ROLES, key=lambda k: sum(x["mins"] for x in r if x["pos"] == k))
                out.append((pos, *o.bruto_tempada(r, n[j["team"]], pos)))
        return out

    todo = brutos(xor)
    sn, sg = np.std([t[1] for t in todo]), np.std([t[2] for t in todo])
    x = lambda ts: np.array([(1 - o.PESO_GOLES) * a / sn + o.PESO_GOLES * b / sg for _, a, b in ts])
    X, pos = x(todo), np.array([t[0] for t in todo])
    # canto máis dispersan as notas con poucas xornadas: var(n) = (1 - B/N) + B/n
    rng = np.random.default_rng(1)
    k = len(xor) // 2
    r2 = np.mean([np.var(x(brutos(rng.permutation(xor)[:k]))) for _ in range(40)]) / np.var(X)
    ruido = max(0.0, (r2 - 1) / (1 / k - 1 / len(xor)))
    ps, ys = [p for p, _ in PERCENTIS_TEMPADA], [y for _, y in PERCENTIS_TEMPADA]
    g = np.percentile(X, ps)
    # metade percentís do posto, metade de todos: hai só ~30 porteiros e ~50 dianteiros
    anc = {r: [[round(float((a + b) / 2), 4), y] for a, b, y in zip(np.percentile(X[pos == r], ps), g, ys)]
           for r in ROLES}
    return {"sd_notas": round(float(sn), 5), "sd_goles": round(float(sg), 5), "ruido": round(float(ruido), 3),
            "xornadas": len(xor), "n": len(todo), "anclas": anc}


if __name__ == "__main__":
    liga = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    ps = [p for mt in liga["matches"] for p in mt["players"]]
    cal = calibrar(ps)
    o._CAL = cal
    cal["tempada"] = calibrar_tempada(liga)
    o._CAL_FILE.write_text(json.dumps(cal, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{cal['n']} actuacións → {o._CAL_FILE}")
