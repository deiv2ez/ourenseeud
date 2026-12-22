/*
 * scout.js — Cálculos da sección Scouting (funcións puras, sen React).
 * O backend manda TOTAIS da tempada por xogador; aquí saen os /90, percentís no posto, puntos
 * fortes, talento oculto, parecidos e filtros. As constantes veñen de probas con datos reais
 * (dúas metades da tempada, 5.293 actuacións): ver PROCESO.md. Non tocalas sen repetilas.
 */
const HABITUAL = 450;       // minutos para contar na referencia do posto
export const OCULTO = { minutos: 50, percentil: 75 };
export const MIN_PARECIDOS = 270;

const suma = (p, ...ks) => ks.reduce((a, k) => a + p[k], 0);
const pct = (ok, tot, min) => (p) => (tot(p) >= min ? (ok(p) / tot(p)) * 100 : null);

/* Catálogo de métricas. n = [galego, castelán]. suma: depende dos minutos (total ou /90). */
const S = (gl, es, f, dec = 0) => ({ n: [gl, es], f, suma: true, dec });
const V = (gl, es, f, dec = 0, u = "") => ({ n: [gl, es], f, dec, u });
export const METRICAS = {
  nota: V("Nota", "Nota", (p) => p.nota, 1),
  media: V("Media dos partidos", "Media de los partidos", (p) => p.media, 1),
  achega: V("Achega (goles)", "Aporte (goles)", (p) => p.achega, 1),
  pctMin: V("% de minutos", "% de minutos", (p) => p.pctMin, 0, "%"),
  min: V("Minutos", "Minutos", (p) => p.min),
  pj: V("Partidos", "Partidos", (p) => p.pj),
  gol: S("Goles", "Goles", (p) => p.gol),
  xg: S("xG", "xG", (p) => p.xg, 1),
  difG: S("Goles − xG", "Goles − xG", (p) => p.gol - p.xg, 1),
  asi: S("Asistencias", "Asistencias", (p) => p.asi),
  xa: S("xA", "xA", (p) => p.xa, 1),
  difA: S("Asistencias − xA", "Asistencias − xA", (p) => p.asi - p.xa, 1),
  gaEsp: S("xG + xA", "xG + xA", (p) => p.xg + p.xa, 1),
  tir: S("Remates", "Remates", (p) => p.tir),
  kp: S("Pases clave", "Pases clave", (p) => p.kp),
  pTo: S("Pases", "Pases", (p) => p.pTo),
  pPct: V("% de pases", "% de pases", pct((p) => p.pOk, (p) => p.pTo, 50), 0, "%"),
  lbPct: V("% de pases longos", "% de pases largos", pct((p) => p.lbT, (p) => p.pTo, 50), 0, "%"),
  ceT: S("Centros", "Centros", (p) => p.ceT),
  cePct: V("% de centros", "% de centros", pct((p) => p.ceO, (p) => p.ceT, 10), 0, "%"),
  reT: S("Regates intentados", "Regates intentados", (p) => p.reT),
  reO: S("Regates", "Regates", (p) => p.reO),
  rePct: V("% de regates", "% de regates", pct((p) => p.reO, (p) => p.reT, 8), 0, "%"),
  con: S("Metros conducidos", "Metros conducidos", (p) => p.con),
  perd: S("Perdas", "Pérdidas", (p) => suma(p, "dis", "mal")),
  faR: S("Faltas recibidas", "Faltas recibidas", (p) => p.faR),
  duT: S("Duelos", "Duelos", (p) => suma(p, "duG", "duP")),
  duG: S("Duelos gañados", "Duelos ganados", (p) => p.duG),
  duPct: V("% de duelos", "% de duelos", pct((p) => p.duG, (p) => suma(p, "duG", "duP"), 20), 0, "%"),
  aeT: S("Duelos aéreos", "Duelos aéreos", (p) => suma(p, "aeG", "aeP")),
  aeG: S("Aéreos gañados", "Aéreos ganados", (p) => p.aeG),
  aePct: V("% de aéreos", "% de aéreos", pct((p) => p.aeG, (p) => suma(p, "aeG", "aeP"), 10), 0, "%"),
  enO: S("Entradas gañadas", "Entradas ganadas", (p) => p.enO),
  sup: S("Veces regateado", "Veces regateado", (p) => p.sup),
  recu: S("Recup. + intercep.", "Recup. + intercep.", (p) => suma(p, "rec", "int")),
  desb: S("Despexes + bloqueos", "Despejes + bloqueos", (p) => suma(p, "des", "blo")),
  fal: S("Faltas", "Faltas", (p) => p.fal),
  graves: V("Erros graves", "Errores graves", (p) => suma(p, "erT", "erG", "pp", "penC", "roj")),
  par: S("Paradas", "Paradas", (p) => p.par),
  gpr: S("Goles evitados", "Goles evitados", (p) => p.gpr, 1),
  ataque: S("Ataque", "Ataque", (p) => p.ataque, 1),
  balon: S("Balón", "Balón", (p) => p.balon, 1),
  defensa: S("Defensa", "Defensa", (p) => p.defensa, 1),
  erros: S("Peso dos erros graves", "Peso de los errores graves", (p) => p.erros, 1),
  porteria: S("Portería", "Portería", (p) => p.porteria, 1),
  equipo: S("Equipo con el no campo", "Equipo con él en el campo", (p) => p.equipo, 1),
};

