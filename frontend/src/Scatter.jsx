import { useEffect, useMemo, useRef, useState } from "react";
import { RED } from "./ui";

/* Gráfica de puntos en SVG, sen librarías. Rato: pasar por riba amosa os datos e o clic abre a
   ficha. Dedo: o primeiro toque amosa os datos e o botón abre a ficha (evita abrir a que non é). */

function marcas(min, max, n) {
  const bruto = (max - min || 1) / n, e = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].find((k) => k * e >= bruto - 1e-12) * e, out = [];
  for (let v = Math.ceil(min / paso - 1e-9) * paso; v <= max + paso * 1e-6; v += paso) out.push(+v.toFixed(6));
  return out;
}

function rango(vs, fixo, marxe = 0.06) {
  if (fixo) return fixo;
  let a = Math.min(...vs), b = Math.max(...vs);
  if (!Number.isFinite(a)) return [0, 1];
  const m = (b - a || Math.abs(b) || 1) * marxe;
  return [a >= 0 && a - m < 0 ? 0 : a - m, b + m];
}

/* "Alberto Ulloa" → "A. Ulloa" cando non cabe */
const curto = (n) => { const p = n.split(" "); return p.length > 1 && n.length > 11 ? `${p[0][0]}. ${p.slice(1).join(" ")}` : n; };

