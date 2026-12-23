import { useState } from "react";

/* Pezas comúns da interface: úsanas App.jsx e Scouting.jsx. */
export const RED = "#C8102E";

// Código de cores do oRating (6 tramos), igual en toda a app.
//   0.0–4.9 Insuficiente (vermello) · 5.0–5.9 Suficiente (laranxa) · 6.0–6.9 Ben (ámbar)
//   7.0–7.9 Notable (verde claro) · 8.0–8.9 Excelente (verde escuro) · 9.0–10 Estelar (celeste)
export function ratingColor(r) {
  if (r == null) return "#c4c4c4";
  if (r >= 9.0) return "#0ea5e9";
  if (r >= 8.0) return "#1a8a4a";
  if (r >= 7.0) return "#4ade80";
  if (r >= 6.0) return "#c99700";
  if (r >= 5.0) return "#e67e22";
  return "#c0392b";
}

/* 1-X-2: mesmas cores en toda a app */
export const SIGNO = { 1: "#1a8a4a", X: "#b07f00", 2: "#c0392b" };

/* "2027-01-03" → "3 xan" */
const MESES = { gl: "xan feb mar abr mai xuñ xul ago set out nov dec".split(" "), es: "ene feb mar abr may jun jul ago sep oct nov dic".split(" ") };
export const dataCurta = (d, lang = "gl") => { const m = /^\d{4}-(\d\d)-(\d\d)/.exec(d || ""); return m ? `${+m[2]} ${MESES[lang][+m[1] - 1]}` : "—"; };

/* Barra de probabilidades: [vitoria ou 1, empate, derrota ou 2] */
export function Bar1X2({ vs, labels }) {
  return (
    <>
      <div className="flex h-6 gap-0.5 overflow-hidden rounded text-[11px] font-bold text-white">
        {vs.map((v, i) => <div key={i} className="grid place-items-center" style={{ width: `${v}%`, backgroundColor: [SIGNO[1], SIGNO.X, SIGNO[2]][i] }} title={`${labels[i]}: ${v}%`}>{v >= 12 ? `${v}%` : ""}</div>)}
      </div>
      <div className="mt-1 flex justify-between text-[10px] uppercase text-neutral-500">{labels.map((l) => <span key={l}>{l}</span>)}</div>
    </>
  );
}

export function SignoChip({ v, home, away, t }) {
  return <span className="rounded-full px-2 py-0.5 text-[10px] font-black text-white" style={{ backgroundColor: SIGNO[v] }}>{v === "1" ? `1 ${home.s}` : v === "2" ? `2 ${away.s}` : t.mdDraw}</span>;
}

export const signed = (v) => (v == null ? "–" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}`);

/* ------------------------------------------------------- equipos --------- */
export const T = {
  ponferradina:{n:"SD Ponferradina",c:"#1f5fbf",s:"PFR"}, "racing-ferrol":{n:"Racing Ferrol",c:"#0a7a2f",s:"FER"},
  merida:{n:"AD Mérida",c:"#0b0b0b",s:"MER"}, zamora:{n:"Zamora CF",c:"#c8102e",s:"ZAM"},
  pontevedra:{n:"Pontevedra CF",c:"#1a3a7a",s:"PON"}, ourense:{n:"UD Ourense",c:RED,s:"OUR",udo:true},
  extremadura:{n:"CD Extremadura",c:"#0b6e3b",s:"EXT"}, "bilbao-ath":{n:"Bilbao Athletic",c:"#c10000",s:"ATH"},
  cacereno:{n:"CP Cacereño",c:"#0b6e3b",s:"CAC"}, mirandes:{n:"CD Mirandés",c:"#b1121b",s:"MIR"},
  barakaldo:{n:"Barakaldo CF",c:"#e0b000",s:"BAR"}, leonesa:{n:"CyD Leonesa",c:"#0a1b3d",s:"CUL"},
  aviles:{n:"Real Avilés",c:"#111",s:"AVI"}, "real-union":{n:"Real Unión",c:"#c8102e",s:"RUN"},
  fabril:{n:"RC Dep. Fabril",c:"#1874c4",s:"FAB"}, logrones:{n:"UD Logroñés",c:"#c8102e",s:"LOG"},
  unionistas:{n:"Unionistas",c:"#0a1b3d",s:"UNI"}, coria:{n:"CD Coria",c:"#123f8c",s:"COR"},
  lugo:{n:"CD Lugo",c:"#9b1b30",s:"LUG"}, arenas:{n:"Arenas Club",c:"#111",s:"ARE"},
};

export function BrandCrest({ size = 36 }) {
  // Logo PERSONALIZADO da marca (icona, cabeceiras, pantalla de carga) desde
  // /public/escudos/logo.png. NON se usa nas clasificacións (alí vai o escudo normal).
  // Mentres non exista o PNG, cae a un placeholder "é" en vermello.
  const [ok, setOk] = useState(true);
  if (ok) {
    return (
      <img src="/escudos/logo.png" alt="Ourense é UD" onError={() => setOk(false)}
        className="shrink-0" style={{ width: size, height: size, objectFit: "contain" }} />
    );
  }
  return (
    <span className="grid shrink-0 place-items-center rounded-md text-lg font-black text-white"
      style={{ width: size, height: size, backgroundColor: RED }}>é</span>
  );
}

export function Crest({ team, size = 22 }) {
  // Escudo do club desde /public/escudos/{k}.png; placeholder monograma se falta.
  const [ok, setOk] = useState(true);
  if (ok && team.k) {
    return (
      <img src={`/escudos/${team.k}.png`} alt={team.n} onError={() => setOk(false)}
        className="shrink-0" style={{ width: size, height: size, objectFit: "contain" }} />
    );
  }
  const light = ["#e0b000","#ffffff"].includes(team.c);
  return (
    <span className="grid shrink-0 place-items-center rounded-full font-bold"
      style={{ width: size, height: size, backgroundColor: team.c, color: light ? "#111" : "#fff", fontSize: size * 0.36 }}>
      {team.s}
    </span>
  );
}

/* Estado de carga discreto (mentres o backend esperta ou responde). */
export function Loading({ text }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-neutral-200 bg-white py-16 text-neutral-400">
      <div className="animate-pulse">
        <BrandCrest size={48} />
      </div>
      {text && <span className="text-sm">{text}</span>}
    </div>
  );
}

export function SectionHead({ title, sub, action, accent }) {
  return (
    <div className="mb-4 flex items-end justify-between">
      <div>
        <h1 className="text-xl font-black tracking-tight sm:text-2xl" style={accent ? { color: RED } : undefined}>{title}</h1>
        {sub && <p className="mt-0.5 text-sm text-neutral-500">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