/* cabeceiras curtas para as táboas */
const CURTO = {
  media: ["Media", "Media"], achega: ["Achega", "Aporte"], pctMin: ["% min", "% min"], min: ["Min", "Min"], difG: ["G−xG", "G−xG"], asi: ["Asist.", "Asist."], difA: ["A−xA", "A−xA"],
  gaEsp: ["xG+xA", "xG+xA"], kp: ["P. clave", "P. clave"], pPct: ["% pases", "% pases"], lbPct: ["% longos", "% largos"], cePct: ["% centros", "% centros"], reT: ["Reg. int.", "Reg. int."], rePct: ["% regates", "% regates"],
  con: ["M. cond.", "M. cond."], faR: ["Faltas rec.", "Faltas rec."], duG: ["Duelos g.", "Duelos g."], duPct: ["% duelos", "% duelos"], aeG: ["Aéreos g.", "Aéreos g."], aePct: ["% aéreos", "% aéreos"],
  enO: ["Entradas", "Entradas"], sup: ["Regateado", "Regateado"], recu: ["Rec.+int.", "Rec.+int."], desb: ["Desp.+bl.", "Desp.+bl."], graves: ["Erros gr.", "Err. gr."], gpr: ["G. evit.", "G. evit."],
};
export const curtoM = (id, L, p90) => (CURTO[id] || METRICAS[id].n)[L === "es" ? 1 : 0] + (p90 && METRICAS[id].suma ? "/90" : "");
export const nomeM = (id, L, p90) => METRICAS[id].n[L === "es" ? 1 : 0] + (p90 && METRICAS[id].suma ? "/90" : "");

/** Valor dunha métrica. null se non hai mostra dabondo para un %. */
export function valor(p, id, p90) {
  const m = METRICAS[id];
  const v = m.f(p);
  return v == null ? null : m.suma && p90 ? (v / Math.max(p.min, 1)) * 90 : v;
}

export function fmt(id, v, p90) {
  if (v == null || Number.isNaN(v)) return "–";
  const m = METRICAS[id];
  const dec = m.suma && p90 ? (Math.abs(v) >= 10 ? 0 : Math.abs(v) >= 2 ? 1 : 2) : m.dec;
  return v.toFixed(dec).replace("-", "−").replace(/^−(0(\.0+)?)$/, "$1") + (m.u || "");
}

/* ------------------------------------------------------------ percentís -- */
const orde = (a, b) => a - b;
function posto(ref, v) {           // % da referencia que queda por debaixo (empates á metade)
  if (!ref.length) return 50;
  let lo = 0, eq = 0;
  for (const r of ref) { if (r < v) lo++; else if (r === v) eq++; }
  return ((lo + eq / 2) / ref.length) * 100;
}
export const percentil = (ref) => (v) => posto(ref, v);
export const mediana = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort(orde), i = s.length >> 1;
  return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2;
};

