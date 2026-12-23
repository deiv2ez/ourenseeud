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
const taxa = (f) => ({ f });
const cota = (ok, tot, k) => ({ ok, tot, k });
const terra = (p) => p.duG - p.aeG, terraT = (p) => suma(p, "duG", "duP") - suma(p, "aeG", "aeP");
/* Puntos fortes. En cada posto só se miran os que lle tocan; fam: dos da mesma familia só se
   amosa un, para non dicir o mesmo dúas veces. A orde desempata (primeiro, o que máis pesa). */
export const FORTES = {
  remate: { n: ["Chega ao gol", "Llega al gol"], pos: "DMF", fam: "gol", de: [taxa((p) => p.xg)] },
  claras: { n: ["Crea ocasións claras", "Crea ocasiones claras"], pos: "DMF", fam: "crea", de: [taxa((p) => p.xa)] },
  ultimo: { n: ["Último pase", "Último pase"], pos: "DMF", fam: "crea", de: [taxa((p) => p.kp)] },
  regate: { n: ["Desborda no regate", "Desborda en el regate"], pos: "DMF", fam: "regate", de: [taxa((p) => p.reO)] },
  aereo: { n: ["Domina por arriba", "Domina por arriba"], pos: "DMF", fam: "aereo", de: [cota((p) => p.aeG, (p) => suma(p, "aeG", "aeP"), 20), taxa((p) => p.aeG)] },
  corta: { n: ["Corta xogadas", "Corta jugadas"], pos: "DMF", fam: "roubo", de: [taxa((p) => p.int)] },
  duelos: { n: ["Forte no corpo a corpo", "Fuerte en el cuerpo a cuerpo"], pos: "DMF", fam: "duelo", de: [cota(terra, terraT, 30), taxa(terra)] },
  recupera: { n: ["Recupera balóns", "Recupera balones"], pos: "DMF", fam: "roubo", de: [taxa((p) => p.rec)] },
  tiro: { n: ["Remata moito", "Remata mucho"], pos: "DMF", fam: "gol", de: [taxa((p) => p.tir)] },
  centro: { n: ["Bo centrador", "Buen centrador"], pos: "DMF", fam: "centro", de: [taxa((p) => p.ceO)] },
  conducion: { n: ["Conduce o balón", "Conduce el balón"], pos: "DMF", fam: "regate", de: [taxa((p) => p.con)] },
  circula: { n: ["Manexa o xogo", "Maneja el juego"], pos: "DMF", fam: "pase", de: [taxa((p) => p.pTo)] },
  pase: { n: ["Pase seguro", "Pase seguro"], pos: "DMF", fam: "pase", de: [cota((p) => p.pOk, (p) => p.pTo, 60)] },
  longo: { n: ["Xogo en longo", "Juego en largo"], pos: "DM", fam: "pase", de: [taxa((p) => p.lbT)] },
  area: { n: ["Despexa o perigo", "Despeja el peligro"], pos: "DM", fam: "area", de: [taxa((p) => p.des)] },
  bloqueo: { n: ["Bloquea remates", "Bloquea remates"], pos: "DM", fam: "area", de: [taxa((p) => p.blo)] },
  avanza: { n: ["Xoga en campo rival", "Juega en campo rival"], pos: "DMF", fam: "avanza", de: [cota((p) => p.prT, (p) => suma(p, "prT", "poT"), 40)] },
  entrada: { n: ["Bo á entrada", "Bueno en la entrada"], pos: "DMF", fam: "duelo", de: [taxa((p) => p.enO)] },
  faltas: { n: ["Provoca faltas", "Provoca faltas"], pos: "DMF", fam: "faltas", de: [taxa((p) => p.faR)] },
  coida: { n: ["Non perde balóns", "No pierde balones"], pos: "DMF", fam: "coida", de: [cota((p) => p.pTo + p.reT - suma(p, "dis", "mal"), (p) => p.pTo + p.reT, 60)] },
  limpo: { n: ["Defende sen faltas", "Defiende sin faltas"], pos: "DM", fam: "limpo", de: [taxa((p) => -p.fal)] },
  evitados: { n: ["Evita goles", "Evita goles"], pos: "G", fam: "por", de: [taxa((p) => p.gpr)] },
  saidas: { n: ["Domina a área", "Domina el área"], pos: "G", fam: "area", de: [taxa((p) => suma(p, "sal", "aeG", "lib"))] },
  pe: { n: ["Xogo de pé", "Juego de pie"], pos: "G", fam: "pe", de: [cota((p) => p.pOk, (p) => p.pTo, 60), taxa((p) => p.pTo)] },
  traballo: { n: ["Moitas paradas", "Muchas paradas"], pos: "G", fam: "por2", de: [taxa((p) => p.par)] },
};
/* aspectos da comparación entre dous xogadores (os demais repiten información) */
export const VERSUS = ["remate", "claras", "ultimo", "regate", "conducion", "centro", "circula", "pase", "avanza", "duelos", "aereo", "corta", "recupera", "area", "evitados", "traballo", "saidas", "pe"];

