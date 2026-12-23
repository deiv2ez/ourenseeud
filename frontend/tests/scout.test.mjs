// Corre con:  cd frontend && npm test
import assert from "node:assert/strict";
import test from "node:test";
import * as S from "../src/lib/scout.js";
import { RAPIDAS, TX } from "../src/data/scoutingText.js";

const SUMAS = ("gol penG penT xg asi xa kp tir pOk pTo prT poT lbT ceO ceT reO reT con faR fal dis mal enO sup int rec " +
  "des blo aeG aeP duG duP erT erG pp penC roj par gpr gcC sal lib").split(" ");
const COLS = ["key", "team", "name", "pos", "min", "pj", "nota", "media", "marxe", "achega", "prov", "valor", "impacto",
  "ataque", "balon", "defensa", "erros", "porteria", "equipo", ...SUMAS];
let k = 0;
const xog = (o) => { const b = { key: `p${k++}`, team: "lugo", name: "X", pos: "M", min: 900, pj: 10, nota: 5.5, media: 5.5, impacto: 0,
  pOk: 300, pTo: 400, duG: 40, duP: 40, aeG: 5, aeP: 5, xg: 1, xa: 1, kp: 10, rec: 40, ...o }; return COLS.map((c) => b[c] ?? 0); };
const eq = (slug, o = {}) => ({ slug, name: slug, pj: 17, gf: 20, ga: 20, xgf: 20, xga: 20, pases: 6000, pasesOk: 4500, longos: 900,
  duelos: 1700, duelosG: 850, recup: 700, roubos: 300, pasesRival: 6000, accionsDef: 600, evitados: 0, ...o });
const datos = (extra = []) => S.preparar({ jornada: 17, cols: COLS, teams: [eq("lugo"), eq("ourense", { gf: 8, pases: 5000 })],
  players: [...Array.from({ length: 20 }, (_, i) => xog({ impacto: i / 100, xg: 1 + i / 10, kp: 5 + i })), ...extra] });

test("cada métrica dá un número ou null, en total e por 90", () => {
  const p = datos().players[0];
  for (const id of Object.keys(S.METRICAS)) for (const q of [true, false]) {
    const v = S.valor(p, id, q);
    assert.ok(v === null || Number.isFinite(v), id);
    assert.equal(typeof S.fmt(id, v, q), "string");
  }
  assert.equal(S.valor({ ...p, gol: 5, min: 450 }, "gol", true), 1);
  assert.equal(S.valor({ ...p, gol: 5, min: 450 }, "gol", false), 5);
  assert.equal(S.fmt("difG", -0.04, false), "0.0");      // nunca "−0.0"
});

test("un % sen mostra abondo non conta nin pasa filtros", () => {
  const d = datos([xog({ name: "Poucos", duG: 3, duP: 0 })]), f = { pos: "all", team: "", minPct: 0, extra: [{ id: "duPct", op: ">=", v: 60 }] };
  assert.equal(S.valor(d.players.at(-1), "duPct"), null);
  assert.ok(!S.filtrar(d.players, f).some((p) => p.name === "Poucos"));
});

test("os filtros combínanse", () => {
  const d = datos([xog({ name: "Si", team: "ourense", pos: "D", nota: 7 }), xog({ name: "Non", team: "ourense", pos: "D", nota: 7, erG: 1 })]);
  const r = S.filtrar(d.players, { pos: "D", team: "ourense", minPct: 20, extra: [{ id: "nota", op: ">=", v: 6 }, { id: "graves", op: "<=", v: 0 }] });
  assert.deepEqual(r.map((p) => p.name), ["Si"]);
});

test("talento oculto: poucos minutos e arriba no seu posto, sen porteiros", () => {
  const d = datos([xog({ name: "Oculto", min: 500, valor: 3 }), xog({ name: "Titular", min: 1500, valor: 9 }),
    xog({ name: "Frouxo", min: 500, valor: -3 }), xog({ name: "Porteiro", pos: "G", min: 500, valor: 3 })]);
  const r = S.oportunidades(d.players).map((p) => p.name);
  assert.ok(r.includes("Oculto") && !r.includes("Titular") && !r.includes("Frouxo") && !r.includes("Porteiro"));
});