/* Taxa por 90' achegada á mediana do posto se hai poucos minutos (K = 300'). */
const K_TAXA = 300;
/* Cada punto forte resume unha ou dúas medidas; en cada posto só se miran as que lle tocan. */
const taxa = (f) => ({ f });
const cota = (ok, tot, k) => ({ ok, tot, k });
const duelos = cota((p) => p.duG, (p) => suma(p, "duG", "duP"), 30);
export const FORTES = {
  remate: { n: ["Chega ao gol", "Llega al gol"], pos: "DMF", de: [taxa((p) => p.xg)] },
  creacion: { n: ["Crea ocasións", "Crea ocasiones"], pos: "DMF", de: [taxa((p) => p.xa), taxa((p) => p.kp)] },
  regate: { n: ["Regate", "Regate"], pos: "DMF", de: [taxa((p) => p.reO)] },
  roubo: { n: ["Recupera balóns", "Recupera balones"], pos: "DMF", de: [taxa((p) => suma(p, "rec", "int")), taxa((p) => p.enO)] },
  duelos: { n: ["Gaña duelos", "Gana duelos"], pos: "DMF", de: [duelos, taxa((p) => p.duG)] },
  aereo: { n: ["Xogo aéreo", "Juego aéreo"], pos: "DMF", de: [cota((p) => p.aeG, (p) => suma(p, "aeG", "aeP"), 20), taxa((p) => p.aeG)] },
  area: { n: ["Defende a área", "Defiende el área"], pos: "DM", de: [taxa((p) => suma(p, "des", "blo"))] },
  pase: { n: ["Pase seguro", "Pase seguro"], pos: "DMF", de: [cota((p) => p.pOk, (p) => p.pTo, 60), taxa((p) => p.pTo)] },
  conducion: { n: ["Conduce o balón", "Conduce el balón"], pos: "DMF", de: [taxa((p) => p.con)] },
  centro: { n: ["Centros", "Centros"], pos: "DMF", de: [taxa((p) => p.ceO)] },
  evitados: { n: ["Evita goles", "Evita goles"], pos: "G", de: [taxa((p) => p.gpr)] },
  saidas: { n: ["Domina a área", "Domina el área"], pos: "G", de: [taxa((p) => suma(p, "sal", "aeG", "lib"))] },
  pe: { n: ["Xogo de pé", "Juego de pie"], pos: "G", de: [cota((p) => p.pOk, (p) => p.pTo, 60), taxa((p) => p.pTo)] },
};
export const UMBRAL_FORTE = 75;

/** Resposta de /api/scouting → {players, teams, jornada} cos percentís xa calculados. */
export function preparar(d) {
  const pj = Object.fromEntries(d.teams.map((e) => [e.slug, e.pj]));
  const players = d.players.map((fila) => {
    const p = Object.fromEntries(d.cols.map((c, i) => [c, fila[i]]));
    p.id = `${p.team}:${p.key}`;
    p.udo = p.team === "ourense";
    p.pctMin = Math.min(100, (p.min / ((pj[p.team] || 1) * 90)) * 100);
    p.fortes = {};
    return p;
  });
  for (const pos of "GDMF") {
    const todos = players.filter((p) => p.pos === pos);
    const ref = todos.filter((p) => p.min >= HABITUAL);
    const pctl = (f) => { const r = ref.map(f); return (p) => posto(r, f(p)); };
    const pImp = pctl((p) => p.impacto), pMed = pctl((p) => p.media ?? 0), pNota = pctl((p) => p.nota ?? 0);
    for (const p of todos) p.pc = { impacto: pImp(p), media: pMed(p), nota: pNota(p) };
    for (const [id, c] of Object.entries(FORTES)) {
      if (!c.pos.includes(pos)) continue;
      const partes = c.de.map((d1) => {
        if (d1.f) {
          const med = mediana(ref.map((p) => (d1.f(p) / p.min) * 90)) || 0;
          return pctl((p) => ((d1.f(p) + (med * K_TAXA) / 90) / (p.min + K_TAXA)) * 90);
        }
        const tot = ref.reduce((a, p) => a + d1.tot(p), 0), base = tot ? ref.reduce((a, p) => a + d1.ok(p), 0) / tot : 0;
        return pctl((p) => (d1.ok(p) + base * d1.k) / (d1.tot(p) + d1.k));
      });
      const xunto = (p) => partes.reduce((a, g) => a + g(p), 0) / partes.length;
      const final = partes.length > 1 ? pctl(xunto) : xunto;
      for (const p of todos) p.fortes[id] = final(p);
    }
    for (const p of todos) {
      // de mellor a peor; se hai case empate (tramos de 5), antes o que máis pesa no xogo (orde do catálogo)
      p.fortesOrd = Object.keys(p.fortes).filter((id) => p.fortes[id] >= UMBRAL_FORTE)
        .sort((a, b) => Math.round(p.fortes[b] / 5) - Math.round(p.fortes[a] / 5));
    }
  }
  return { players, teams: equipos(d.teams), jornada: d.jornada };
}