/* Tipo de xogador, deducido de como xoga (Sofascore só dá catro postos). [sobe, baixa].
   Central/lateral coincide no 95 % dos casos entre dúas metades da tempada; os tipos de medio e
   dianteiro, no 60 % (por azar, 21-27 %): son orientativos. */
export const PERFIS = {
  central: { n: ["Central", "Central"], pos: "D", mais: ["des", "aeT", "lb"], menos: ["cen", "reg", "opp"] },
  lateral: { n: ["Lateral", "Lateral"], pos: "D", mais: ["cen", "reg", "opp"], menos: ["des", "aeT"] },
  pivote: { n: ["Pivote", "Pivote"], pos: "M", mais: ["recu", "des", "pas"], menos: ["opp", "tir", "cen"] },
  organizador: { n: ["Organizador", "Organizador"], pos: "M", mais: ["pas", "pct", "kp"], menos: ["cen", "aeT"] },
  chegador: { n: ["Chegador", "Llegador"], pos: "M", mais: ["tir", "xg", "opp"], menos: ["pas", "cen"] },
  loitador: { n: ["Loitador", "Luchador"], pos: "M", mais: ["duT", "aeT", "ent"], menos: ["pct", "kp"] },
  bandaM: { n: ["Banda", "Banda"], pos: "M", mais: ["cen", "reg", "opp"], menos: ["des", "pas"] },
  bandaF: { n: ["Extremo", "Extremo"], pos: "F", mais: ["cen", "reg", "con"], menos: ["aeT", "xg"] },
  rematador: { n: ["Rematador", "Rematador"], pos: "F", mais: ["xg", "tir"], menos: ["cen", "pas"] },
  referencia: { n: ["Referencia", "Referencia"], pos: "F", mais: ["aeT", "duP"], menos: ["cen", "reg"] },
  apoio: { n: ["Asociativo", "Asociativo"], pos: "F", mais: ["pas", "kp", "pct"], menos: ["aeT", "tir"] },
};
const m90 = (f) => (p, med) => ((f(p) + ((med ?? 0) * K_TAXA) / 90) / (p.min + (med == null ? 0 : K_TAXA))) * 90;
const MEDIDAS = {
  des: m90((p) => p.des), aeT: m90((p) => p.aeG + p.aeP), cen: m90((p) => p.ceT), reg: m90((p) => p.reT), pas: m90((p) => p.pTo),
  recu: m90((p) => p.rec + p.int), tir: m90((p) => p.tir), xg: m90((p) => p.xg), kp: m90((p) => p.kp), con: m90((p) => p.con), ent: m90((p) => p.enO),
  duT: m90((p) => p.duG + p.duP - p.aeG - p.aeP), lb: (p) => (p.lbT + 6) / (p.pTo + 40), opp: (p) => (p.prT + 20) / (p.prT + p.poT + 40),
  pct: (p) => (p.pOk + 30) / (p.pTo + 40), duP: (p) => (p.duG + 15) / (p.duG + p.duP + 30),
};
function perfis(todos, ref, pos) {
  if (ref.length < 8) return;
  const z = {};
  for (const [k, f] of Object.entries(MEDIDAS)) {
    const med = f.length > 1 ? mediana(ref.map((p) => f(p))) : null, g = (p) => (med == null ? f(p) : f(p, med));
    const v = ref.map(g), m = v.reduce((a, b) => a + b, 0) / v.length, sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1;
    z[k] = (p) => (g(p) - m) / sd;
  }
  const puntos = Object.entries(PERFIS).filter(([, c]) => c.pos === pos).map(([id, c]) => {
    const g = (p) => c.mais.reduce((a, k) => a + z[k](p), 0) - c.menos.reduce((a, k) => a + z[k](p), 0);
    const v = ref.map(g), sd = Math.sqrt(v.reduce((a, b) => a + b * b, 0) / v.length) || 1;
    return [id, (p) => g(p) / sd];
  });
  for (const p of todos) p.perfil = puntos.map(([id, g]) => [id, g(p)]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
export const UMBRAL_FORTE = 75;

function puntosFortes(todos, ref, pos) {
  const pctl = (f) => { const r = ref.map(f); return (p) => posto(r, f(p)); };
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
}

const K_IMPACTO = 800;      // minutos de proba, igual ca no backend (scouting.py)
/* Impacto propio: sen o bloque "equipo con el no campo" e restando o que suman por 90' os seus
   compañeiros. Sen isto, 20 de 26 talentos ocultos saían dos cinco primeiros. */
function sobreCompas(players) {
  const eq = {}, ind = (p) => p.valor - p.equipo;
  for (const p of players) if (p.pos !== "G") { const e = (eq[p.team] ??= { v: 0, m: 0 }); e.v += ind(p); e.m += p.min; }
  for (const p of players) {
    const e = eq[p.team], fora = p.pos === "G" ? 0 : 1;
    const resto = e ? (e.v - fora * ind(p)) / Math.max(1, e.m - fora * p.min) : 0;
    p.propio = ((ind(p) - resto * p.min) / (p.min + K_IMPACTO)) * 90;
  }
}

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
  sobreCompas(players);
  for (const pos of "GDMF") {
    const todos = players.filter((p) => p.pos === pos);
    const ref = todos.filter((p) => p.min >= HABITUAL);
    const pctl = (f) => { const r = ref.map(f); return (p) => posto(r, f(p)); };
    perfis(todos, ref, pos);
    const pImp = pctl((p) => p.impacto), pMed = pctl((p) => p.media ?? 0), pNota = pctl((p) => p.nota ?? 0), pPro = pctl((p) => p.propio);
    for (const p of todos) p.pc = { propio: pPro(p), impacto: pImp(p), media: pMed(p), nota: pNota(p) };
    // un central compárase con centrais e un lateral con laterais; o resto, co seu posto
    const tipos = pos === "D" && ref.length >= 40 ? ["central", "lateral"].map((t) => (p) => p.perfil === t) : [() => true];
    for (const eTipo of tipos) puntosFortes(todos.filter(eTipo), ref.filter(eTipo), pos);
    for (const p of todos) {
      // de mellor a peor; se hai case empate (tramos de 5), antes o que máis pesa no xogo (orde do catálogo)
      p.fortesOrd = Object.keys(p.fortes).filter((id) => p.fortes[id] >= UMBRAL_FORTE)
        .sort((a, b) => Math.round(p.fortes[b] / 5) - Math.round(p.fortes[a] / 5));
      const vistas = new Set();
      p.fortesOrd = p.fortesOrd.filter((id) => !vistas.has(FORTES[id].fam) && vistas.add(FORTES[id].fam));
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
    (!f.perfil || p.perfil === f.perfil) &&
    p.pctMin >= f.minPct &&
    (!f.seguidos || f.seguidos.includes(p.id)) &&
    f.extra.every((e) => {
      const v = valor(p, e.id, e.p90);
      return v != null && (e.op === ">=" ? v >= e.v - 1e-9 : v <= e.v + 1e-9);
    }));
}

/** Xogan menos da metade dos minutos e renden como o 25 % mellor do seu posto. Sen porteiros. */
export const oportunidades = (ps, por = "propio") => ps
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
