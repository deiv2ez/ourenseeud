import { useEffect, useMemo, useState } from "react";
import { api } from "./lib/api";
import * as S from "./lib/scout";
import { RAPIDAS, TX } from "./data/scoutingText";
import Scatter from "./Scatter";
import { Crest, Loading, RED, SectionHead, T, ratingColor, signed } from "./ui";

/* ============================================================================
   SCOUTING — cruza os datos de todos os xogadores e equipos do grupo.
   Os cálculos están en lib/scout.js, os textos en data/scoutingText.js e a gráfica en
   Scatter.jsx. Aquí só hai pantalla.
   ============================================================================ */

const GRIS = "#a8a8a8", ESCURO = "#525252";
const equipo = (slug) => ({ ...(T[slug] || { n: slug, c: "#888", s: "?" }), k: slug });
const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const num = (dec) => (v) => v.toFixed(dec).replace("-", "−");
const EQUIPOS = Object.keys(T).sort((a, b) => T[a].n.localeCompare(T[b].n));

/* -------------------------------------------------------------- pezas ----- */
function Seg({ options, value, onChange, scroll, cheo }) {
  return (
    <div className={`max-w-full gap-1 text-xs ${cheo ? "flex w-full sm:w-auto" : "inline-flex"} ${scroll ? "scroll-x" : cheo ? "" : "flex-wrap"}`}>
      {options.map(([k, label]) => (
        <button key={k} onClick={() => onChange(k)} aria-pressed={value === k}
          className={`tap whitespace-nowrap rounded-md py-1.5 font-medium ${cheo ? "flex-1 px-1.5 sm:flex-none sm:px-3" : "shrink-0 px-3"} ${value === k ? "bg-neutral-800 text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"}`}>{label}</button>
      ))}
    </div>
  );
}
function Tabs({ options, value, onChange }) {
  return (
    <div className="mb-4 inline-flex flex-wrap gap-1 rounded-lg border border-neutral-200 bg-white p-1">
      {options.map(([k, label]) => (
        <button key={k} onClick={() => onChange(k)} aria-pressed={value === k}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${value === k ? "text-white" : "text-neutral-600 hover:text-neutral-900"}`}
          style={value === k ? { backgroundColor: RED } : undefined}>{label}</button>
      ))}
    </div>
  );
}
function Card({ title, sub, children }) {
  return (
    <section className="mb-4 rounded-lg border border-neutral-200 bg-white p-4">
      {title && <h3 className="text-xs font-bold uppercase tracking-wide text-neutral-500">{title}</h3>}
      {sub && <p className="mb-3 mt-1 text-xs text-neutral-500">{sub}</p>}
      {children}
    </section>
  );
}
const Note = ({ children }) => <p className="mt-3 text-[11px] text-neutral-500">{children}</p>;
const SELECT = "min-w-0 rounded-md border border-neutral-200 bg-white px-2 py-1.5 text-sm";

function Badge({ p, size = "h-7 w-9" }) {
  return (
    <span className={`inline-grid ${size} shrink-0 place-items-center rounded-md text-xs font-black tabular-nums text-white`}
      style={{ backgroundColor: ratingColor(p.nota), outline: p.prov ? "1.5px dashed #a3a3a3" : "none", outlineOffset: 1 }}>{p.nota?.toFixed(1) ?? "–"}</span>
  );
}
/* Fila de xogador: escudo, nome, detalle, dato e nota. Toda ela abre a ficha. */
function Row({ ctx, p, detail, right }) {
  const { x, open, L } = ctx;
  return (
    <li className="border-b border-neutral-100 last:border-0">
      <button onClick={() => open(p)} className="flex w-full items-center gap-2.5 py-2 text-left hover:bg-neutral-50">
        <Crest team={equipo(p.team)} size={22} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold leading-tight" style={p.udo ? { color: RED } : undefined}>{p.name}
            <span className="ml-1.5 text-[10px] font-bold text-neutral-500">{tipoTxt(p, x, L)}</span></span>
          <span className="block text-[11px] leading-snug text-neutral-500 sm:truncate">{detail ?? forteTxt(p, x, L)}</span>
        </span>
        {right != null && <span className="shrink-0 text-right text-xs tabular-nums text-neutral-600">{right}</span>}
        <Badge p={p} />
      </button>
    </li>
  );
}
function List({ title, items, ctx, detail, right, first = 5, empty, sub }) {
  const [n, setN] = useState(first);
  useEffect(() => setN(first), [items, first]);
  return (
    <div className="min-w-0">
      <h4 className="mb-1 text-xs font-bold text-neutral-700">{title}</h4>
      {sub}
      {!items.length ? <p className="py-3 text-xs text-neutral-500">{empty || "—"}</p> : <ul>{items.slice(0, n).map((p) => <Row key={p.id} ctx={ctx} p={p} detail={detail?.(p)} right={right?.(p)} />)}</ul>}
      {items.length > n && <button onClick={() => setN(n + 10)} className="mt-1 w-full rounded-md py-1.5 text-xs font-semibold text-neutral-500 hover:bg-neutral-50">{ctx.x.more} ({items.length - n})</button>}
    </div>
  );
}
/* tipo deducido (Central, Pivote…) ou, se non hai, o posto */
const tipoTxt = (p, x, L) => (p.perfil ? S.PERFIS[p.perfil].n[L === "es" ? 1 : 0] : x.pos[p.pos]);
const forteTxt = (p, x, L, n = 2) => {
  const fs = p.fortesOrd.slice(0, n);
  return fs.length ? fs.map((k) => S.FORTES[k].n[L === "es" ? 1 : 0]).join(" · ") : x.noForte;
};
function Mostra({ p, x }) {
  const m = S.mostra(p), n = { alta: 3, media: 2, pouca: 1 }[m];
  return <span className="inline-flex items-center gap-0.5 align-middle" title={x.sample[m]} role="img" aria-label={x.sample[m]}>
    {[1, 2, 3].map((i) => <i key={i} className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: i <= n ? ESCURO : "#dcdcdc" }} />)}</span>;
}
function Tip({ p, lines, ctx }) {
  const { x } = ctx;
  return (
    <>
      <div className="mb-1.5 flex items-center gap-2">
        <Crest team={equipo(p.team)} size={20} />
        <span className="min-w-0 flex-1 font-bold leading-tight">{p.name}<span className="block text-[10px] font-medium text-neutral-500">{tipoTxt(p, x, ctx.L)} · {p.min} {x.min} ({p.pctMin.toFixed(0)}%)</span></span>
        <Badge p={p} />
      </div>
      {lines.map(([k, v]) => <div key={k} className="flex justify-between gap-2 py-0.5"><span className="text-neutral-500">{k}</span><b className="tabular-nums">{v}</b></div>)}
    </>
  );
}
/* Gráfica de xogadores: cores, etiquetas e lenda iguais en todas as ferramentas. */
function PlayerChart({ ctx, ps, fx, fy, fxFmt, fyFmt, pri, lines, ...rest }) {
  const { x, hl, open } = ctx;
  const points = useMemo(() => ps.map((p) => {
    const px = fx(p), py = fy(p);
    if (px == null || py == null) return null;
    const udo = hl && p.udo;
    const extra = pri?.(p);
    return { id: p.id, p, name: p.name, x: px, y: py, udo, pri: udo ? 1e6 + p.min : extra ?? null,
      color: hl ? (udo ? RED : extra != null ? ESCURO : GRIS) : ratingColor(p.nota) };
  }).filter(Boolean), [ps, fx, fy, pri, hl]);
  if (!points.length) return <p className="py-12 text-center text-sm text-neutral-500">{x.none}</p>;
  return (
    <>
      <Scatter points={points} fx={fxFmt} fy={fyFmt} onOpen={open} openLabel={x.open} tip={(p) => <Tip p={p} lines={lines(p)} ctx={ctx} />} {...rest} />
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-neutral-500">
        {hl ? <>
          <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: RED }} />{x.legUdo}</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: GRIS }} />{x.legRest}</span>
        </> : <span className="inline-flex items-center gap-1.5">{x.legNota}:
          {[[4, "<5"], [5, "5"], [6, "6"], [7, "7"], [8, "8"], [9, "9+"]].map(([v, l]) => <span key={v} className="inline-flex items-center gap-0.5"><i className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: ratingColor(v) }} />{l}</span>)}</span>}
        <span className="sm:hidden">{x.tapHint}</span>
      </div>
    </>
  );
}
const Two = ({ children }) => <div className="mt-5 grid gap-x-8 gap-y-5 border-t border-neutral-100 pt-4 md:grid-cols-2">{children}</div>;

/* ------------------------------------------------------------ filtros ----- */
const FILTRO0 = { pos: "all", team: "", perfil: "", minPct: 20, extra: [], fav: false };
const GRUPOS = {
  xeral: ["nota", "media", "achega", "pctMin", "min", "graves"],
  ataque: ["gol", "xg", "difG", "gaEsp", "tir", "reO", "reT", "rePct"],
  crea: ["asi", "xa", "difA", "kp", "ceT", "cePct"],
  balon: ["pTo", "pPct", "lbPct", "con", "perd", "faR"],
  def: ["duG", "duT", "duPct", "aeG", "aePct", "enO", "sup", "recu", "desb", "fal"],
  por: ["par", "gpr"],
};
function Filters({ ctx, f, setF, count }) {
  const { x, L, p90, setP90, hl, setHl, favs } = ctx;
  const [novo, setNovo] = useState(null);      // {id, op, v}
  const [aberto, setAberto] = useState(false); // só en móbil: en escritorio vese todo
  const set = (o) => setF({ ...f, ...o });
  const suxire = (id) => { const xs = ctx.players.filter((p) => p.min >= 450).map((p) => S.valor(p, id, p90)).filter((v) => v != null); return +(S.mediana(xs) ?? 0).toFixed(S.METRICAS[id].suma && p90 ? 2 : S.METRICAS[id].dec); };
  const engadir = (ev) => {
    ev.preventDefault();
    const v = parseFloat(String(novo.v).replace(",", "."));
    if (Number.isNaN(v)) return;
    set({ extra: [...f.extra.filter((e) => !(e.id === novo.id && e.op === novo.op)), { id: novo.id, op: novo.op, v, p90 }] });
    setNovo(null);
  };
  const limpo = JSON.stringify(f) === JSON.stringify(FILTRO0);
  return (
    <section className="mb-4 rounded-lg border border-neutral-200 bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Seg cheo value={f.pos} onChange={(pos) => set({ pos, perfil: S.PERFIS[f.perfil]?.pos === pos ? f.perfil : "" })} options={[["all", x.all], ...Object.entries(x.pos)]} />
        <select aria-label={x.teams} value={f.team} onChange={(e) => set({ team: e.target.value })} className={`${SELECT} flex-1 sm:flex-none`}>
          <option value="">{x.every}</option>
          {EQUIPOS.map((k) => <option key={k} value={k}>{T[k].n}</option>)}
        </select>
        <span className="shrink-0 sm:ml-auto"><Seg value={p90 ? "p90" : "tot"} onChange={(k) => setP90(k === "p90")} options={[["tot", x.tot], ["p90", x.p90]]} /></span>
      </div>
      <button onClick={() => setAberto(!aberto)} aria-expanded={aberto} className="tap mt-1 flex w-full items-center justify-between text-xs sm:hidden">
        <span className="font-semibold text-neutral-700">{aberto ? x.lessF : x.moreF} {aberto ? "▴" : "▾"}</span>
        <span className="tabular-nums text-neutral-500">≥{f.minPct}% {x.min}{f.extra.length ? ` · ${f.extra.length} ${x.addF.toLowerCase()}${f.extra.length > 1 ? "s" : ""}` : ""} · <b className="text-neutral-800">{x.count(count)}</b></span>
      </button>
      <div className={aberto ? "" : "hidden sm:block"}>
      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
        <select aria-label={x.anyProfile} title={x.profileHelp} value={f.perfil} onChange={(e) => set({ perfil: e.target.value, pos: S.PERFIS[e.target.value]?.pos ?? f.pos })} className={SELECT}>
          <option value="">{x.anyProfile}</option>
          {["D", "M", "F"].map((q) => <optgroup key={q} label={x.pos[q]}>{Object.entries(S.PERFIS).filter(([, c]) => c.pos === q).map(([id, c]) => <option key={id} value={id}>{c.n[L === "es" ? 1 : 0]}</option>)}</optgroup>)}
        </select>
        <button onClick={() => setHl(!hl)} aria-pressed={hl} className="tap rounded-md border px-3 py-1.5 font-semibold"
          style={hl ? { borderColor: RED, color: RED } : { borderColor: "#e5e5e5", color: "#737373" }}>{hl ? "● " : "○ "}{x.hl}</button>
        <button onClick={() => set({ fav: !f.fav })} aria-pressed={f.fav} disabled={!favs.length && !f.fav}
          className={`tap rounded-md px-3 py-1.5 font-semibold disabled:opacity-40 ${f.fav ? "bg-neutral-800 text-white" : "bg-neutral-100 text-neutral-600"}`}>★ {x.fav}{favs.length ? ` (${favs.length})` : ""}</button>
      </div>
      <label className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-600">
        <span>{x.minPct} <b className="tabular-nums text-neutral-900">{f.minPct}%</b> {x.ofMin}</span>
        <input type="range" min="0" max="90" step="5" value={f.minPct} onChange={(e) => set({ minPct: +e.target.value })} className="h-6 min-w-[10rem] flex-1" style={{ accentColor: RED }} />
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
        {f.extra.map((e) => (
          <button key={e.id + e.op} title={x.remove} aria-label={`${x.remove}: ${S.nomeM(e.id, L, e.p90)}`} onClick={() => set({ extra: f.extra.filter((q) => q !== e) })}
            className="tap rounded-full border border-neutral-300 bg-white px-2.5 py-1 font-medium text-neutral-700">
            {S.nomeM(e.id, L, e.p90)} {e.op === ">=" ? "≥" : "≤"} <b className="tabular-nums">{String(e.v).replace("-", "−")}{S.METRICAS[e.id].u || ""}</b> <span className="text-neutral-400">✕</span>
          </button>
        ))}
        {!novo && <button onClick={() => setNovo({ id: "nota", op: ">=", v: suxire("nota") })} className="tap rounded-full border border-dashed border-neutral-400 px-3 py-1 font-semibold text-neutral-600">＋ {x.addF}</button>}
        <select aria-label={x.profiles} value="" onChange={(e) => { const r = RAPIDAS[e.target.value]; setF({ ...FILTRO0, pos: r.pos, perfil: r.perfil || "", minPct: r.minPct, extra: r.extra.map(([id, op, v, q]) => ({ id, op, v, p90: !!q })) }); }}
          className="rounded-full border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-600">
          <option value="" disabled>{x.profiles}</option>
          {Object.keys(RAPIDAS).map((k) => <option key={k} value={k}>{x.quick[k]}</option>)}
        </select>
        {!limpo && <button onClick={() => { setF(FILTRO0); setNovo(null); }} className="px-1.5 py-1 font-semibold text-neutral-500 underline">{x.clear}</button>}
        <span className="ml-auto hidden font-semibold tabular-nums text-neutral-700 sm:inline" aria-live="polite">{x.count(count)}</span>
      </div>
      {novo && (
        <form onSubmit={engadir} className="mt-2 flex flex-wrap items-center gap-2 rounded-md bg-neutral-50 p-2 text-sm">
          <select aria-label={x.metric} value={novo.id} onChange={(e) => setNovo({ ...novo, id: e.target.value, v: suxire(e.target.value) })} className={`${SELECT} flex-1`}>
            {Object.entries(GRUPOS).map(([g, ids]) => <optgroup key={g} label={x.cols[g]}>{ids.map((id) => <option key={id} value={id}>{S.nomeM(id, L, p90)}</option>)}</optgroup>)}
          </select>
          <select aria-label="≥ ≤" value={novo.op} onChange={(e) => setNovo({ ...novo, op: e.target.value })} className={SELECT}>
            <option value=">=">{x.atLeast}</option><option value="<=">{x.atMost}</option>
          </select>
          <input aria-label={x.value} inputMode="decimal" value={novo.v} onChange={(e) => setNovo({ ...novo, v: e.target.value })} className={`${SELECT} w-20 tabular-nums`} />
          <button className="rounded-md bg-neutral-800 px-3 py-1.5 text-xs font-bold text-white">{x.add}</button>
          <button type="button" onClick={() => setNovo(null)} aria-label={x.remove} className="px-2 text-neutral-400">✕</button>
        </form>
      )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------ talento oculto ----- */
const DOM_MIN = [0, 102], DOM_PC = [0, 112], pctTxt = (v) => `${v}%`;
function Talento({ ctx, ps, pos }) {
  const { x } = ctx;
  const [by, setBy] = useState("propio");
  const campo = useMemo(() => ps.filter((p) => p.pos !== "G"), [ps]);
  const ops = useMemo(() => S.oportunidades(campo, by), [campo, by]);
  const rank = useMemo(() => new Map(ops.map((p, i) => [p.id, ops.length - i])), [ops]);
  const fx = useMemo(() => (p) => p.pctMin, []), fy = useMemo(() => (p) => p.pc[by], [by]), pri = useMemo(() => (p) => rank.get(p.id), [rank]);
  const zone = useMemo(() => ({ x: [0, S.OCULTO.minutos], y: [S.OCULTO.percentil, 112], label: x.talZone }), [x]);
  if (pos === "G") return <Card title={x.talT}><p className="py-8 text-center text-sm text-neutral-500">{x.talGK}</p></Card>;
  return (
    <Card title={x.talT} sub={x.talS}>
      <div className="mb-3"><Seg value={by} onChange={setBy} options={Object.entries(x.talBy)} /></div>
      <PlayerChart ctx={ctx} ps={campo} fx={fx} fy={fy} pri={pri} zone={zone} xDom={DOM_MIN} yDom={DOM_PC} xLabel={x.talX} yLabel={x.talY} fxFmt={pctTxt} fyFmt={pctTxt}
        lines={(p) => [[x.talBy.propio, signed2(p.propio)], [x.talBy.impacto, signed2(p.impacto)], [x.talBy.media, p.media.toFixed(1)], [x.talY, `${p.pc[by].toFixed(0)}%`]]} />
      <Note>{x.talNote[by]}</Note>
      <div className="mt-5 border-t border-neutral-100 pt-4">
        <List title={`${x.talList} (${ops.length})`} items={ops} ctx={ctx} first={8} empty={x.talNone}
          right={(p) => <><b>{p.pctMin.toFixed(0)}%</b> <span className="hidden text-neutral-500 sm:inline">{x.ofMinutes}</span><span className="block text-[10px] text-neutral-500"><Mostra p={p} x={x} /> <span className="hidden sm:inline">{x.sample[S.mostra(p)]} · </span>{x.topPct(Math.max(1, Math.round(100 - p.pc[by])))}</span></>} />
      </div>
    </Card>
  );
}

/* -------------------------------------------- finalización e creación ----- */
const FIN = {
  gol: { x: "xg", y: "gol", dif: "difG", so: "campo" }, asi: { x: "xa", y: "asi", dif: "difA", so: "campo" },
  kp: { x: "kp", y: "xa", so: "campo" }, tir: { x: "tir", y: "xg", so: "campo" },
  def: { x: "sup", y: "enO", so: "campo" }, roubo: { x: "desb", y: "recu", so: "campo" }, por: { x: "par", y: "gpr", so: "G" },
};
function useEixo(id, p90) { return useMemo(() => (p) => S.valor(p, id, p90), [id, p90]); }
function fmtEixo(id, p90) { return (v) => S.fmt(id, v, p90 && Math.abs(v) < 10); }

function Fin({ ctx, ps, f, setF }) {
  const { x, L, p90 } = ctx;
  const [k, setK] = useState("gol");
  const c = FIN[k];
  const list = useMemo(() => ps.filter((p) => (c.so === "G" ? p.pos === "G" : p.pos !== "G")), [ps, c]);
  const fx = useEixo(c.x, p90), fy = useEixo(c.y, p90);
  const orde = (g) => list.filter((p) => g(p) != null).sort((a, b) => g(b) - g(a));
  const dif = c.dif && ((p) => S.valor(p, c.dif, p90));
  const [a, b] = useMemo(() => (dif ? [orde((p) => -dif(p)).filter((p) => dif(p) < 0), orde(dif).filter((p) => dif(p) > 0)] : [orde(fy), orde(fx)]), [list, k, p90]);
  const pri = useMemo(() => { const m = new Map(); [a, b].forEach((q) => q.slice(0, 7).forEach((p, i) => m.set(p.id, Math.max(m.get(p.id) || 0, 7 - i)))); return (p) => m.get(p.id); }, [a, b]);
  const med = useMemo(() => (c.dif ? null : [S.mediana(list.map(fx)), S.mediana(list.map(fy))]), [list, fx, fy, c]);
  const n = (id) => S.nomeM(id, L, p90), v = (id) => (p) => S.fmt(id, S.valor(p, id, p90), p90);
  const muda = (q) => {      // as vistas de defensa e portería levan ao posto que toca
    setK(q);
    if (q === "por") setF({ ...f, pos: "G" });
    else if ((q === "def" || q === "roubo") && (f.pos === "all" || f.pos === "G")) setF({ ...f, pos: "D" });
    else if (f.pos === "G") setF({ ...f, pos: "all" });
  };
  return (
    <Card title={x.tools.fin} sub={x.finS[k]}>
      <div className="mb-3"><Seg scroll value={k} onChange={muda} options={Object.entries(x.fin)} /></div>
      <PlayerChart ctx={ctx} ps={list} fx={fx} fy={fy} pri={pri} diag={!!c.dif} vline={med?.[0]} hline={med?.[1]} xLabel={n(c.x)} yLabel={n(c.y)}
        fxFmt={fmtEixo(c.x, p90)} fyFmt={fmtEixo(c.y, p90)} diagLabels={c.dif ? [x.more1[k], x.less1[k]] : undefined}
        lines={(p) => [[n(c.x), v(c.x)(p)], [n(c.y), v(c.y)(p)], ...(c.dif ? [[n(c.dif), v(c.dif)(p)]] : [])]} />
      {x.luck[k] && <Note>{x.luck[k]}</Note>}
      <Two>
        {c.dif ? <>
          <List title={x.less1[k]} items={a} ctx={ctx} detail={(p) => `${n(c.y)} ${v(c.y)(p)} · ${n(c.x)} ${v(c.x)(p)}`} right={(p) => <b>{v(c.dif)(p)}</b>} />
          <List title={x.more1[k]} items={b} ctx={ctx} detail={(p) => `${n(c.y)} ${v(c.y)(p)} · ${n(c.x)} ${v(c.x)(p)}`} right={(p) => <b>+{v(c.dif)(p)}</b>} />
        </> : <>
          <List title={x.most(n(c.y))} items={a} ctx={ctx} right={(p) => <b>{v(c.y)(p)}</b>} />
          <List title={x.most(n(c.x))} items={b} ctx={ctx} right={(p) => <b>{v(c.x)(p)}</b>} />
        </>}
      </Two>
    </Card>
  );
}

/* ----------------------------------------------------- mapa de impacto ----- */
const EIXOS = ["ataque", "balon", "defensa", "erros", "equipo", "nota"];
function Impacto({ ctx, ps, pos }) {
  const { x, L, p90 } = ctx;
  const [ex, setEx] = useState("defensa");
  const [ey, setEy] = useState("ataque");
  const eixos = pos === "G" ? ["porteria", ...EIXOS] : EIXOS;
  const nome = (id) => (id === "erros" ? (L === "es" ? "Errores graves" : "Erros graves") : S.METRICAS[id].n[L === "es" ? 1 : 0]);
  useEffect(() => { if (pos === "G") { setEx("balon"); setEy("porteria"); } else { setEx((e) => (e === "porteria" ? "defensa" : e)); setEy((e) => (e === "porteria" ? "ataque" : e)); } }, [pos]);
  const fx = useEixo(ex, p90), fy = useEixo(ey, p90);
  const ref = (id) => (id === "nota" ? 5.5 : 0);     // os bloques xa son fronte á media do posto; 5,5 = habitual medio
  const { comp, espY, espX } = useMemo(() => {
    const sd = (f, r) => Math.sqrt(ps.reduce((a, p) => a + (f(p) - r) ** 2, 0) / (ps.length || 1)) || 1;
    const zx = (p) => (fx(p) - ref(ex)) / sx, zy = (p) => (fy(p) - ref(ey)) / sy, sx = sd(fx, ref(ex)), sy = sd(fy, ref(ey));
    const o = (g, c) => ps.filter(c).sort((a, b) => g(b) - g(a));
    return { comp: o((p) => Math.min(zx(p), zy(p)), (p) => zx(p) > 0 && zy(p) > 0), espY: o((p) => zy(p) - zx(p), (p) => zy(p) > 0 && zx(p) < 0), espX: o((p) => zx(p) - zy(p), (p) => zx(p) > 0 && zy(p) < 0) };
  }, [ps, fx, fy]);
  const pri = useMemo(() => { const m = new Map(); comp.slice(0, 8).forEach((p, i) => m.set(p.id, 20 - i)); [espY, espX].forEach((q) => q.slice(0, 5).forEach((p, i) => m.set(p.id, 10 - i))); return (p) => m.get(p.id); }, [comp, espY, espX]);
  const un = p90 ? "/90" : "", sg = (id) => (p) => { const v = S.valor(p, id, p90); return id === "nota" ? v.toFixed(1) : p90 ? `${v > 0 ? "+" : ""}${num(2)(v)}` : signed(v); };
  const sel = (label, val, on, outro) => (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-neutral-500 sm:flex-none sm:flex-row sm:items-center sm:gap-2">{label}
      <select value={val} onChange={(e) => on(e.target.value)} className={`${SELECT} w-full text-neutral-900`}>{eixos.filter((e) => e !== outro).map((e) => <option key={e} value={e}>{nome(e)}</option>)}</select></label>
  );
  const et = (id) => (id === "nota" ? nome(id) : `${nome(id)} (goles${un})`);
  const det = (p) => `${nome(ey)} ${sg(ey)(p)} · ${nome(ex)} ${sg(ex)(p)}`;
  return (
    <Card title={x.impT} sub={x.impS}>
      <div className="mb-3 flex items-end gap-2">
        {sel(x.axisY, ey, setEy, ex)}{sel(x.axisX, ex, setEx, ey)}
        <button onClick={() => { setEx(ey); setEy(ex); }} aria-label={x.swap} title={x.swap} className="tap rounded-md bg-neutral-100 px-3 py-1.5 text-sm font-bold text-neutral-600">⇄</button>
      </div>
      <PlayerChart ctx={ctx} ps={ps} fx={fx} fy={fy} pri={pri} vline={ref(ex)} hline={ref(ey)} xLabel={et(ex)} yLabel={et(ey)} fxFmt={fmtEixo(ex, p90)} fyFmt={fmtEixo(ey, p90)}
        corners={[x.only(nome(ey).toLowerCase()), x.complete, x.below, x.only(nome(ex).toLowerCase())]}
        lines={(p) => [...new Set([ey, ex, "nota"])].map((id) => [nome(id), sg(id)(p)])} />
      <Two>
        <List title={x.impAll} items={comp} ctx={ctx} detail={det} first={8} />
        <div className="grid content-start gap-5">
          <List title={x.impSpec(nome(ey).toLowerCase())} items={espY} ctx={ctx} detail={det} first={3} />
          <List title={x.impSpec(nome(ex).toLowerCase())} items={espX} ctx={ctx} detail={det} first={3} />
        </div>
      </Two>
    </Card>
  );
}

/* -------------------------------------------------- volume e eficacia ----- */
const VOL = { pase: ["pTo", "pPct"], duelo: ["duT", "duPct"], aereo: ["aeT", "aePct"], regate: ["reT", "rePct"], centro: ["ceT", "cePct"] };
function Volume({ ctx, ps, pos }) {
  const { x, L, p90, players } = ctx;
  const [k, setK] = useState("pase");
  const [ex, ey] = VOL[k];
  const list = useMemo(() => (k === "pase" || pos === "G" ? ps : ps.filter((p) => p.pos !== "G")), [ps, k, pos]);
  const fx = useEixo(ex, p90), fy = useEixo(ey, p90);
  // a referencia é sempre a liga enteira do posto, non o que quede tras filtrar
  const pc = useMemo(() => Object.fromEntries([..."GDMF"].map((q) => {
    const ref = players.filter((p) => p.pos === q && p.min >= 450 && fy(p) != null);
    return [q, { x: S.percentil(ref.map(fx)), y: S.percentil(ref.map(fy)), mx: S.mediana(ref.map(fx)), my: S.mediana(ref.map(fy)) }];
  })), [players, fx, fy]);
  const { ben, ollo } = useMemo(() => {
    const v = list.filter((p) => fy(p) != null).map((p) => ({ p, a: pc[p.pos].x(fx(p)), b: pc[p.pos].y(fy(p)) }));
    return { ben: v.filter((o) => o.a >= 60 && o.b >= 60).sort((a, b) => b.a + b.b - a.a - a.b).map((o) => o.p), ollo: v.filter((o) => o.b >= 75 && o.a <= 25).sort((a, b) => b.b - b.a - a.b + a.a).map((o) => o.p) };
  }, [list, pc, fx, fy]);
  const marks = useMemo(() => {
    if (pos !== "all") return [];
    return [...(k === "pase" ? "GDMF" : "DMF")].filter((q) => pc[q].mx != null).map((q) => ({ x: pc[q].mx, y: pc[q].my, label: x.pos[q] }));
  }, [pos, k, pc, x]);
  const pri = useMemo(() => { const m = new Map(); ben.slice(0, 10).forEach((p, i) => m.set(p.id, 20 - i)); ollo.slice(0, 5).forEach((p, i) => m.set(p.id, 9 - i)); return (p) => m.get(p.id); }, [ben, ollo]);
  const n = (id) => S.nomeM(id, L, p90), v = (id) => (p) => S.fmt(id, S.valor(p, id, p90), p90);
  const det = (p) => `${n(ex)} ${v(ex)(p)}`;
  return (
    <Card title={x.tools.volume} sub={pos === "all" ? x.volS : x.volS1}>
      <div className="mb-3"><Seg scroll value={k} onChange={setK} options={Object.entries(x.vol)} /></div>
      <PlayerChart ctx={ctx} ps={list} fx={fx} fy={fy} pri={pri} marks={marks} vline={pos === "all" ? null : pc[pos].mx} hline={pos === "all" ? null : pc[pos].my}
        xLabel={n(ex)} yLabel={n(ey)} fxFmt={fmtEixo(ex, p90)} fyFmt={fmtEixo(ey, p90)} corners={[x.volFew, x.volBoth, null, x.volMany]} lines={(p) => [[n(ex), v(ex)(p)], [n(ey), v(ey)(p)]]} />
      <Two>
        <List title={x.volGood} items={ben} ctx={ctx} detail={det} right={(p) => <b>{v(ey)(p)}</b>} />
        <List title={x.volTrap} items={ollo} ctx={ctx} detail={det} right={(p) => <b>{v(ey)(p)}</b>} />
      </Two>
    </Card>
  );
}

/* ---------------------------------------------------------- parecidos ----- */
function Parecidos({ ctx, f, alvo, setAlvo }) {
  const { x, L, players, favs } = ctx;
  const [q, setQ] = useState("");
  const [menos, setMenos] = useState(false);
  const [outros, setOutros] = useState(true);
  const [vs, setVs] = useState(null);
  const [n, setN] = useState(8);
  const a = players.find((p) => p.id === alvo) || players.filter((p) => p.udo && p.pos !== "G").sort((p, r) => r.min - p.min)[0] || players[0];
  useEffect(() => { setVs(null); setN(8); }, [a?.id, menos, outros, f]);
  const suxe = q.length >= 2 ? players.filter((p) => norm(p.name).includes(norm(q))).sort((p, r) => r.min - p.min).slice(0, 7) : [];
  const todos = useMemo(() => S.parecidos(players, a), [players, a]);
  const pasa = useMemo(() => new Set(S.filtrar(players, { ...f, pos: "all", seguidos: f.fav ? favs : null }).map((p) => p.id)), [players, f, favs]);
  const res = todos.filter(({ p }) => pasa.has(p.id) && (!menos || p.pctMin < a.pctMin) && (!outros || p.team !== a.team));
  const outro = (res.find((r) => r.p.id === vs) || res[0])?.p;
  const udos = players.filter((p) => p.udo).sort((p, r) => p.name.localeCompare(r.name));
  const pick = (id) => { setAlvo(id); setQ(""); };
  const chk = (v, on, label) => <label className="tap inline-flex items-center gap-2 text-xs text-neutral-700"><input type="checkbox" checked={v} onChange={(e) => on(e.target.checked)} className="h-4 w-4" style={{ accentColor: RED }} />{label}</label>;
  return (
    <Card title={x.simT} sub={x.simS}>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="relative">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={x.simPick} aria-label={x.simPick} className={`${SELECT} w-full py-2`}
            onKeyDown={(e) => { if (e.key === "Enter" && suxe[0]) pick(suxe[0].id); if (e.key === "Escape") setQ(""); }} />
          {suxe.length > 0 && (
            <ul className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-md border border-neutral-200 bg-white shadow-lg">
              {suxe.map((p) => <li key={p.id}><button onClick={() => pick(p.id)} className="flex w-full items-center gap-2 px-2.5 py-2 text-left text-sm hover:bg-neutral-50">
                <Crest team={equipo(p.team)} size={18} /><span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span><span className="text-[10px] font-bold text-neutral-400">{x.pos[p.pos]}</span></button></li>)}
            </ul>
          )}
        </div>
        <select aria-label={x.simUdo} value={a.udo ? a.id : ""} onChange={(e) => pick(e.target.value)} className={`${SELECT} py-2`}>
          <option value="" disabled>{x.simUdo}</option>
          {udos.map((p) => <option key={p.id} value={p.id}>{p.name} · {x.pos[p.pos]}</option>)}
        </select>
      </div>
      <ul className="mt-3 rounded-lg border px-3" style={{ borderColor: a.udo ? RED : "#d4d4d4" }}><Row ctx={ctx} p={a} right={<><b>{a.pctMin.toFixed(0)}%</b><span className="block text-[10px] text-neutral-500">{x.ofMinutes}</span></>} /></ul>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">{chk(menos, setMenos, x.simLess)}{chk(outros, setOutros, x.simOther)}</div>
      {!res.length ? <p className="py-8 text-center text-sm text-neutral-500">{x.simNone}</p> : (
        <div className="mt-4 grid gap-x-8 gap-y-6 md:grid-cols-2">
          <div className="min-w-0">
            <ul>
              {res.slice(0, n).map(({ p, sim }) => (
                <li key={p.id} className="border-b border-neutral-100 last:border-0">
                  <div className="flex items-center gap-2">
                  <button onClick={() => ctx.open(p)} className="flex min-w-0 flex-1 items-center gap-2.5 py-2 text-left hover:bg-neutral-50">
                    <Crest team={equipo(p.team)} size={22} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold leading-tight" style={p.udo ? { color: RED } : undefined}>{p.name}</span>
                      <span className="mt-1 flex items-center gap-2"><span className="h-1.5 w-12 shrink-0 overflow-hidden sm:w-20 rounded bg-neutral-200"><span className="block h-full rounded bg-neutral-700" style={{ width: `${sim}%` }} /></span>
                        <span className="whitespace-nowrap text-[11px] tabular-nums text-neutral-500"><b className="text-neutral-900">{sim.toFixed(0)}%</b> · {p.pctMin.toFixed(0)}% {x.min}</span></span>
                    </span>
                    <Badge p={p} />
                  </button>
                  <button onClick={() => setVs(p.id)} aria-pressed={outro?.id === p.id} className={`tap shrink-0 rounded-md px-2 py-1.5 text-[11px] font-semibold ${outro?.id === p.id ? "bg-neutral-800 text-white" : "bg-neutral-100 text-neutral-600"}`}>{x.compare}</button>
                  </div>
                  {outro?.id === p.id && <div className="pb-3 pt-1 md:hidden"><Versus ctx={ctx} a={a} b={p} /></div>}
                </li>
              ))}
            </ul>
            {res.length > n && <button onClick={() => setN(n + 10)} className="mt-1 w-full rounded-md py-1.5 text-xs font-semibold text-neutral-500 hover:bg-neutral-50">{x.more} ({res.length - n})</button>}
          </div>
          {outro && <div className="hidden md:block"><Versus ctx={ctx} a={a} b={outro} /></div>}
        </div>
      )}
      <Note>{x.simPct}. {x.simNote}</Note>
    </Card>
  );
}
/* Dous puntos por aspecto: vermello/escuro o elixido, gris o candidato. */
function Versus({ ctx, a, b }) {
  const { x, L } = ctx;
  const ca = a.udo ? RED : "#171717", cb = b.udo && !a.udo ? RED : "#8a8a8a";
  return (
    <div>
      <h4 className="text-xs font-bold text-neutral-700">{x.simVs}</h4>
      <div className="mb-2 mt-1 flex flex-wrap gap-x-4 text-xs">
        {[[a, ca], [b, cb]].map(([p, c]) => <span key={p.id} className="inline-flex items-center gap-1.5 font-semibold"><i className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c }} />{p.name}</span>)}
      </div>
      {S.VERSUS.filter((k) => k in a.fortes).map((k) => {
        const va = a.fortes[k], vb = b.fortes[k];
        return (
          <div key={k} className="grid grid-cols-[9rem_1fr_3.6rem] items-center gap-2 py-1 text-xs">
            <span className="text-neutral-600">{S.FORTES[k].n[L === "es" ? 1 : 0]}</span>
            <span className="relative mx-1.5 h-3">
              <span className="absolute inset-x-0 top-1/2 h-px bg-neutral-200" />
              <span className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-neutral-300" style={{ left: `${Math.min(va, vb)}%`, width: `${Math.abs(va - vb)}%` }} />
              {[[vb, cb], [va, ca]].map(([v, c], i) => <span key={i} className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white" style={{ left: `${v}%`, backgroundColor: c }} />)}
            </span>
            <span className="text-right tabular-nums text-neutral-500"><b className="text-neutral-900">{va.toFixed(0)}</b> · {vb.toFixed(0)}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ----------------------------------------------------------- buscador ----- */
const COLUNAS = {
  xeral: ["nota", "achega", "pctMin", "gaEsp", "pPct", "duPct", "graves"],
  ataque: ["nota", "gol", "xg", "difG", "tir", "reO", "rePct"],
  crea: ["nota", "asi", "xa", "kp", "ceT", "cePct"],
  balon: ["nota", "pTo", "pPct", "lbPct", "con", "perd", "faR"],
  def: ["nota", "enO", "recu", "desb", "duPct", "aePct", "sup", "graves"],
  por: ["nota", "par", "gpr", "pPct", "lbPct", "graves"],
};
function useOrde(ini) {
  const [s, set] = useState({ id: ini, dir: -1 });
  return [s, (id) => set((o) => (o.id === id ? { id, dir: -o.dir } : { id, dir: -1 }))];
}
const Th = ({ id, label, title, s, on, cls = "" }) => (
  <th title={title} className={`p-0 ${cls}`} aria-sort={s.id === id ? (s.dir < 0 ? "descending" : "ascending") : "none"}>
    <button onClick={() => on(id)} className={`w-full whitespace-nowrap px-2 py-2 text-right text-[11px] ${s.id === id ? "font-bold text-neutral-900" : "font-medium text-neutral-500"}`}>{label}{s.id === id ? (s.dir < 0 ? " ↓" : " ↑") : ""}</button>
  </th>
);
function Buscador({ ctx, ps, f }) {
  const { x, L, p90, open, favs, toggleFav } = ctx;
  const [g, setG] = useState("xeral");
  const [s, on] = useOrde("nota");
  const [n, setN] = useState(25);
  useEffect(() => setN(25), [ps, g]);
  const cols = [...new Set([...COLUNAS[g], ...f.extra.map((e) => e.id)])];
  const id = cols.includes(s.id) ? s.id : "nota";
  const list = useMemo(() => {
    const v = (p) => S.valor(p, id, p90);
    return [...ps].sort((a, b) => { const va = v(a), vb = v(b); return (va == null) - (vb == null) || (va - vb) * s.dir || b.min - a.min; });
  }, [ps, id, s.dir, p90]);
  if (!ps.length) return <Card title={x.tools.busca}><p className="py-10 text-center text-sm text-neutral-500">{x.none}</p></Card>;
  return (
    <Card title={x.tools.busca} sub={x.busS}>
      <div className="mb-3"><Seg scroll value={g} onChange={setG} options={Object.entries(x.cols)} /></div>
      <div className="scroll-x -mx-4 px-4">
        <table className="w-full border-separate border-spacing-0 text-xs">
          <thead><tr>
            <th className="sticky left-0 z-10 border-b border-neutral-200 bg-white py-2 pr-2 text-left text-[11px] font-medium text-neutral-500">{x.player}</th>
            {cols.map((c) => <Th key={c} id={c} label={S.curtoM(c, L, p90)} title={S.nomeM(c, L, p90)} s={{ ...s, id }} on={on} cls="border-b border-neutral-200" />)}
          </tr></thead>
          <tbody>
            {list.slice(0, n).map((p) => (
              <tr key={p.id} onClick={() => open(p)} className="group cursor-pointer">
                <td className="sticky left-0 z-10 max-w-[9.75rem] border-b border-neutral-100 bg-white py-1.5 pr-2 group-hover:bg-neutral-50 sm:max-w-[17rem]">
                  <span className="flex items-center gap-1.5">
                    <button onClick={(e) => { e.stopPropagation(); toggleFav(p.id); }} aria-pressed={favs.includes(p.id)} aria-label={`${favs.includes(p.id) ? x.unfollow : x.follow}: ${p.name}`}
                      className="hidden shrink-0 px-1 text-base leading-none sm:block" style={{ color: favs.includes(p.id) ? "#c99700" : "#d4d4d4" }}>★</button>
                    <Crest team={equipo(p.team)} size={20} />
                    <button className="min-w-0 text-left">
                      <span className="block truncate font-semibold leading-tight" style={p.udo ? { color: RED } : undefined}>{p.name} <span className="text-[10px] font-bold text-neutral-500">{tipoTxt(p, x, L)}</span></span>
                      <span className="block truncate text-[10px] text-neutral-500">{forteTxt(p, x, L, 1)}</span>
                    </button>
                  </span>
                </td>
                {cols.map((c) => (
                  <td key={c} className={`border-b border-neutral-100 px-2 text-right tabular-nums group-hover:bg-neutral-50 ${c === id ? "font-bold text-neutral-900" : "text-neutral-600"}`}>
                    {c === "nota" ? <Badge p={p} /> : S.fmt(c, S.valor(p, c, p90), p90)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.length > n && <button onClick={() => setN(n + 50)} className="mt-2 w-full rounded-md py-2 text-xs font-semibold text-neutral-500 hover:bg-neutral-50">{x.more} ({list.length - n})</button>}
    </Card>
  );
}

/* ================================================================ equipos = */
function TeamChart({ ctx, ts, fx, fy, fxFmt, fyFmt, lines, ...rest }) {
  const { x, onTeamClick } = ctx;
  const points = useMemo(() => ts.map((e) => ({ id: e.slug, p: e, name: T[e.slug]?.n || e.name, x: fx(e), y: fy(e), udo: e.udo, color: GRIS })), [ts, fx, fy]);
  return <Scatter crest points={points} fx={fxFmt} fy={fyFmt} onOpen={(e) => onTeamClick(e.slug)} openLabel={x.openTeam} {...rest}
    tip={(e) => <><div className="mb-1.5 flex items-center gap-2 font-bold"><Crest team={equipo(e.slug)} size={20} />{T[e.slug]?.n || e.name}</div>
      {lines(e).map(([k, v]) => <div key={k} className="flex justify-between gap-2 py-0.5"><span className="text-neutral-500">{k}</span><b className="tabular-nums">{v}</b></div>)}</>} />;
}
const TeamName = ({ e }) => (
  <span className="flex min-w-0 items-center gap-2"><Crest team={equipo(e.slug)} size={20} />
    <span className="truncate font-semibold" style={e.udo ? { color: RED } : undefined}>{T[e.slug]?.n || e.name}</span></span>
);
const signed2 = (v) => `${v > 0 ? "+" : ""}${num(2)(v)}`;
const NM = { d1: num(1), d2: num(2), pct: (v) => `${v.toFixed(0)}%` };

function EqGoles({ ctx, ts }) {
  const { x, onTeamClick } = ctx;
  const [lado, setLado] = useState("a");
  const [pp, setPp] = useState(false);
  const d = lado === "d", [kx, ky, kd] = d ? ["xga", "ga", "difD"] : ["xgf", "gf", "difA"];
  const v = (k) => (e) => (pp ? e[k] / e.pj : e[k]);
  const fx = useMemo(() => v(kx), [kx, pp]), fy = useMemo(() => v(ky), [ky, pp]);
  const F = pp ? NM.d2 : NM.d1, sg = (n) => (pp ? `${n > 0 ? "+" : ""}${NM.d2(n)}` : signed(n));
  const orde = [...ts].sort((a, b) => v(kd)(b) - v(kd)(a)), max = Math.max(...ts.map((e) => Math.abs(v(kd)(e))), 0.01);
  return (
    <Card title={x.tt.goles} sub={d ? x.gCs : x.gAs}>
      <div className="mb-3 flex flex-wrap gap-2">
        <Seg value={lado} onChange={setLado} options={[["a", x.att], ["d", x.deff]]} />
        <Seg value={pp ? "pp" : "t"} onChange={(k) => setPp(k === "pp")} options={[["t", x.tot], ["pp", x.perG]]} />
      </div>
      <TeamChart ctx={ctx} ts={ts} fx={fx} fy={fy} diag xLabel={d ? x.xC : x.xA} yLabel={d ? x.gC : x.gA} fxFmt={pp ? NM.d1 : num(0)} fyFmt={pp ? NM.d1 : num(0)} diagLabels={d ? x.dC : x.dA}
        lines={(e) => [[d ? x.gC : x.gA, pp ? F(fy(e)) : fy(e)], [d ? x.xC : x.xA, F(fx(e))], [x.tm[kd], sg(v(kd)(e))], ...(d ? [[x.keeper, sg(v("evitados")(e))], [x.rest, sg(v("resto")(e))]] : [])]} />
      <div className="mt-5 border-t border-neutral-100 pt-4">
        <div className="mb-1 flex items-baseline justify-between text-xs"><h4 className="font-bold text-neutral-700">{d ? x.difC : x.difA}</h4>
          {d && <span className="grid grid-cols-2 gap-2 text-right text-[10px] text-neutral-500"><span className="w-12">{x.keeper}</span><span className="w-12">{x.rest}</span></span>}</div>
        {orde.map((e) => { const n = v(kd)(e); return (
          <div key={e.slug} role="link" tabIndex={0} onKeyDown={(ev) => ev.key === "Enter" && onTeamClick(e.slug)} onClick={() => onTeamClick(e.slug)} className={`grid cursor-pointer items-center gap-2 py-1.5 text-xs hover:bg-neutral-50 sm:py-1 ${d ? "grid-cols-[1fr_2.6rem_3rem_3rem] sm:grid-cols-[11rem_1fr_3rem_3rem_3rem]" : "grid-cols-[8.5rem_1fr_2.6rem] sm:grid-cols-[11rem_1fr_3rem]"}`}>
            <TeamName e={e} />
            <span className={`relative h-2.5 rounded bg-neutral-100 ${d ? "hidden sm:block" : ""}`}><span className="absolute inset-y-0 left-1/2 w-px bg-neutral-300" />
              <span className="absolute inset-y-0 rounded" style={{ width: `${(Math.abs(n) / max) * 50}%`, [n < 0 ? "right" : "left"]: "50%", backgroundColor: n < 0 ? "#c0392b" : "#1a8a4a" }} /></span>
            <b className="text-right tabular-nums">{sg(n)}</b>
            {d && <><span className="text-right tabular-nums text-neutral-500">{sg(v("evitados")(e))}</span><span className="text-right tabular-nums text-neutral-500">{sg(v("resto")(e))}</span></>}
          </div>); })}
        {d && <Note>{x.keeperNote}</Note>}
      </div>
    </Card>
  );
}

const fDomX = (e) => e.xgf / e.pj, fDomY = (e) => e.xga / e.pj, fAso = (e) => e.asociativo, fInt = (e) => e.intenso;
const POR_PARTIDO = new Set(["pases", "duelos"]);
/* onde queda un equipo entre os 20 en cada medida (1 = máis; no PPDA e no xG en contra, 1 = menos) */
function Rangos({ ctx, ts, ks }) {
  const { x } = ctx;
  const [slug, setSlug] = useState("ourense");
  const e = ts.find((q) => q.slug === slug) || ts[0], cor = e.udo ? RED : "#171717";
  return (
    <div className="mt-5 border-t border-neutral-100 pt-4">
      <div className="mb-2 flex items-center gap-2"><Crest team={equipo(e.slug)} size={24} />
        <select aria-label={x.teams} value={e.slug} onChange={(ev) => setSlug(ev.target.value)} className={`${SELECT} font-bold`}>{EQUIPOS.filter((k) => ts.some((q) => q.slug === k)).map((k) => <option key={k} value={k}>{T[k].n}</option>)}</select>
        <span className="text-xs text-neutral-500">{x.inGroup}</span></div>
      {ks.map((k) => {
        const f = (q) => (["xgf", "xga"].includes(k) || POR_PARTIDO.has(k) ? q[k] / q.pj : q[k]), menos = k === "ppda" || k === "xga";
        if (f(e) == null) return null;
        const vs = ts.map(f), lo = Math.min(...vs), hi = Math.max(...vs), at = (v) => { const q = ((v - lo) / (hi - lo || 1)) * 100; return menos ? 100 - q : q; };
        const r = 1 + vs.filter((v) => (menos ? v < f(e) : v > f(e))).length, F = ["xgf", "xga"].includes(k) ? NM.d2 : k === "ppda" ? NM.d1 : /Pct|curto|posesion/.test(k) ? NM.pct : num(0);
        return (
          <div key={k} className="grid grid-cols-[8.5rem_1fr_2.2rem_1.8rem] items-center gap-2 py-1.5 text-xs sm:grid-cols-[14rem_1fr_3rem_2.5rem]">
            <span className="leading-tight text-neutral-600">{x.tmL[k]}</span>
            <span className="relative mx-1.5 h-3"><span className="absolute inset-x-0 top-1/2 h-px bg-neutral-200" />
              {ts.map((q) => <span key={q.slug} className="absolute top-1/2 h-2 w-px -translate-x-1/2 -translate-y-1/2 bg-neutral-400" style={{ left: `${at(f(q))}%` }} />)}
              <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white" style={{ left: `${at(f(e))}%`, backgroundColor: cor }} /></span>
            <b className="text-right tabular-nums">{F(f(e))}</b><span className="text-right tabular-nums text-neutral-500">{r}º</span>
          </div>);
      })}
    </div>
  );
}
function EqPlano({ ctx, ts, vista }) {
  const { x } = ctx, dom = vista === "dominio";
  const m = (f) => ts.reduce((a, e) => a + f(e), 0) / ts.length;
  return (
    <Card title={x.tt[vista]} sub={dom ? x.domS : x.estS}>
      {dom ? <TeamChart ctx={ctx} ts={ts} fx={fDomX} fy={fDomY} invertY vline={m(fDomX)} hline={m(fDomY)} xLabel={x.tmL.xgf} yLabel={x.tmL.xga} fxFmt={NM.d1} fyFmt={NM.d1} corners={x.domC}
        lines={(e) => [[x.xA, NM.d2(fDomX(e))], [x.xC, NM.d2(fDomY(e))]]} />
        : <TeamChart ctx={ctx} ts={ts} fx={fAso} fy={fInt} vline={0} hline={0} xLabel={x.aso} yLabel={x.int} fxFmt={NM.d1} fyFmt={NM.d1} corners={x.estC}
          lines={(e) => [[x.tm.pases, num(0)(e.pases / e.pj)], [x.tm.curto, NM.pct(e.curto)], [x.tm.duelos, num(0)(e.duelos / e.pj)], [x.tm.roubos100, num(0)(e.roubos100)], [x.tm.ppda, NM.d1(e.ppda)]]} />}
      <Rangos ctx={ctx} ts={ts} ks={dom ? ["xgf", "xga", "posesion", "duPct"] : ["pases", "curto", "pPct", "posesion", "duelos", "roubos100", "ppda", "duPct"]} />
    </Card>
  );
}
const TCOL = ["nota", "gf", "xgf", "difA", "ga", "xga", "difD", "evitados", "pases", "pPct", "curto", "posesion", "duelos", "duPct", "roubos100", "ppda"];
function EqTaboa({ ctx, ts }) {
  const { x, onTeamClick, players } = ctx;
  const [s, on] = useOrde("nota");
  const nota = useMemo(() => Object.fromEntries(ts.map((e) => { const ps = players.filter((p) => p.team === e.slug), m = ps.reduce((a, p) => a + p.min, 0); return [e.slug, ps.reduce((a, p) => a + p.nota * p.min, 0) / (m || 1)]; })), [ts, players]);
  const v = (e, k) => (k === "nota" ? nota[e.slug] : POR_PARTIDO.has(k) ? e[k] / e.pj : e[k]);
  const F = (k, n) => (n == null ? "–" : ["difA", "difD", "evitados"].includes(k) ? signed(n) : ["xgf", "xga", "ppda", "nota"].includes(k) ? NM.d1(n) : /Pct|curto|posesion/.test(k) ? NM.pct(n) : num(0)(n));
  const list = [...ts].sort((a, b) => ((v(a, s.id) ?? -1e9) - (v(b, s.id) ?? -1e9)) * s.dir);
  return (
    <Card title={x.tt.taboa} sub={x.taS}>
      <div className="scroll-x -mx-4 px-4">
        <table className="w-full border-separate border-spacing-0 text-xs">
          <thead><tr><th className="sticky left-0 z-10 border-b border-neutral-200 bg-white py-2 pr-2 text-left text-[11px] font-medium text-neutral-500">{x.teams}</th>
            {TCOL.map((k) => <Th key={k} id={k} label={x.tm[k]} s={s} on={on} cls="border-b border-neutral-200" />)}</tr></thead>
          <tbody>{list.map((e) => (
            <tr key={e.slug} role="link" tabIndex={0} onKeyDown={(ev) => ev.key === "Enter" && onTeamClick(e.slug)} onClick={() => onTeamClick(e.slug)} className="group cursor-pointer">
              <td className="sticky left-0 z-10 max-w-[10.5rem] border-b border-neutral-100 bg-white py-2 pr-2 group-hover:bg-neutral-50"><TeamName e={e} /></td>
              {TCOL.map((k) => <td key={k} className={`border-b border-neutral-100 px-2 text-right tabular-nums group-hover:bg-neutral-50 ${k === s.id ? "font-bold text-neutral-900" : "text-neutral-600"}`}>
                {k === "nota" ? <Badge p={{ nota: nota[e.slug] }} /> : F(k, v(e, k))}</td>)}
            </tr>))}</tbody>
        </table>
      </div>
    </Card>
  );
}

/* ================================================================ sección = */
const lerFavs = () => { try { return JSON.parse(localStorage.getItem("udo_seguidos")) || []; } catch { return []; } };

export default function Scouting({ t, lang, onTeamClick, PlayerDetail }) {
  const x = TX[lang];
  const [d, setD] = useState(null);
  const [err, setErr] = useState(false);
  const [tab, setTab] = useState("players");
  const [tool, setTool] = useState("talento");
  const [ttool, setTtool] = useState("goles");
  const [f, setF] = useState(FILTRO0);
  const [p90, setP90] = useState(true);
  const [hl, setHl] = useState(true);
  const [sel, setSel] = useState(null);
  const [alvo, setAlvo] = useState(null);
  const [favs, setFavs] = useState(lerFavs);
  useEffect(() => {
    let alive = true;
    api.scouting().then((r) => alive && setD(S.preparar(r))).catch(() => alive && setErr(true));
    return () => { alive = false; };
  }, []);
  const toggleFav = (id) => setFavs((o) => {
    const n = o.includes(id) ? o.filter((q) => q !== id) : [...o, id];
    try { localStorage.setItem("udo_seguidos", JSON.stringify(n)); } catch { /* sen almacenamento: dura a sesión */ }
    return n;
  });
  const ps = useMemo(() => (d ? S.filtrar(d.players, { ...f, seguidos: f.fav ? favs : null }) : []), [d, f, favs]);
  const head = <SectionHead title="Scouting" sub={x.sub(d?.jornada)} />;
  if (err) return <div>{head}<p className="rounded-lg border border-neutral-200 bg-white py-12 text-center text-sm text-neutral-500">{t.loadErr}</p></div>;
  if (!d) return <div>{head}<Loading text={t.loading} /></div>;
  if (!d.players.length) return <div>{head}<p className="rounded-lg border border-neutral-200 bg-white py-12 text-center text-sm text-neutral-500">{x.noData}</p></div>;

  const ctx = { x, L: lang, players: d.players, p90, setP90, hl, setHl, open: setSel, onTeamClick, favs, toggleFav };
  const irParecidos = (p) => { setAlvo(p.id); setTool("parecidos"); setTab("players"); setSel(null); window.scrollTo(0, 0); };
  return (
    <div>
      {head}
      <Tabs value={tab} onChange={setTab} options={[["players", x.players], ["teams", x.teams]]} />
      {tab === "players" ? (
        <>
          <Filters ctx={ctx} f={f} setF={setF} count={ps.length} />
          <div className="mb-3"><Seg scroll value={tool} onChange={setTool} options={Object.entries(x.tools)} /></div>
          {tool === "talento" && <Talento ctx={ctx} ps={ps} pos={f.pos} />}
          {tool === "fin" && <Fin ctx={ctx} ps={ps} f={f} setF={setF} />}
          {tool === "impacto" && <Impacto ctx={ctx} ps={ps} pos={f.pos} />}
          {tool === "volume" && <Volume ctx={ctx} ps={ps} pos={f.pos} />}
          {tool === "parecidos" && <Parecidos ctx={ctx} f={f} alvo={alvo} setAlvo={setAlvo} />}
          {tool === "busca" && <Buscador ctx={ctx} ps={ps} f={f} />}
        </>
      ) : (
        <>
          <div className="mb-3"><Seg scroll value={ttool} onChange={setTtool} options={Object.entries(x.tt)} /></div>
          {ttool === "goles" && <EqGoles ctx={ctx} ts={d.teams} />}
          {(ttool === "dominio" || ttool === "estilo") && <EqPlano key={ttool} ctx={ctx} ts={d.teams} vista={ttool} />}
          {ttool === "taboa" && <EqTaboa ctx={ctx} ts={d.teams} />}
        </>
      )}
      {sel && (
        <PlayerDetail t={t} team={sel.team} name={sel.key} title={sel.name} onClose={() => setSel(null)} actions={
          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
            <button onClick={() => { setSel(null); onTeamClick(sel.team); }} className="tap inline-flex items-center gap-1.5 rounded-md bg-neutral-100 px-2.5 py-1.5 font-semibold text-neutral-700"><Crest team={equipo(sel.team)} size={16} />{T[sel.team]?.n}</button>
            {sel.min >= S.MIN_PARECIDOS && <button onClick={() => irParecidos(sel)} className="tap rounded-md bg-neutral-100 px-2.5 py-1.5 font-semibold text-neutral-700">{x.similar}</button>}
            <button onClick={() => toggleFav(sel.id)} aria-pressed={favs.includes(sel.id)} className="tap rounded-md bg-neutral-100 px-2.5 py-1.5 font-semibold text-neutral-700"><span style={{ color: favs.includes(sel.id) ? "#c99700" : "#a3a3a3" }}>★</span> {favs.includes(sel.id) ? x.unfollow : x.follow}</button>
          </div>} />
      )}
    </div>
  );
}