/** Fiabilidade da mostra: "alta" ≥900', "media" 450-899', "pouca" <450'. */
export const mostra = (p) => (p.min >= 900 ? "alta" : p.min >= HABITUAL ? "media" : "pouca");

/* --------------------------------------------------------------- filtros -- */
/** f = {pos, teams:Set|null, minPct, extra:[{id, op:">="|"<=", v, p90}], seguidos:Set|null} */
export function filtrar(players, f) {
  return players.filter((p) =>
    (f.pos === "all" || p.pos === f.pos) &&
    (!f.team || p.team === f.team) &&
    p.pctMin >= f.minPct &&
    (!f.seguidos || f.seguidos.includes(p.id)) &&
    f.extra.every((e) => {
      const v = valor(p, e.id, e.p90);
      return v != null && (e.op === ">=" ? v >= e.v - 1e-9 : v <= e.v + 1e-9);
    }));
}

/** Xogan menos da metade dos minutos e renden como o 25 % mellor do seu posto. Sen porteiros. */
export const oportunidades = (ps, por = "impacto") => ps
  .filter((p) => p.pos !== "G" && p.pctMin < OCULTO.minutos && p.min >= 90 && p.pc[por] >= OCULTO.percentil)
  .sort((a, b) => b.pc[por] - a.pc[por]);

/* ------------------------------------------------------------ parecidos -- */
const r90 = (f) => (p) => (f(p) / p.min) * 90;
const cotaS = (a, b, p0, k) => (p) => (a(p) + p0 * k) / (b(p) + k);
const EQ = true;   // medida que marca o estilo do club: compárase coa dos seus compañeiros
/* [medida, peso por posto, EQ?]. O peso é a raíz da fiabilidade entre metades da tempada: o que
   non se repite dun xogador a si mesmo non serve para dicir que dous se parecen. */
const RASGOS = [
  [r90((p) => p.tir), { D: .32, M: .59, F: .32 }],
  [r90((p) => p.xg), { D: .10, M: .52, F: .34 }],
  [r90((p) => p.xa), { D: .46, M: .53, F: .40 }],
  [r90((p) => p.kp), { D: .56, M: .57, F: .25 }],
  [r90((p) => p.pTo), { D: .69, M: .83, F: .80, G: .70 }, EQ],
  [cotaS((p) => p.pOk, (p) => p.pTo, .75, 40), { D: .62, M: .71, F: .27, G: .32 }, EQ],
  [(p) => p.prT / Math.max(1, p.prT + p.poT), { D: .83, M: .80, F: .50 }, EQ],
  [(p) => p.lbT / Math.max(1, p.pTo), { D: .64, M: .70, F: .47, G: .52 }, EQ],
  [r90((p) => p.ceT), { D: .86, M: .85, F: .90 }],
  [r90((p) => p.reT), { D: .80, M: .79, F: .63 }],
  [r90((p) => p.con), { D: .67, M: .77, F: .74 }],
  [r90((p) => suma(p, "dis", "mal")), { D: .61, M: .77, F: .44 }],
  [r90((p) => p.duG + p.duP - p.aeG - p.aeP), { D: .72, M: .78, F: .66 }],
  [cotaS((p) => p.duG, (p) => p.duG + p.duP, .5, 30), { D: .26, M: .33, F: .46 }],
  [r90((p) => p.aeG + p.aeP), { D: .60, M: .80, F: .85, G: .37 }],
  [cotaS((p) => p.aeG, (p) => p.aeG + p.aeP, .5, 20), { D: .33, M: .28, F: .35 }],
  [r90((p) => p.enO), { D: .27, M: .41, F: .35 }],
  [r90((p) => p.int), { D: .42, M: .36, F: .55 }],
  [r90((p) => p.rec), { D: .45, M: .39, F: .66 }],
  [r90((p) => p.des), { D: .68, M: .66, F: .38 }],
  [r90((p) => p.blo), { D: .47, M: .38 }],
  [r90((p) => p.fal), { D: .47, M: .50, F: .41 }],
  [r90((p) => p.faR), { D: .41, M: .68, F: .63 }],
  [r90((p) => p.par), { G: .34 }],
  [r90((p) => p.sal), { G: .29 }],
  [r90((p) => p.lib), { G: .41 }],
];