export default function Scatter({
  points, xLabel, yLabel, fx, fy, xDom, yDom, diag, diagLabels, vline, hline, zone, marks = [], corners,
  invertY, tip, onOpen, openLabel, aria, crest = false, height,
}) {
  const caixa = useRef(null);
  const rato = useRef(true);
  const [w, setW] = useState(0);
  const [act, setAct] = useState(null);      // {i, fixo}
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => e.contentRect.width > 0 && setW(Math.round(e.contentRect.width)));
    ro.observe(caixa.current);
    return () => ro.disconnect();
  }, []);
  useEffect(() => setAct(null), [points]);

  const mobil = w < 520;
  const h = height || Math.round(Math.max(330, Math.min(500, w * (mobil ? 1 : 0.6))));
  const M = { t: 14, r: 12, b: 40, l: 44 };
  const g = useMemo(() => {
    if (!w) return null;
    let [x0, x1] = rango([...points.map((p) => p.x), ...marks.map((m) => m.x)], xDom, crest ? 0.1 : undefined);
    let [y0, y1] = rango([...points.map((p) => p.y), ...marks.map((m) => m.y)], yDom, crest ? 0.1 : undefined);
    if (diag) { x0 = y0 = Math.min(x0, y0); if (crest) x1 = y1 = Math.max(x1, y1); }
    const X = (v) => M.l + ((v - x0) / (x1 - x0)) * (w - M.l - M.r);
    const Y = (v) => { const k = (v - y0) / (y1 - y0); return M.t + (invertY ? k : 1 - k) * (h - M.t - M.b); };
    const R = crest ? (mobil ? 11 : 14) : mobil ? 4 : 4.5;
    const ps = points.map((p) => ({ ...p, cx: X(p.x), cy: Y(p.y) }));
    // etiquetas: por prioridade, só onde non pisan outra etiqueta nin un punto destacado
    const postas = ps.filter((p) => p.udo && !crest).map((p) => [p.cx - R, p.cy - R, p.cx + R, p.cy + R]);
    marks.forEach((m) => postas.push([X(m.x) - 9, Y(m.y) - 9, X(m.x) + 16 + m.label.length * 7, Y(m.y) + 9]));
    if (zone) { const zx = X(zone.x[0]), zy = Math.min(Y(zone.y[0]), Y(zone.y[1])); postas.push([zx, zy, zx + 12 + zone.label.length * 6.5, zy + 19]); }
    const libre = (b) => b[0] > M.l && b[2] < w - 2 && b[1] > 2 && b[3] < h - M.b &&
      postas.every((c) => b[2] < c[0] || b[0] > c[2] || b[3] < c[1] || b[1] > c[3]);
    const etiq = [];
    const cand = crest ? [] : ps.filter((p) => p.pri != null).sort((a, b) => b.pri - a.pri);
    for (const p of cand) {
      if (etiq.length >= (mobil ? 12 : 24)) break;
      const txt = mobil ? curto(p.name) : p.name, tw = txt.length * 5.7 + 2;
      const op = [[p.cx + R + 3, p.cy - 6, "start"], [p.cx - R - 3 - tw, p.cy - 6, "end"],
        [p.cx - tw / 2, p.cy - R - 14, "middle"], [p.cx - tw / 2, p.cy + R + 3, "middle"]];
      for (const [bx, by, anchor] of op) {
        const b = [bx, by, bx + tw, by + 12];
        if (libre(b)) {
          postas.push(b);
          etiq.push({ id: p.id, txt, udo: p.udo, y: by + 10, x: anchor === "start" ? bx : anchor === "end" ? bx + tw : bx + tw / 2, anchor });
          break;
        }
      }
    }
    return { x0, x1, y0, y1, X, Y, R, ps, etiq, tx: marcas(x0, x1, mobil ? 4 : 7), ty: marcas(y0, y1, 5) };
  }, [points, w, h, xDom, yDom, diag, invertY, crest, marks, zone]);

  const preto = (ev) => {
    const r = caixa.current.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top;
    let i = -1, d = (rato.current ? 22 : 30) ** 2;
    g.ps.forEach((p, k) => { const q = (p.cx - mx) ** 2 + (p.cy - my) ** 2 - (p.udo ? 20 : 0); if (q < d) { d = q; i = k; } });
    return i;
  };
  const clic = (ev) => {
    const i = preto(ev);
    if (i < 0) return setAct(null);
    if (rato.current) return onOpen(g.ps[i].p);
    setAct({ i, fixo: true });
  };

  const fondo = useMemo(() => g && (
    <>
      {zone && (() => {
        const a = g.X(zone.x[0]), b = g.X(zone.x[1]), c = Math.min(g.Y(zone.y[0]), g.Y(zone.y[1])), d = Math.max(g.Y(zone.y[0]), g.Y(zone.y[1]));
        return <g><rect x={a} y={c} width={b - a} height={d - c} fill="#1a8a4a" opacity=".08" />
          <path d={`M${a} ${d}H${b}V${c}`} fill="none" stroke="#1a8a4a" strokeDasharray="4 3" opacity=".7" />
          <text x={a + 6} y={c + 15} fontSize="11" fontWeight="700" fill="#14703b">{zone.label}</text></g>;
      })()}
      {g.tx.map((v) => <g key={`x${v}`}><line x1={g.X(v)} x2={g.X(v)} y1={M.t} y2={h - M.b} stroke="#f1f1f1" /><text x={g.X(v)} y={h - M.b + 15} textAnchor="middle" fontSize="10" fill="#737373">{fx(v)}</text></g>)}
      {g.ty.map((v) => <g key={`y${v}`}><line x1={M.l} x2={w - M.r} y1={g.Y(v)} y2={g.Y(v)} stroke="#f1f1f1" /><text x={M.l - 6} y={g.Y(v) + 3.5} textAnchor="end" fontSize="10" fill="#737373">{fy(v)}</text></g>)}
      <path d={`M${M.l} ${M.t}V${h - M.b}H${w - M.r}`} fill="none" stroke="#d4d4d4" />
      {diag && (() => { const a = Math.max(g.x0, g.y0), b = Math.min(g.x1, g.y1); return <line x1={g.X(a)} y1={g.Y(a)} x2={g.X(b)} y2={g.Y(b)} stroke="#737373" strokeDasharray="5 4" />; })()}
      {vline != null && <line x1={g.X(vline)} x2={g.X(vline)} y1={M.t} y2={h - M.b} stroke="#737373" strokeDasharray="5 4" />}
      {hline != null && <line x1={M.l} x2={w - M.r} y1={g.Y(hline)} y2={g.Y(hline)} stroke="#737373" strokeDasharray="5 4" />}
      {(corners || []).map((c, i) => c && (
        <text key={i} x={i % 2 ? w - M.r - 4 : M.l + 6} y={i < 2 ? M.t + 12 : h - M.b - 8} textAnchor={i % 2 ? "end" : "start"} fontSize={mobil ? 9 : 11} fontWeight="700" fill="#8a8a8a">{c}</text>))}
      {diagLabels && <>
        <text x={M.l + 6} y={M.t + 12} fontSize="11" fontWeight="700" fill="#8a8a8a">{diagLabels[0]}</text>
        <text x={w - M.r - 4} y={h - M.b - 8} textAnchor="end" fontSize="11" fontWeight="700" fill="#8a8a8a">{diagLabels[1]}</text></>}
      <text x={(M.l + w - M.r) / 2} y={h - 5} textAnchor="middle" fontSize="11" fontWeight="600" fill="#404040">{xLabel}</text>
      <text transform={`translate(11 ${(M.t + h - M.b) / 2}) rotate(-90)`} textAnchor="middle" fontSize="11" fontWeight="600" fill="#404040">{yLabel}</text>
      {crest ? g.ps.map((p) => (
        <g key={p.id}>
          {p.udo && <circle cx={p.cx} cy={p.cy} r={g.R + 4} fill="#fff" stroke={RED} strokeWidth="2.5" />}
          <image href={`/escudos/${p.id}.png`} x={p.cx - g.R} y={p.cy - g.R} width={g.R * 2} height={g.R * 2} />
        </g>
      )) : [...g.ps].sort((a, b) => (a.udo - b.udo) || ((a.pri ?? -1) - (b.pri ?? -1))).map((p) => (
        <circle key={p.id} cx={p.cx} cy={p.cy} r={p.udo ? g.R + 1.5 : g.R} fill={p.color} stroke="#fff" strokeWidth="1" />
      ))}
      {g.etiq.map((e) => <text key={e.id} x={e.x} y={e.y} textAnchor={e.anchor} fontSize="10.5" fontWeight={e.udo ? 700 : 500}
        fill={e.udo ? RED : "#404040"} stroke="#fff" strokeWidth="2.5" paintOrder="stroke">{e.txt}</text>)}
      {marks.map((m) => (
        <g key={m.label}>
          <path d={`M${g.X(m.x)} ${g.Y(m.y) - 8}l8 8l-8 8l-8 -8z`} fill="#171717" stroke="#fff" strokeWidth="1.5" />
          <text x={g.X(m.x) + 12} y={g.Y(m.y) + 4} fontSize="11" fontWeight="800" fill="#171717" stroke="#fff" strokeWidth="3" paintOrder="stroke">{m.label}</text>
        </g>
      ))}
    </>
  ), [g, xLabel, yLabel, zone, corners, diagLabels, vline, hline, fx, fy, marks]);

  const sel = act && g?.ps[act.i];
  return (
    <div ref={caixa} className="relative w-full select-none" style={{ minHeight: h }}>
      {g && (
        <svg width={w} height={h} role="img" aria-label={aria || `${yLabel} / ${xLabel}`} className="block cursor-pointer" style={{ touchAction: "pan-y" }}
          onPointerDown={(e) => { rato.current = e.pointerType === "mouse"; }}
          onPointerMove={(e) => { rato.current = e.pointerType === "mouse"; if (rato.current) { const i = preto(e); setAct(i < 0 ? null : { i }); } }}
          onPointerLeave={() => setAct((a) => (a?.fixo ? a : null))} onClick={clic}>
          {fondo}
          {sel && <circle cx={sel.cx} cy={sel.cy} r={g.R + 4} fill="none" stroke="#171717" strokeWidth="2" pointerEvents="none" />}
        </svg>
      )}
      {sel && (
        <div className="absolute z-10 w-52 rounded-lg border border-neutral-200 bg-white p-2.5 text-xs shadow-lg"
          style={{ left: Math.max(0, Math.min(w - 208, sel.cx > w / 2 ? sel.cx - 208 - 12 : sel.cx + 12)),
            ...(sel.cy > h / 2 ? { bottom: h - sel.cy + 10 } : { top: sel.cy + 10 }), pointerEvents: act.fixo ? "auto" : "none" }}>
          {tip(sel.p)}
          {act.fixo && <button onClick={() => onOpen(sel.p)} className="mt-2 w-full rounded-md py-2 text-xs font-bold text-white" style={{ backgroundColor: RED }}>{openLabel}</button>}
        </div>
      )}
    </div>
  );
}