test("talento oculto: xogar nun equipo bo non basta", () => {
  // no lugo todos suman moito; "Un máis" fai o mesmo ca os seus compañeiros, "Destaca" moito máis ca os do ourense
  const bos = Array.from({ length: 12 }, () => xog({ team: "lugo", valor: 4 })), frouxos = Array.from({ length: 12 }, () => xog({ team: "ourense", valor: -4 }));
  const d = datos([...bos, ...frouxos, xog({ name: "Un máis", min: 500, valor: 2.2 }), xog({ name: "Destaca", team: "ourense", min: 500, valor: 1 })]);
  const r = S.oportunidades(d.players).map((p) => p.name);
  assert.ok(r.includes("Destaca") && !r.includes("Un máis"));
  // e o bloque "equipo con el no campo" non conta
  const [a, b] = datos([xog({ valor: 1, equipo: 0 }), xog({ valor: 6, equipo: 5 })]).players.slice(-2);
  assert.ok(Math.abs(a.propio - b.propio) < 0.02);
});

test("tipo de xogador: central ou lateral segundo como xoga", () => {
  const c = Array.from({ length: 10 }, (_, i) => xog({ pos: "D", des: 60 + i, aeG: 30, aeP: 20, poT: 300, prT: 100 }));
  const l = Array.from({ length: 10 }, (_, i) => xog({ pos: "D", des: 15, ceT: 40 + i, reT: 25, poT: 180, prT: 220 }));
  const d = datos([...c, ...l]).players.filter((p) => p.pos === "D");
  assert.deepEqual(d.map((p) => p.perfil), [...c.map(() => "central"), ...l.map(() => "lateral")]);
});

test("parecidos: o calcado sae primeiro e só hai xogadores do mesmo posto", () => {
  const raro = { pTo: 900, pOk: 800, reT: 60, reO: 40, ceT: 50, xg: 6 };
  const d = datos([xog({ name: "A", ...raro }), xog({ name: "B", ...raro }), xog({ name: "Def", pos: "D", ...raro })]);
  const r = S.parecidos(d.players, d.players.find((p) => p.name === "A"));
  assert.equal(r[0].p.name, "B");
  assert.ok(r[0].sim > 99.9 && r.every((x) => x.p.pos === "M" && x.sim >= 0 && x.sim <= 100) && !r.some((x) => x.p.name === "A"));
});

test("parecidos: o estilo do equipo non conta, si o papel dentro del", () => {
  // "lugo" pasa moito e "ourense" pouco; Igual fai no ourense o mesmo papel ca Alvo no lugo
  const papel = { ceT: 40, reT: 30, tir: 20 }, base = { pTo: 300, pOk: 225 };
  const d = datos([xog({ name: "Alvo", ...papel, pTo: 500, pOk: 375 }), xog({ name: "Compa", ceT: 35, reT: 26, tir: 17, pTo: 500, pOk: 375 }),
    ...Array.from({ length: 10 }, () => xog({ team: "ourense", ...base })), xog({ name: "Igual", team: "ourense", ...papel, pTo: 400, pOk: 300 })]);
  assert.equal(S.parecidos(d.players, d.players.find((p) => p.name === "Alvo"))[0].p.name, "Igual");
});

test("puntos fortes por orde e co que pesa máis diante", () => {
  const p = datos([xog({ name: "Crac", xg: 9, con: 9000, xa: 0 })]).players.at(-1);
  assert.equal(p.fortesOrd[0], "remate");
  assert.ok(p.fortesOrd.includes("conducion"));
});

test("equipos e liga baleira", () => {
  const [l, o] = datos().teams;
  assert.equal(o.difA, -12);
  assert.ok(l.asociativo > o.asociativo && o.udo);
  assert.deepEqual(S.preparar({ jornada: null, cols: COLS, players: [], teams: [] }).players, []);
});

test("textos: as mesmas claves en gl e es, e buscas rápidas válidas", () => {
  const claves = (o, a = "") => Object.entries(o).flatMap(([q, v]) => (v && typeof v === "object" && !Array.isArray(v) ? claves(v, `${a}${q}.`) : [a + q])).sort();
  assert.deepEqual(claves(TX.gl), claves(TX.es));
  for (const [q, r] of Object.entries(RAPIDAS)) { assert.ok(TX.gl.quick[q]); for (const [id] of r.extra) assert.ok(S.METRICAS[id], id); }
});