/**
 * Os xogadores do mesmo posto ordenados por parecido co obxectivo. O % é sobre a distancia
 * típica: 100 = calcado, 50 = o que se parecen dous xogadores calquera dese posto.
 * Pases, acerto, pases longos e campo onde pasa dependen moito do estilo do equipo: réstaselles
 * o dos compañeiros de campo. Sen isto, os defensas do mesmo equipo saían parecidos por inercia.
 */
export function parecidos(players, alvo) {
  const ps = players.filter((p) => p.pos === alvo.pos && (p.min >= MIN_PARECIDOS || p.id === alvo.id));
  const usados = RASGOS.filter(([, w]) => w[alvo.pos]);
  const campo = ["min", "pTo", "pOk", "prT", "poT", "lbT"], eq = {};
  for (const p of players) if (p.pos !== "G") { const e = (eq[p.team] ??= {}); for (const c of campo) e[c] = (e[c] || 0) + p[c]; }
  const resto = (p) => { const o = {}; for (const c of campo) o[c] = eq[p.team][c] - p[c]; return o; };   // o equipo sen el
  const conta = alvo.pos !== "G";
  const cols = usados.map(([f, w, deEquipo]) => {
    const v = ps.map((p) => (deEquipo && conta ? f(p) - f(resto(p)) : f(p))), m = v.reduce((a, b) => a + b, 0) / v.length;
    const sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1;
    return v.map((x) => ((x - m) / sd) * Math.sqrt(w[alvo.pos]));
  });
  const d2 = (i, j) => cols.reduce((a, c) => a + (c[i] - c[j]) ** 2, 0);
  const pares = [];
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) pares.push(d2(i, j));
  const tipica = mediana(pares) || 1, a = ps.findIndex((p) => p.id === alvo.id);
  return ps.map((p, i) => ({ p, sim: 100 * 0.5 ** (d2(a, i) / tipica) }))
    .filter((x) => x.p.id !== alvo.id).sort((x, y) => y.sim - x.sim);
}

/* -------------------------------------------------------------- equipos -- */
const media = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
function equipos(ts) {
  const out = ts.map((e) => ({
    ...e, id: e.slug, udo: e.slug === "ourense",
    difA: e.gf - e.xgf,                       // + marca máis do que xera
    difD: e.xga - e.ga,                       // + encaixa menos do que concede
    resto: e.xga - e.ga - e.evitados,         // parte que non é do porteiro (puntería dos rivais)
    pPct: (e.pasesOk / e.pases) * 100, curto: (1 - e.longos / e.pases) * 100,
    duPct: (e.duelosG / e.duelos) * 100,
    ppda: e.pasesRival / e.accionsDef,
    roubos100: ((e.roubos + e.recup) / e.pasesRival) * 100,
  }));
  const z = (f) => {
    const v = out.map(f), m = media(v), sd = Math.sqrt(media(v.map((x) => (x - m) ** 2))) || 1;
    return (e) => (f(e) - m) / sd;
  };
  const xunto = (...gs) => (e) => media(gs.map((g) => g(e)));
  const aso = xunto(z((e) => e.pases / e.pj), z((e) => e.curto), z((e) => e.pPct));
  const int = xunto(z((e) => e.duelos / e.pj), z((e) => e.roubos100), z((e) => -e.ppda));
  const xs = out.map((e) => [aso(e), int(e)]);
  out.forEach((e, i) => { [e.asociativo, e.intenso] = xs[i]; });
  return out;
}
