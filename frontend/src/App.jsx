import { useState, useMemo, useEffect, useRef } from "react";
import { api } from "./lib/api";
import { extractor } from "./lib/extractor";
import Lineup from "./Lineup";
import Scouting from "./Scouting";
import { RED, SIGNO, Bar1X2, SignoChip, dataCurta, ratingColor, signed, T, BrandCrest, Crest, Loading, SectionHead } from "./ui";

/* ============================================================================
   OURENSE É UD — App unificada (preview navegable, sen login aínda)
   ----------------------------------------------------------------------------
   Shell con menú lateral que reúne as catro seccións xa construídas:
     · Dashboard (clasificación + probabilidades)
     · Simulador (qué pasa se...)
     · Centro de Mando (UD Ourense)
     · Plantilla (cuadrícula + oRating)

   Identidade: neutros estruturados + vermello UDO como acento estrito.
   Elemento FIRMA: a banda de cor de zona (ascenso/playoff/descenso) percorre
   toda a app de forma coherente — na táboa, no simulador e na navegación.

   Todos os datos veñen da API: se non chegan, amósase un aviso, nunca datos de recheo.
   ============================================================================ */

const ZONE = {
  promo: { bar: "#1a8a4a", soft: "#e7f5ec" }, // ascenso directo — verde
  po:    { bar: "#e0a500", soft: "#fdf6e3" }, // playoff — amarillo
  rel:   { bar: "#c0392b", soft: "#fbecea" }, // descenso — rojo
};

/* ---------------------------------------------------------------- i18n ---- */
const I18N = {
  gl: {
    lang: "gl", res: { W: "V", D: "E", L: "D" }, vs: "fronte a", errLoad: "Non se puido cargar. Proba outra vez nun momento.",
    diffHelp: "oPts: puntos que mereceu cada equipo polo xG de cada partido. Δ = oPts − puntos. En gris, diferenzas normais nunha tempada (sorte); en verde, mereceu bastante máis; en vermello, bastante menos.",
    mdTop: "Máis probables", mdLate: "Aprazados", mdRecord: "Como foi a última xornada", mdRecordSub: (x) => `Previsto antes da xornada ${x}, sen cuotas, fronte ao resultado real.`, mdPred: "Previsto", mdReal: "Real",
    mdTotal: (t) => `Na tempada: acertou quen gañaba (ou o empate) en ${t.signo} de ${t.n} partidos (${Math.round((100 * t.signo) / t.n)} %) e o marcador exacto en ${t.exacto} (${Math.round((100 * t.exacto) / t.n)} %).`,
    simUdo: "Como lle queda a UDO", simNow: "Agora", simThen: "Con estes resultados", simLate: "Aprazados", simHint: "Fixa algún resultado para ver como cambian as probabilidades.", safety: "Permanencia",
    gamesLeft: "partidos por xogar", ppg: "puntos por partido", ppgNow: "leva", notPossible: "Xa non chega aos puntos", late: "Apraz.",
    tagline: "a nosa vida",
    nav: { dashboard: "Clasificación", sim: "Simulador", matchday: "Xornada", analysis: "Análise", hub: "UD Ourense", squad: "Plantilla", once: "Once", scout: "Scouting" },
    navM: { dashboard: "Táboa", sim: "Simular", matchday: "Xornada", analysis: "Análise", hub: "UDO", squad: "Plantel", once: "Once", scout: "Scout" },
    season: "Tempada 2026-27 · 1ª RFEF · Grupo 1",
    team: "Equipo", pld: "PX", gf: "GF", ga: "GC", gd: "DG", pts: "Ptos", form: "Forma",
    oPts: "oPts", diff: "Δ", xg: "xG",
    champ: "Campión", playoff: "Playoff", releg: "Descenso",
    vTable: "Táboa", vProbs: "Probabilidades",
    vResume: "Currículum",
    resumeTitle: "Currículum — valor real dos puntos",
    resumeSub: "Pondera a dificultade do rival e onde se xogou. Δ = currículum − puntos reais.",
    resumeCol: "Currículum",
    probsTitle: "Probabilidades a final de tempada", sims: "simulacións",
    legend: { promo: "Ascenso directo (1º)", po: "Playoff (2º-5º)", rel: "Descenso (16º-20º)" },
    simTitle: "Qué pasa se...", simSub: "Fixa resultados da xornada e mira como cambia todo.",
    jornada: "Xornada", reset: "Reiniciar", proj: "Clasificación proxectada",
    hubNext: "Próximo partido", hubForm: "Forma", win: "Vitoria", draw: "Empate", loss: "Derrota",
    likely: "Máis probable", h2h: "Cara a cara", pos: "Pos", elo: "Elo",
    perf: "Rendemento", perfSub: "Puntos reais (vermello) fronte aos merecidos polas ocasións, oPts (gris).",
    deserves: "Merece", morePts: "puntos máis", lessPts: "puntos menos", onPar: "o esperado",
    squadTitle: "Plantilla", all: "Todos", gk: "Porteiros", df: "Defensas", mf: "Medios", fw: "Dianteiros",
    rating: "oRating", value: "Valor", years: "anos",
    ratingHelp: "Nota da tempada, de 0 a 10: compara a tempada de cada xogador coas dos demais do seu posto no grupo, e conta tamén os minutos xogados. 5,5 é o habitual medio e 7,5 ou máis, o 10 % mellor. Non é a media dos partidos, que teñen a súa propia escala. Achega: goles que engade ou evita fronte a un substituto da categoría. Borde descontinuo: menos de 270 minutos, nota provisional.",
    tpPlayers: "Xogadores e notas", tpPlayer: "Xogador", tpAvg: "Nota media", tpNoRatings: "Aínda non hai notas deste equipo.",
    contrib: "Achega", provisional: "Provisional", sortBy: "Ordenar", sortNum: "Dorsal", sortRating: "Nota", sortContrib: "Achega",
    pdPerf: "Rendemento", pdProf: "Competencia", pdProd: "Produción", pdWork: "Responsabilidade", pdWhy: "De onde sae a nota",
    pdWhyHelp: "Goles sumados ou restados na tempada fronte á media da liga no seu posto.",
    pdBasic: "Hai partidos só con datos básicos: a nota é unha aproximación.", pdForm: "Partido a partido",
    pdWorst: "Peor nota", pdMargin: "Marxe da nota", pdMatchAvg: "Media dos partidos", pdAerial: "% aéreos gañ.", pdPass90: "Pases/90", pdDuels90: "Duelos/90", pdAvail: "% dos minutos",
    pdKey: "Pases clave", pdRecov: "Recup. + intercep.", pdSaves: "Paradas", pdPrevented: "Goles evitados",
    blk: { ataque: "Ataque", balon: "Balón", defensa: "Defensa", erros: "Erros graves", porteria: "Portería", equipo: "Equipo con el no campo" },
    mockNote: "O noso fútbol a través dos datos · modelo predictivo de eficiencia contextual",
    mdTitle: "Previa da xornada", mdSub: "Predición do modelo para cada partido",
    mdExpected: "Resultado esperado", mdOGoals: "Marcador previsto", mdDraw: "Empate", mdProb: "Probabilidades", mdNoData: "Aínda non hai xornada dispoñible.", loading: "Cargando datos…", loadErr: "Non se puideron cargar os datos. Proba a recargar.",
    tpBack: "← Volver á clasificación", tpBackScout: "← Volver a Scouting", tpNext: "Próximo partido", tpCalendar: "Calendario",
    tpPlayed: "Xogados", tpUpcoming: "Pendentes", tpHome: "Casa", tpAway: "Fóra", tpJ: "X",
    tpStyle: "Perfil de estilo", tpOffense: "Ataque", tpDefense: "Defensa",
    tpHomePerf: "Local", tpAwayPerf: "Visitante", tpStyleNote: "Nota de estilo (prensa)", tpWin: "Vitoria", tpDraw: "Empate", tpLoss: "Derrota", reportBtn: "↓ Descargar informe do próximo partido (PDF)",
    tpXgTitle: "Rendemento xG", tpXgMatches: "partidos con estatísticas", tpXgFor: "Ataque",
    tpXgAgainst: "Defensa", tpXgGoals: "Goles", tpXgForShort: "a favor", tpXgAgainstShort: "en contra",
    signing: "Obxectivo", games: "Partidos",
    pdGoals: "Goles", pdAssists: "Asistencias", pdGA: "G+A", pdGoals90: "Goles/90",
    pdAssists90: "Asist./90", pdGA90: "G+A/90", pdMinGoal: "Min/gol", pdMinutes: "Minutos",
    pdPassPct: "% pases", pdPassPg: "Pases/part.", pdDuels: "% duelos gañ.", pdDuelsPg: "Duelos/part.",
    pdTackles: "Entradas/part.", pdORavg: "oRating medio", pdORbest: "Mellor oRating",
    pdGames: "partidos", pdMin: "min", pdNoData: "Aínda non hai estatísticas deste xogador.",
    anMerited: "Táboa merecida", anProjection: "Proxección", anObjectives: "Qué precisa a UDO", anCompare: "Comparador",
    anMeritedSub: "Clasificación polos puntos que mereceu cada equipo segundo as ocasións (xG) de cada partido. Δ: postos que gañaría ou perdería.",
    anProjSub: "Onde acabará cada equipo segundo o modelo (posición media e rango).",
    anObjSub: "Puntos estimados para cada obxectivo e canto falta.",
    anModelTitle: "Segundo o modelo", anModelSub: "Probabilidade de cada obxectivo e posición proxectada a final de tempada.", anProjPos: "posición media",
    anCompareSub: "Compara dous equipos lado a lado.",
    anMeritedPos: "Merecida", anRealPos: "Real", anAvgPos: "Media", anRange: "Rango",
    anChampion: "Campión", anPlayoffG: "Playoff", anSafety: "Permanencia",
    anNeed: "Faltan", anThreshold: "Obxectivo", anReachable: "Alcanzable", anPts: "pts",
    anPick1: "Equipo 1", anPick2: "Equipo 2",
  },
  es: {
    lang: "es", res: { W: "V", D: "E", L: "D" }, vs: "frente a", errLoad: "No se pudo cargar. Prueba otra vez en un momento.",
    diffHelp: "oPts: puntos que mereció cada equipo por el xG de cada partido. Δ = oPts − puntos. En gris, diferencias normales en una temporada (suerte); en verde, mereció bastante más; en rojo, bastante menos.",
    mdTop: "Más probables", mdLate: "Aplazados", mdRecord: "Cómo fue la última jornada", mdRecordSub: (x) => `Previsto antes de la jornada ${x}, sin cuotas, frente al resultado real.`, mdPred: "Previsto", mdReal: "Real",
    mdTotal: (t) => `En la temporada: acertó quién ganaba (o el empate) en ${t.signo} de ${t.n} partidos (${Math.round((100 * t.signo) / t.n)} %) y el marcador exacto en ${t.exacto} (${Math.round((100 * t.exacto) / t.n)} %).`,
    simUdo: "Cómo le queda a la UDO", simNow: "Ahora", simThen: "Con estos resultados", simLate: "Aplazados", simHint: "Fija algún resultado para ver cómo cambian las probabilidades.", safety: "Permanencia",
    gamesLeft: "partidos por jugar", ppg: "puntos por partido", ppgNow: "lleva", notPossible: "Ya no llega a los puntos", late: "Aplaz.",
    tagline: "a nosa vida",
    nav: { dashboard: "Clasificación", sim: "Simulador", matchday: "Jornada", analysis: "Análisis", hub: "UD Ourense", squad: "Plantilla", once: "Once", scout: "Scouting" },
    navM: { dashboard: "Tabla", sim: "Simular", matchday: "Jornada", analysis: "Análisis", hub: "UDO", squad: "Plantel", once: "Once", scout: "Scout" },
    season: "Temporada 2026-27 · 1ª RFEF · Grupo 1",
    team: "Equipo", pld: "PJ", gf: "GF", ga: "GC", gd: "DG", pts: "Pts", form: "Forma",
    oPts: "oPts", diff: "Δ", xg: "xG",
    champ: "Campeón", playoff: "Playoff", releg: "Descenso",
    vTable: "Tabla", vProbs: "Probabilidades",
    vResume: "Currículum",
    resumeTitle: "Currículum — valor real de los puntos",
    resumeSub: "Pondera la dificultad del rival y dónde se jugó. Δ = currículum − puntos reales.",
    resumeCol: "Currículum",
    probsTitle: "Probabilidades a final de temporada", sims: "simulaciones",
    legend: { promo: "Ascenso directo (1º)", po: "Playoff (2º-5º)", rel: "Descenso (16º-20º)" },
    simTitle: "Qué pasa si...", simSub: "Fija resultados de la jornada y mira cómo cambia todo.",
    jornada: "Jornada", reset: "Reiniciar", proj: "Clasificación proyectada",
    hubNext: "Próximo partido", hubForm: "Forma", win: "Victoria", draw: "Empate", loss: "Derrota",
    likely: "Más probable", h2h: "Cara a cara", pos: "Pos", elo: "Elo",
    perf: "Rendimiento", perfSub: "Puntos reales (rojo) frente a los merecidos por las ocasiones, oPts (gris).",
    deserves: "Merece", morePts: "puntos más", lessPts: "puntos menos", onPar: "lo esperado",
    squadTitle: "Plantilla", all: "Todos", gk: "Porteros", df: "Defensas", mf: "Medios", fw: "Delanteros",
    rating: "oRating", value: "Valor", years: "años",
    ratingHelp: "Nota de la temporada, de 0 a 10: compara la temporada de cada jugador con las de los demás de su puesto en el grupo, y cuenta también los minutos jugados. 5,5 es el habitual medio y 7,5 o más, el 10 % mejor. No es la media de los partidos, que tienen su propia escala. Aporte: goles que añade o evita frente a un sustituto de la categoría. Borde discontinuo: menos de 270 minutos, nota provisional.",
    tpPlayers: "Jugadores y notas", tpPlayer: "Jugador", tpAvg: "Nota media", tpNoRatings: "Aún no hay notas de este equipo.",
    contrib: "Aporte", provisional: "Provisional", sortBy: "Ordenar", sortNum: "Dorsal", sortRating: "Nota", sortContrib: "Aporte",
    pdPerf: "Rendimiento", pdProf: "Competencia", pdProd: "Producción", pdWork: "Responsabilidad", pdWhy: "De dónde sale la nota",
    pdWhyHelp: "Goles sumados o restados en la temporada frente a la media de la liga en su puesto.",
    pdBasic: "Hay partidos solo con datos básicos: la nota es una aproximación.", pdForm: "Partido a partido",
    pdWorst: "Peor nota", pdMargin: "Margen de la nota", pdMatchAvg: "Media de los partidos", pdAerial: "% aéreos gan.", pdPass90: "Pases/90", pdDuels90: "Duelos/90", pdAvail: "% de los minutos",
    pdKey: "Pases clave", pdRecov: "Recup. + intercep.", pdSaves: "Paradas", pdPrevented: "Goles evitados",
    blk: { ataque: "Ataque", balon: "Balón", defensa: "Defensa", erros: "Errores graves", porteria: "Portería", equipo: "Equipo con él en el campo" },
    mockNote: "O noso fútbol a través dos datos · modelo predictivo de eficiencia contextual",
    mdTitle: "Previa de la jornada", mdSub: "Predicción del modelo para cada partido",
    mdExpected: "Resultado esperado", mdOGoals: "Marcador previsto", mdDraw: "Empate", mdProb: "Probabilidades", mdNoData: "Aún no hay jornada disponible.", loading: "Cargando datos…", loadErr: "No se pudieron cargar los datos. Prueba a recargar.",
    tpBack: "← Volver a la clasificación", tpBackScout: "← Volver a Scouting", tpNext: "Próximo partido", tpCalendar: "Calendario",
    tpPlayed: "Jugados", tpUpcoming: "Pendientes", tpHome: "Casa", tpAway: "Fuera", tpJ: "J",
    tpStyle: "Perfil de estilo", tpOffense: "Ataque", tpDefense: "Defensa",
    tpHomePerf: "Local", tpAwayPerf: "Visitante", tpStyleNote: "Nota de estilo (prensa)", tpWin: "Victoria", tpDraw: "Empate", tpLoss: "Derrota", reportBtn: "↓ Descargar informe del próximo partido (PDF)",
    tpXgTitle: "Rendimiento xG", tpXgMatches: "partidos con estadísticas", tpXgFor: "Ataque",
    tpXgAgainst: "Defensa", tpXgGoals: "Goles", tpXgForShort: "a favor", tpXgAgainstShort: "en contra",
    signing: "Objetivo", games: "Partidos",
    pdGoals: "Goles", pdAssists: "Asistencias", pdGA: "G+A", pdGoals90: "Goles/90",
    pdAssists90: "Asist./90", pdGA90: "G+A/90", pdMinGoal: "Min/gol", pdMinutes: "Minutos",
    pdPassPct: "% pases", pdPassPg: "Pases/part.", pdDuels: "% duelos gan.", pdDuelsPg: "Duelos/part.",
    pdTackles: "Entradas/part.", pdORavg: "oRating medio", pdORbest: "Mejor oRating",
    pdGames: "partidos", pdMin: "min", pdNoData: "Aún no hay estadísticas de este jugador.",
    anMerited: "Tabla merecida", anProjection: "Proyección", anObjectives: "Qué necesita la UDO", anCompare: "Comparador",
    anMeritedSub: "Clasificación por los puntos que mereció cada equipo según las ocasiones (xG) de cada partido. Δ: puestos que ganaría o perdería.",
    anProjSub: "Dónde acabará cada equipo según el modelo (posición media y rango).",
    anObjSub: "Puntos estimados para cada objetivo y cuánto falta.",
    anModelTitle: "Según el modelo", anModelSub: "Probabilidad de cada objetivo y posición proyectada a final de temporada.", anProjPos: "posición media",
    anCompareSub: "Compara dos equipos lado a lado.",
    anMeritedPos: "Merecida", anRealPos: "Real", anAvgPos: "Media", anRange: "Rango",
    anChampion: "Campeón", anPlayoffG: "Playoff", anSafety: "Permanencia",
    anNeed: "Faltan", anThreshold: "Objetivo", anReachable: "Alcanzable", anPts: "pts",
    anPick1: "Equipo 1", anPick2: "Equipo 2",
  },
};


/* ---------------------------------------------------- helpers UI ---------- */

function FormDots({ form }) {
  const c = { W: "#1a8a4a", D: "#e0a500", L: "#c0392b" };
  return <span className="inline-flex gap-1">{form.map((r, i) => <span key={i} title={r} className="h-2 w-2 rounded-full" style={{ backgroundColor: c[r] }} />)}</span>;
}
function Bar({ value, color }) {
  return <div className="h-2.5 w-full overflow-hidden rounded bg-neutral-200"><div className="h-full rounded transition-all" style={{ width: `${Math.min(100, value)}%`, backgroundColor: color }} /></div>;
}


/* Cabeceira de táboa clicable para ordenar. Amosa ▲/▼ na columna activa. */
function SortTh({ col, label, sort, onClick, bold, title, cls = "" }) {
  const active = sort.col === col;
  const arrow = active ? (sort.dir === "desc" ? " ▾" : " ▴") : "";
  return (
    <th
      onClick={() => onClick(col)}
      title={title}
      className={`${cls} cursor-pointer select-none px-0.5 py-2.5 text-center sm:px-2 font-semibold transition hover:text-neutral-900 ${bold ? "text-neutral-700" : ""} ${active ? "text-neutral-900" : ""}`}
    >
      {label}<span className="text-[10px]">{arrow}</span>
    </th>
  );
}

/* ================================================================ APP ===== */
export default function App() {
  const [lang, setLang] = useState("gl");
  const [section, setSection] = useState("dashboard");
  const [teamSlug, setTeamSlug] = useState(null); // ficha de equipo aberta
  const [isAdmin, setIsAdmin] = useState(() => typeof window !== "undefined" && window.location.hash === "#admin");
  const t = I18N[lang];

  useEffect(() => {
    const onHash = () => setIsAdmin(window.location.hash === "#admin");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Desde Scouting: a ficha do equipo ábrese arriba e, ao volver, queda onde estabas.
  const scrollScout = useRef(0);
  const abrirEquipo = (slug) => { scrollScout.current = window.scrollY; setTeamSlug(slug); window.scrollTo(0, 0); };
  const pecharEquipo = () => { setTeamSlug(null); if (section === "scout") requestAnimationFrame(() => window.scrollTo(0, scrollScout.current)); };

  // Páxina de admin OCULTA: só accesible engadindo #admin á URL. Non hai enlace
  // visible na web. Protexida por login (usuario/contrasinal do backend).
  if (isAdmin) return <AdminPanel t={t} onExit={() => { window.location.hash = ""; setIsAdmin(false); }} />;

  const nav = [
    ["dashboard", t.nav.dashboard, "▦"],
    ["matchday", t.nav.matchday, "◷"],
    ["analysis", t.nav.analysis, "◈"],
    ["sim", t.nav.sim, "⇄"],
    ["hub", t.nav.hub, "◆"],
    ["once", t.nav.once, "⬡"],
    ["squad", t.nav.squad, "◫"],
    ["scout", t.nav.scout, "⌖"],
  ];

  return (
    <div className="app-shell flex flex-col sm:flex-row bg-neutral-50 font-sans text-neutral-900">
      {/* ---------- menú lateral (só escritorio) ---------- */}
      <aside className="hidden sm:flex sticky top-0 h-screen w-56 flex-col justify-between border-r border-neutral-200 bg-white">
        <div>
          {/* marca */}
          <div className="flex items-center gap-3 border-b border-neutral-100 px-4 py-5">
            <BrandCrest size={52} />
            <div className="leading-tight">
              <div className="text-lg font-black tracking-tight">Ourense é <span style={{ color: RED }}>UD</span></div>
              <div className="text-xs italic text-neutral-400">{t.tagline}</div>
            </div>
          </div>
          {/* navegación */}
          <nav className="mt-2 px-2">
            {nav.map(([k, label, icon]) => (
              <button key={k} onClick={() => { setSection(k); setTeamSlug(null); }}
                className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  section === k ? "text-white" : "text-neutral-600 hover:bg-neutral-100"
                }`}
                style={section === k ? { backgroundColor: RED } : undefined}>
                <span className="text-base">{icon}</span>
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </div>
        {/* idioma */}
        <div className="border-t border-neutral-100 p-2">
          <div className="flex gap-1">
            {["gl", "es"].map((l) => (
              <button key={l} onClick={() => setLang(l)}
                className={`flex-1 rounded px-2 py-1.5 text-xs font-semibold transition ${lang === l ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"}`}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* ---------- cabeceira móbil (só móbil) ---------- */}
      <header className="safe-t sticky top-0 z-20 flex items-center justify-between border-b border-neutral-200 bg-white px-4 py-2.5 sm:hidden">
        <div className="flex items-center gap-2">
          <BrandCrest size={34} />
          <span className="text-base font-black tracking-tight">Ourense é <span style={{ color: RED }}>UD</span></span>
        </div>
        <div className="flex gap-1">
          {["gl", "es"].map((l) => (
            <button key={l} onClick={() => setLang(l)}
              className={`rounded px-2 py-1 text-xs font-semibold ${lang === l ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-500"}`}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </header>

      {/* ---------- contido ---------- */}
      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-5xl px-4 py-6 pb-24 sm:px-6 sm:pb-6">
          {teamSlug ? (
            <TeamProfile t={t} slug={teamSlug} onBack={pecharEquipo} backLabel={section === "scout" ? t.tpBackScout : undefined} />
          ) : (
            <>
              {section === "dashboard" && <Dashboard t={t} onTeamClick={setTeamSlug} />}
              {section === "matchday" && <Matchday t={t} onTeamClick={setTeamSlug} />}
              {section === "analysis" && <Analysis t={t} onTeamClick={setTeamSlug} />}
              {section === "sim" && <Simulator t={t} />}
              {section === "hub" && <CommandCenter t={t} onTeamClick={setTeamSlug} />}
              {section === "once" && <Lineup t={t} token={null} />}
              {section === "squad" && <Squad t={t} />}
            </>
          )}
          {/* segue montada baixo a ficha dun equipo, para non perder filtros nin gráfica ao volver */}
          {section === "scout" && <div hidden={!!teamSlug}><Scouting t={t} lang={lang} onTeamClick={abrirEquipo} PlayerDetail={PlayerDetail} /></div>}
          <p className="mt-6 text-center text-xs text-neutral-400">{t.mockNote}</p>
        </div>
      </main>

      {/* ---------- barra de navegación inferior (só móbil) ---------- */}
      <nav className="safe-b fixed bottom-0 left-0 right-0 z-20 flex border-t border-neutral-200 bg-white sm:hidden">
        {nav.map(([k, , icon]) => {
          const active = section === k && !teamSlug;
          return (
            <button key={k} onClick={() => { setSection(k); setTeamSlug(null); }}
              className="tap touch-target-y flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-1.5"
              style={active ? { color: RED } : { color: "#9a9a9a" }}>
              <span className="text-lg leading-none">{icon}</span>
              <span className="text-[10px] font-medium leading-tight">{t.navM[k]}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

/* ============================================================ ADMIN ======= *
 * Páxina oculta (#admin) para meter as cuotas da xornada. Protexida por login.
 * Tras gardar, o backend recalcula todo (simulacións incluídas).                */
function AdminPanel({ t, onExit }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("prev");        // prev | next | settings
  const [msg, setMsg] = useState("");
  // Siguiente (cuotas)
  const [jornada, setJornada] = useState(null);
  const [rows, setRows] = useState([]);
  // Análise pre-game (2ª páxina do informe) — por seccións
  const [analysis, setAnalysis] = useState({
    herida: "", dir1: "", dir2: "", dir3: "", plan_con: "", plan_sen: "",
    mu_vantaxe: "", mu_risco: "", mu_desvantaxe: "",
    mom1: "", mom2: "", mom3: "", mom4: "", conclusion: "",
  });
  const [analysisBusy, setAnalysisBusy] = useState(false);
  const [analysisLoaded, setAnalysisLoaded] = useState(false);
  // Anterior (stats)
  const [prevJornada, setPrevJornada] = useState(null);
  const [prevRows, setPrevRows] = useState([]);   // [{home,away,has_stats,raw}]
  const [ratingsRaw, setRatingsRaw] = useState(""); // volcado da plantilla UDO
  const [ratingsOut, setRatingsOut] = useState([]); // resultado dos oRatings
  const [ratingsStatus, setRatingsStatus] = useState(null); // que partidos teñen notas
  const [udoMatch, setUdoMatch] = useState(null);   // último partido real da UDO
  // Plantel (edición)
  const [squad, setSquad] = useState([]);
  const [unmatched, setUnmatched] = useState([]);   // nomes de Sofascore sen asignar
  const [newSigning, setNewSigning] = useState({ name: "", nick: "", dorsal: "", pos: "DEL", note: "" });
  // Resultados (por partido)
  const [matches, setMatches] = useState(null);
  const [scoreInputs, setScoreInputs] = useState({});   // {key: {hg,ag}}

  const doLogin = async () => {
    setErr(""); setBusy(true);
    let ok = false;
    try {
      const r = await api.login(user.trim(), pass);
      setToken(r.token);
      try { sessionStorage.setItem("udo_token", r.token); } catch { /* noop */ }
      ok = true;
      // as cargas de datos NON deben tirar o login se algunha falla
      Promise.allSettled([loadNext(r.token), loadPrev(r.token), loadSquad(r.token), loadMatches(r.token), loadRatingsStatus(r.token)]);
    } catch {
      setErr("Usuario ou contrasinal incorrectos.");
    } finally { setBusy(false); }
  };

  const loadSquad = async (tk) => {
    try {
      const resp = await api.adminGetSquad(tk);
      // compat: pode vir como lista (antigo) ou {squad, unmatched_sofascore} (novo)
      const sq = Array.isArray(resp) ? resp : (resp.squad || []);
      setUnmatched(Array.isArray(resp) ? [] : (resp.unmatched_sofascore || []));
      setSquad(sq.map((p) => ({
        name: p.name, nick: p.nick || "", dorsal: p.dorsal ?? "",
        pos: p.pos || "", note: p.note || "", alias: p.alias || "",
        signing: !!p.signing, oRating: p.oRating,
      })));
    } catch { /* ignora */ }
  };

  const setSquadCell = (i, k, v) => setSquad((s) => s.map((p, j) => j === i ? { ...p, [k]: v } : p));

  const saveSquad = async () => {
    setMsg(""); setBusy(true);
    try {
      const players = squad.map((p) => ({
        name: p.name, nick: p.nick || null,
        dorsal: p.dorsal === "" ? null : parseInt(p.dorsal),
        pos: p.pos || null, note: p.note || null, signing: p.signing,
      }));
      const res = await api.adminSaveSquad(token, players);
      setMsg(`✓ Plantel gardado (${res.saved} xogadores). ${res.storage}`);
    } catch {
      setMsg("✗ Erro ao gardar o plantel.");
    } finally { setBusy(false); }
  };

  const addSigning = async () => {
    if (!newSigning.name.trim()) { setMsg("O fichaxe precisa polo menos un nome."); return; }
    setMsg(""); setBusy(true);
    try {
      await api.adminSaveSquad(token, [{
        name: newSigning.name.trim(), nick: newSigning.nick || null,
        dorsal: newSigning.dorsal === "" ? null : parseInt(newSigning.dorsal),
        pos: newSigning.pos, note: newSigning.note || null, signing: true,
      }]);
      setNewSigning({ name: "", nick: "", dorsal: "", pos: "DEL", note: "" });
      await loadSquad(token);
      setMsg("✓ Fichaxe engadido.");
    } catch {
      setMsg("✗ Erro ao engadir o fichaxe.");
    } finally { setBusy(false); }
  };

  const removeSigning = async (name) => {
    setBusy(true);
    try { await api.adminDeleteSigning(token, name); await loadSquad(token); setMsg("✓ Xogador eliminado."); }
    catch { setMsg("✗ Erro ao borrar."); }
    finally { setBusy(false); }
  };

  const loadMatches = async (tk) => {
    try { setMatches(await api.adminListMatches(tk)); }
    catch { setMatches({ pending: [], played: [], postponed: [], counts: {} }); }
  };

  const mkey = (m) => `${m.jornada}|${m.home}|${m.away}`;

  const setScore = (m, field, val) => {
    const k = mkey(m);
    setScoreInputs((s) => ({ ...s, [k]: { ...s[k], [field]: val.replace(/[^0-9]/g, "") } }));
  };

  const saveResult = async (m, status) => {
    setMsg(""); setBusy(true);
    try {
      const k = mkey(m);
      const inp = scoreInputs[k] || {};
      const entry = { jornada: m.jornada, home: m.home, away: m.away, status };
      if (status === "played") {
        if (inp.hg === undefined || inp.hg === "" || inp.ag === undefined || inp.ag === "") {
          setMsg("✗ Mete os dous goles."); setBusy(false); return;
        }
        entry.hg = parseInt(inp.hg); entry.ag = parseInt(inp.ag);
      }
      await api.adminSetResult(token, entry);
      setMsg(status === "postponed" ? "✓ Partido marcado como aprazado."
           : status === "pending" ? "✓ Partido devolto a pendente."
           : `✓ Resultado gardado: ${m.home} ${entry.hg}-${entry.ag} ${m.away}.`);
      await loadMatches(token);
    } catch (e) {
      setMsg(`✗ ${String(e.message || "Erro ao gardar o resultado.")}`);
    } finally { setBusy(false); }
  };

  const reloadApi = async () => {
    setMsg(""); setBusy(true);
    try {
      const r = await api.adminReload(token);
      setMsg((r.ok ? "✓ " : "⚠ ") + (r.message || (r.ok ? "Actualizado." : "Non se puido actualizar.")));
      if (r.ok) await loadMatches(token);
    } catch {
      setMsg("✗ Erro ao contactar coa API. Podes meter os resultados a man.");
    } finally { setBusy(false); }
  };

  const loadNext = async (tk) => {
    const md = await api.adminMatchdayOdds(tk);
    setJornada(md.jornada);
    setRows((md.matches || []).map((m) => ({
      ...m, c_home: m.c_home ?? "", c_draw: m.c_draw ?? "", c_away: m.c_away ?? "",
    })));
  };

  const loadPrev = async (tk) => {
    const pm = await api.adminPreviousMatches(tk);
    setPrevJornada(pm.jornada);
    setPrevRows((pm.matches || []).map((m) => ({ ...m, raw: "" })));
    try { setUdoMatch(await api.adminUdoLastMatch(tk)); } catch { /* ignora */ }
  };

  const setCell = (i, k, v) => setRows((rs) => rs.map((r, j) => j === i ? { ...r, [k]: v } : r));
  const setPrevCell = (i, v) => setPrevRows((rs) => rs.map((r, j) => j === i ? { ...r, raw: v } : r));

  const saveOdds = async () => {
    setMsg(""); setBusy(true);
    try {
      const entries = rows
        .filter((r) => r.c_home && r.c_draw && r.c_away)
        .map((r) => ({ home: r.home, away: r.away, jornada: r.jornada,
          c_home: parseFloat(r.c_home), c_draw: parseFloat(r.c_draw), c_away: parseFloat(r.c_away) }));
      if (!entries.length) { setMsg("Mete algunha cuota antes de gardar."); setBusy(false); return; }
      const res = await api.adminSetOdds(token, jornada, entries);
      setMsg(`✓ Gardadas ${res.updated} cuotas. Recalculado. (${res.storage})`);
    } catch {
      setMsg("✗ Erro ao gardar as cuotas.");
    } finally { setBusy(false); }
  };

  // Análise pre-game: cargar (ao entrar na pestana) e gardar
  const loadAnalysis = async () => {
    if (!jornada || analysisLoaded) return;
    try {
      const r = await api.adminGetAnalysis(token, jornada);
      if (r.text) {
        try {
          const obj = JSON.parse(r.text);
          setAnalysis((prev) => ({ ...prev, ...obj }));
        } catch {
          // compat: se era texto plano antigo, métese na herida
          setAnalysis((prev) => ({ ...prev, herida: r.text }));
        }
      }
      setAnalysisLoaded(true);
    } catch { /* ignora */ }
  };

  const setAnalysisField = (k, v) => setAnalysis((a) => ({ ...a, [k]: v }));

  const saveAnalysis = async () => {
    if (!jornada) { setMsg("Non hai xornada de referencia."); return; }
    setAnalysisBusy(true); setMsg("");
    try {
      const res = await api.adminSaveAnalysis(token, jornada, JSON.stringify(analysis));
      setMsg(`✓ Análise gardada. Xerarase a 2ª páxina do informe.`);
    } catch {
      setMsg("✗ Erro ao gardar a análise.");
    } finally { setAnalysisBusy(false); }
  };

  const saveStats = async () => {
    setMsg(""); setBusy(true);
    try {
      const entries = prevRows
        .filter((r) => r.raw && r.raw.trim())
        .map((r) => ({ home: r.home, away: r.away, raw: r.raw }));
      if (!entries.length) { setMsg("Pega o volcado dalgún partido antes de gardar."); setBusy(false); return; }
      const res = await api.adminSetStats(token, prevJornada, entries);
      const xgs = res.parsed.map((p) => `${p.xg[0]}-${p.xg[1]}`).join(", ");
      setMsg(`✓ Gardadas estatísticas de ${res.saved} partidos. xG: ${xgs} (${res.storage})`);
      await loadPrev(token);
    } catch {
      setMsg("✗ Erro ao gardar as estatísticas.");
    } finally { setBusy(false); }
  };

  const loadRatingsStatus = async (tk) => {
    try { setRatingsStatus(await api.adminRatingsStatus(tk)); } catch { setRatingsStatus(null); }
  };

  // Extracto completo: súbese xornada a xornada, para que un ficheiro grande non dea timeout.
  const saveCompleto = async (txt) => {
    setMsg(""); setBusy(true); setRatingsOut([]);
    let feitos = 0, act = 0;
    try {
      let d;
      try { d = JSON.parse(txt); } catch { throw new Error("O extracto está cortado. Usa «Descargar ficheiro» e súbeo."); }
      const porX = {};
      (d.matches || []).forEach((m) => { (porX[m.j] ||= []).push(m); });
      const xs = Object.keys(porX).map(Number).sort((a, b) => a - b);
      if (!xs.length) throw new Error("O extracto non trae partidos.");
      const raros = new Set();
      for (const [i, x] of xs.entries()) {
        setMsg(`Gardando X${x} (${i + 1} de ${xs.length})…`);
        const res = await api.adminSetRatings(token, x, JSON.stringify({ fmt: d.fmt, matches: porX[x] }));
        feitos += res.matches; act += res.count;
        (res.unknown || []).forEach((n) => raros.add(n));
        if (res.ratings?.length) setRatingsOut(res.ratings);
      }
      setRatingsRaw("");
      setMsg(`✓ ${feitos} partidos e ${act} actuacións gardados.${raros.size ? ` Equipos sen recoñecer: ${[...raros].join(", ")}.` : ""}`);
    } catch (e) {
      setMsg(`✗ ${e.message === "ratings" ? "Erro ao gardar." : e.message}${feitos ? ` Quedaron gardados ${feitos} partidos.` : ""}`);
    } finally { setBusy(false); await loadRatingsStatus(token); }
  };

  const saveRatings = async () => {
    if (ratingsRaw.trim().startsWith("{")) return saveCompleto(ratingsRaw);
    setMsg(""); setBusy(true); setRatingsOut([]);
    try {
      if (!ratingsRaw.trim()) { setMsg("Pega o volcado das estatísticas dos xogadores da UDO."); setBusy(false); return; }
      // usar a xornada do ÚLTIMO partido real da UDO (non unha xornada abstracta)
      let j = udoMatch?.jornada ?? prevJornada;
      const res = await api.adminSetRatings(token, j, ratingsRaw);
      setRatingsOut(res.ratings || []);
      const ctx = udoMatch?.rival ? ` (partido vs ${udoMatch.rival})` : "";
      setMsg(`✓ Calculados ${res.count} oRatings da xornada ${j}${ctx} (${res.storage}).`);
    } catch (e) {
      setMsg(`✗ ${e.message && e.message !== "ratings" ? e.message : "Erro ao calcular os oRatings. Revisa o formato."}`);
    } finally { setBusy(false); }
  };

  const reload = async () => {
    setMsg(""); setBusy(true);
    try {
      const res = await api.adminReload(token);
      setMsg(`✓ Resultados actualizados desde a API (${res.played} partidos xogados). Recalculado.`);
      await Promise.all([loadNext(token), loadPrev(token)]);
    } catch {
      setMsg("✗ Erro ao actualizar resultados. Comproba a clave da API en Render.");
    } finally { setBusy(false); }
  };

  // pantalla de login
  if (!token) {
    return (
      <div className="app-shell flex items-center justify-center bg-neutral-900 px-4">
        <div className="w-full max-w-xs rounded-xl bg-white p-6 shadow-xl">
          <div className="mb-4 flex items-center gap-2">
            <BrandCrest size={36} />
            <span className="text-sm font-black">Admin · Ourense é UD</span>
          </div>
          <input value={user} onChange={(e) => setUser(e.target.value)} placeholder="Usuario" autoComplete="off"
            className="mb-2 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm" />
          <input value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Contrasinal" type="password"
            onKeyDown={(e) => e.key === "Enter" && doLogin()}
            className="mb-3 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm" />
          {err && <p className="mb-2 text-xs text-red-600">{err}</p>}
          <button onClick={doLogin} disabled={busy}
            className="w-full rounded-md py-2 text-sm font-semibold text-white disabled:opacity-50"
            style={{ backgroundColor: RED }}>{busy ? "…" : "Entrar"}</button>
          <button onClick={onExit} className="mt-2 w-full text-center text-xs text-neutral-400">Voltar á web</button>
        </div>
      </div>
    );
  }

  const TABS = [["prev", "Anterior"], ["next", "Seguinte"], ["results", "Resultados"], ["squad", "Plantel"], ["settings", "Axustes"]];

  return (
    <div className="app-shell bg-neutral-50">
      <div className="mx-auto max-w-2xl px-4 py-6">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-lg font-black">Panel · Ourense é UD</h1>
          <button onClick={onExit} className="text-xs text-neutral-500">Saír</button>
        </div>

        {/* pestanas */}
        <div className="scroll-x mb-4 flex gap-1 rounded-lg border border-neutral-200 bg-white p-1">
          {TABS.map(([k, label]) => (
            <button key={k} onClick={() => { setTab(k); setMsg(""); }}
              className={`tap shrink-0 rounded-md px-4 py-1.5 text-sm font-medium transition ${tab === k ? "text-white" : "text-neutral-600 hover:bg-neutral-100"}`}
              style={tab === k ? { backgroundColor: RED } : undefined}>{label}</button>
          ))}
        </div>

        {/* ---- ANTERIOR: estatísticas xG dos partidos xogados ---- */}
        {tab === "prev" && (
          <>
            <h2 className="mb-1 text-sm font-bold">Estatísticas · Xornada {prevJornada}</h2>
            <p className="mb-4 text-xs text-neutral-500">
              Pega ao lado de cada partido o volcado do Web Scraper de Sofascore (fila "Match overview").
              Extráense xG, tiros, posesión… para o análise das fichas. Non afecta ás predicións.
            </p>
            <div className="space-y-3">
              {prevRows.map((r, i) => {
                const th = T[NAME_TO_KEY[r.home]] || { n: r.home, s: "?" };
                const ta = T[NAME_TO_KEY[r.away]] || { n: r.away, s: "?" };
                return (
                  <div key={i} className="rounded-lg border border-neutral-200 bg-white p-3">
                    <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                      <span>{th.n} <span className="text-neutral-400">vs</span> {ta.n}</span>
                      {r.has_stats && <span className="rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-bold text-green-700">✓ xa hai</span>}
                    </div>
                    <textarea value={r.raw} onChange={(e) => setPrevCell(i, e.target.value)}
                      rows={2} placeholder="Pega aquí o volcado de Sofascore deste partido…"
                      className="w-full resize-y rounded-md border border-neutral-300 px-2 py-1.5 text-xs font-mono" />
                  </div>
                );
              })}
            </div>
            {msg && <p className="mt-3 text-sm font-medium" style={{ color: msg.startsWith("✓") ? "#1a8a4a" : "#c0392b" }}>{msg}</p>}
            <button onClick={saveStats} disabled={busy}
              className="mt-4 w-full rounded-lg py-3 text-sm font-bold text-white disabled:opacity-50"
              style={{ backgroundColor: RED }}>{busy ? "Gardando…" : "Gardar estatísticas"}</button>

            {/* oRatings da plantilla da UDO */}
            <div className="mt-8 border-t border-neutral-200 pt-5">
              <h2 className="mb-1 text-sm font-bold">oRating · os 20 equipos</h2>
              {ratingsStatus && (
                <div className="mb-3 rounded-md bg-neutral-100 px-3 py-2 text-xs text-neutral-700">
                  <b>{ratingsStatus.loaded} de {ratingsStatus.played}</b> partidos xogados con notas.
                  {ratingsStatus.missing.length > 0 && <> Faltan: {ratingsStatus.missing.slice(0, 10).map((m) => `X${m.jornada} ${m.home}-${m.away}`).join(" · ")}
                    {ratingsStatus.missing.length > 10 && ` e ${ratingsStatus.missing.length - 10} máis`}.</>}
                </div>
              )}
              <ol className="mb-3 list-decimal space-y-1 pl-5 text-xs text-neutral-600">
                <li>Copia o script. Só lerá os partidos que faltan.</li>
                <li>Abre sofascore.com, preme F12 → Consola, pégao e dálle a Intro.</li>
                <li>Cando remate, copia o resultado e pégao aquí, ou descárgao e sube o ficheiro.</li>
              </ol>
              <button type="button" onClick={async () => {
                try { await navigator.clipboard.writeText(extractor(ratingsStatus?.events)); setMsg("✓ Script copiado. Pégao na consola de sofascore.com."); }
                catch { setMsg("✗ O navegador non deixou copiar o script."); }
              }} className="mb-2 w-full rounded-lg border border-neutral-300 bg-white py-2.5 text-xs font-bold text-neutral-700">1. Copiar script de Sofascore</button>
              <label className={`mb-3 block w-full cursor-pointer rounded-lg border border-neutral-300 bg-white py-2.5 text-center text-xs font-bold text-neutral-700 ${busy ? "pointer-events-none opacity-50" : ""}`}>
                3. Subir ficheiro descargado
                <input type="file" accept=".json,.txt,application/json" className="sr-only" aria-label="Subir ficheiro oRating"
                  onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) saveCompleto(await f.text()); }} />
              </label>
              <p className="mb-2 text-xs text-neutral-500">
                Tamén vale o volcado clásico da táboa de xogadores, só para a UDO: sen xG, paradas nin erros a nota é aproximada.
              </p>
              {udoMatch && udoMatch.played && (
                <div className="mb-3 rounded-md bg-neutral-100 px-3 py-2 text-xs text-neutral-600">
                  O volcado clásico asígnase ao último partido da UDO: <b>J{udoMatch.jornada}</b> · {udoMatch.home} {udoMatch.score?.[0]}-{udoMatch.score?.[1]} {udoMatch.away}
                </div>
              )}
              <textarea value={ratingsRaw} onChange={(e) => setRatingsRaw(e.target.value)}
                rows={4} placeholder="Pega aquí o resultado do script (ou o volcado clásico da UD Ourense)…"
                className="w-full resize-y rounded-md border border-neutral-300 px-2 py-1.5 text-xs font-mono" />
              <button onClick={saveRatings} disabled={busy}
                className="mt-3 w-full rounded-lg border border-neutral-800 bg-neutral-800 py-2.5 text-sm font-bold text-white disabled:opacity-50">
                {busy ? "Calculando…" : "Calcular e gardar oRatings"}
              </button>
              {msg && <p className="mt-2 text-sm font-medium" style={{ color: msg.startsWith("✓") ? "#1a8a4a" : msg.startsWith("✗") ? "#c0392b" : "#666" }}>{msg}</p>}
              {ratingsOut.length > 0 && (
                <div className="mt-3 space-y-1">
                  {ratingsOut.map((p, i) => (
                    <div key={i} className="flex items-center justify-between rounded bg-neutral-50 px-2 py-1 text-xs">
                      <span>{p.name} <span className="text-neutral-400">· {p.pos}</span></span>
                      <span className="tabular-nums font-bold" style={{ color: ratingColor(p.oRating) }}>{p.oRating.toFixed(1)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* ---- SEGUINTE: cuotas da próxima xornada ---- */}
        {tab === "next" && (
          <>
            <h2 className="mb-1 text-sm font-bold">Cuotas · próximos partidos</h2>
            <p className="mb-4 text-xs text-neutral-500">
              Mete as cuotas decimais 1-X-2 (de betexplorer) dos próximos partidos. Cada un
              leva a súa xornada (poden estar mesturadas por aprazamentos). Ao gardar,
              recalcúlanse as predicións. Deixa en branco os que non teñan cuota.
            </p>
            <div className="space-y-2">
              {rows.map((r, i) => {
                const th = T[NAME_TO_KEY[r.home]] || { n: r.home };
                const ta = T[NAME_TO_KEY[r.away]] || { n: r.away };
                return (
                  <div key={i} className={`rounded-lg border bg-white p-3 ${r.postponed ? "border-amber-300" : "border-neutral-200"}`}>
                    <div className="mb-1 flex items-center justify-between text-[10px] text-neutral-400">
                      <span>J{r.jornada}{r.postponed && <span className="ml-1 font-bold text-amber-600">· aprazado</span>}</span>
                      <span>{r.date || ""}</span>
                    </div>
                    <div className="mb-2 text-sm font-semibold">{th.n} <span className="text-neutral-400">vs</span> {ta.n}</div>
                    <div className="grid grid-cols-3 gap-2">
                      {[["c_home", "1"], ["c_draw", "X"], ["c_away", "2"]].map(([k, label]) => (
                        <div key={k}>
                          <label className="block text-[10px] uppercase text-neutral-400">{label}</label>
                          <input inputMode="decimal" value={r[k]} onChange={(e) => setCell(i, k, e.target.value)}
                            placeholder="—" className="w-full rounded-md border border-neutral-300 px-2 py-1.5 text-sm tabular-nums" />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            {msg && <p className="mt-3 text-sm font-medium" style={{ color: msg.startsWith("✓") ? "#1a8a4a" : "#c0392b" }}>{msg}</p>}
            <button onClick={saveOdds} disabled={busy}
              className="mt-4 w-full rounded-lg py-3 text-sm font-bold text-white disabled:opacity-50"
              style={{ backgroundColor: RED }}>{busy ? "Gardando…" : "Gardar e recalcular"}</button>

            {/* ---- Análise pre-game (2ª páxina do informe) ---- */}
            <div className="mt-6 border-t border-neutral-200 pt-4">
              <h3 className="mb-1 text-sm font-bold">Análise táctico (informe · 2ª páxina)</h3>
              <p className="mb-2 text-xs text-neutral-500">
                Escribe cada sección do teu análise do rival. Móstranse tal cual na 2ª páxina do
                informe, coa estética. Deixa en branco o que non queiras que apareza.
              </p>
              {!analysisLoaded && (
                <button onClick={loadAnalysis} className="tap mb-2 text-xs font-semibold text-neutral-600 underline">
                  Cargar análise gardada da xornada {jornada}
                </button>
              )}
              {(() => {
                const Field = ({ k, label, rows = 3 }) => (
                  <div className="mb-3">
                    <label className="mb-1 block text-[10px] font-bold uppercase text-neutral-500">{label}</label>
                    <textarea value={analysis[k]} onFocus={loadAnalysis}
                      onChange={(e) => setAnalysisField(k, e.target.value)} rows={rows}
                      className="w-full rounded-lg border border-neutral-300 px-2.5 py-2 text-xs leading-relaxed" />
                  </div>
                );
                return (
                  <>
                    <Field k="herida" label="A ferida do rival" rows={4} />
                    <div className="mb-1 text-[10px] font-bold uppercase text-neutral-500">Directrices innegociables</div>
                    <Field k="dir1" label="Directriz 1" rows={2} />
                    <Field k="dir2" label="Directriz 2" rows={2} />
                    <Field k="dir3" label="Directriz 3" rows={2} />
                    <div className="mb-1 text-[10px] font-bold uppercase text-neutral-500">Plan de partido</div>
                    <Field k="plan_con" label="Con balón" rows={3} />
                    <Field k="plan_sen" label="Sen balón" rows={3} />
                    <div className="mb-1 text-[10px] font-bold uppercase text-neutral-500">Matchups críticos</div>
                    <Field k="mu_vantaxe" label="Vantaxe" rows={3} />
                    <Field k="mu_risco" label="Risco" rows={3} />
                    <Field k="mu_desvantaxe" label="Desvantaxe" rows={3} />
                    <div className="mb-1 text-[10px] font-bold uppercase text-neutral-500">Momentum e alertas</div>
                    <Field k="mom1" label="Minutos 0-22" rows={2} />
                    <Field k="mom2" label="Minutos 23-45" rows={2} />
                    <Field k="mom3" label="Minutos 46-67" rows={2} />
                    <Field k="mom4" label="Minutos 68-90" rows={2} />
                    <Field k="conclusion" label="Conclusión" rows={3} />
                  </>
                );
              })()}
              <button onClick={saveAnalysis} disabled={analysisBusy}
                className="tap mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-800 py-2.5 text-sm font-bold text-white disabled:opacity-50">
                {analysisBusy ? "Gardando…" : "Gardar análise"}
              </button>
            </div>
          </>
        )}

        {/* ---- RESULTADOS: xestión partido a partido (aprazamentos incluídos) ---- */}
        {tab === "results" && (
          <>
            <h2 className="mb-1 text-sm font-bold">Resultados</h2>
            <p className="mb-3 text-xs text-neutral-500">
              Mete o resultado de cada partido cando se xogue, na orde que sexa. Se un se
              apraza, márcao como <b>aprazado</b> e metes o resultado cando toque. Nada
              depende de "pasar de xornada": cada partido é independente.
            </p>
            <button onClick={reloadApi} disabled={busy}
              className="tap mb-4 w-full rounded-lg border border-neutral-300 py-2.5 text-sm font-semibold text-neutral-700 disabled:opacity-50">
              {busy ? "Actualizando…" : "↻ Probar actualización automática (API)"}
            </button>
            {msg && <p className="mb-3 text-sm font-medium" style={{ color: msg.startsWith("✓") ? "#1a8a4a" : msg.startsWith("⚠") ? "#c99700" : "#c0392b" }}>{msg}</p>}

            {matches === null ? <Loading text={t.loading} /> : (
              <>
                <h3 className="mb-2 text-xs font-bold uppercase text-neutral-500">
                  Pendentes {matches.counts?.pending ? `(${matches.counts.pending})` : ""}
                </h3>
                <div className="space-y-2">
                  {matches.pending.map((m) => {
                    const k = `${m.jornada}|${m.home}|${m.away}`;
                    const inp = scoreInputs[k] || {};
                    return (
                      <div key={k} className="rounded-lg border border-neutral-200 bg-white p-2.5">
                        <div className="mb-1.5 flex items-center justify-between text-[10px] text-neutral-400">
                          <span>J{m.jornada}</span><span>{m.date || ""}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="flex-1 truncate text-right text-sm font-medium">{m.home}</span>
                          <input inputMode="numeric" value={inp.hg ?? ""} onChange={(e) => setScore(m, "hg", e.target.value)}
                            className="w-9 rounded border border-neutral-300 py-1 text-center text-sm tabular-nums" />
                          <span className="text-neutral-300">-</span>
                          <input inputMode="numeric" value={inp.ag ?? ""} onChange={(e) => setScore(m, "ag", e.target.value)}
                            className="w-9 rounded border border-neutral-300 py-1 text-center text-sm tabular-nums" />
                          <span className="flex-1 truncate text-sm font-medium">{m.away}</span>
                        </div>
                        <div className="mt-2 flex gap-2">
                          <button onClick={() => saveResult(m, "played")} disabled={busy}
                            className="tap flex-1 rounded py-1.5 text-xs font-bold text-white disabled:opacity-50" style={{ backgroundColor: RED }}>
                            Gardar resultado
                          </button>
                          <button onClick={() => saveResult(m, "postponed")} disabled={busy}
                            className="tap rounded border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-600 disabled:opacity-50">
                            Aprazar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {matches.postponed?.length > 0 && (
                  <>
                    <h3 className="mb-2 mt-5 text-xs font-bold uppercase" style={{ color: "#c99700" }}>
                      Aprazados ({matches.postponed.length})
                    </h3>
                    <div className="space-y-2">
                      {matches.postponed.map((m) => {
                        const k = `${m.jornada}|${m.home}|${m.away}`;
                        const inp = scoreInputs[k] || {};
                        return (
                          <div key={k} className="rounded-lg border border-amber-200 bg-amber-50 p-2.5">
                            <div className="mb-1.5 text-[10px] text-amber-700">J{m.jornada} · aprazado</div>
                            <div className="flex items-center gap-2">
                              <span className="flex-1 truncate text-right text-sm font-medium">{m.home}</span>
                              <input inputMode="numeric" value={inp.hg ?? ""} onChange={(e) => setScore(m, "hg", e.target.value)}
                                className="w-9 rounded border border-neutral-300 py-1 text-center text-sm tabular-nums" />
                              <span className="text-neutral-300">-</span>
                              <input inputMode="numeric" value={inp.ag ?? ""} onChange={(e) => setScore(m, "ag", e.target.value)}
                                className="w-9 rounded border border-neutral-300 py-1 text-center text-sm tabular-nums" />
                              <span className="flex-1 truncate text-sm font-medium">{m.away}</span>
                            </div>
                            <button onClick={() => saveResult(m, "played")} disabled={busy}
                              className="tap mt-2 w-full rounded py-1.5 text-xs font-bold text-white disabled:opacity-50" style={{ backgroundColor: RED }}>
                              Xa se xogou · gardar resultado
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                {matches.played?.length > 0 && (
                  <>
                    <h3 className="mb-2 mt-5 text-xs font-bold uppercase text-neutral-500">Xogados recentes</h3>
                    <div className="space-y-1">
                      {matches.played.slice().reverse().map((m) => {
                        const k = `${m.jornada}|${m.home}|${m.away}`;
                        return (
                          <div key={k} className="flex items-center justify-between rounded bg-neutral-50 px-2.5 py-1.5 text-xs">
                            <span className="truncate">J{m.jornada} · {m.home} <b>{m.hg}-{m.ag}</b> {m.away}</span>
                            <button onClick={() => saveResult(m, "pending")} disabled={busy}
                              className="tap ml-2 shrink-0 text-[11px] text-neutral-400">Desfacer</button>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </>
            )}
          </>
        )}

        {/* ---- PLANTEL: editar apodo, dorsal, posición, nota + fichaxes ---- */}
        {tab === "squad" && (
          <>
            <h2 className="mb-1 text-sm font-bold">Plantel</h2>
            <p className="mb-3 text-xs text-neutral-500">
              O nome de Sofascore é a referencia interna. Podes poñer un apodo (o que se ve no
              frontend), dorsal, demarcación e unha frase curta; engadir fichaxes; ou eliminar
              xogadores. Se unha nota non enlaza, copia o "Nome en Sofascore" no campo do xogador.
            </p>
            {unmatched.length > 0 && (
              <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs">
                <div className="mb-1 font-bold text-amber-700">Notas sen asignar ({unmatched.length}):</div>
                <div className="text-amber-800">
                  {unmatched.join(" · ")}
                </div>
                <div className="mt-1 text-[10px] text-amber-600">Copia un destes nomes no campo "Nome en Sofascore" do xogador correspondente.</div>
              </div>
            )}
            <div className="space-y-2">
              {squad.map((p, i) => (
                <div key={p.name} className="rounded-lg border border-neutral-200 bg-white p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs text-neutral-400">{p.name}{p.signing && <span className="ml-1 rounded bg-amber-100 px-1 text-[9px] font-bold text-amber-700">FICHAXE</span>}</span>
                    {p.oRating != null && <span className="text-xs font-bold tabular-nums">{p.oRating.toFixed(1)}</span>}
                  </div>
                  <div className="grid grid-cols-[1fr_54px_70px] gap-2">
                    <input value={p.nick} onChange={(e) => setSquadCell(i, "nick", e.target.value)}
                      placeholder="Apodo (frontend)" className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm" />
                    <input inputMode="numeric" value={p.dorsal} onChange={(e) => setSquadCell(i, "dorsal", e.target.value)}
                      placeholder="Nº" className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm tabular-nums" />
                    <select value={p.pos} onChange={(e) => setSquadCell(i, "pos", e.target.value)}
                      className="rounded-md border border-neutral-300 px-1 py-1.5 text-sm">
                      {["GK", "DEF", "MED", "DEL"].map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                  <input value={p.note} onChange={(e) => setSquadCell(i, "note", e.target.value)}
                    placeholder="Frase ou adxectivo curto (opcional)" className="mt-2 w-full rounded-md border border-neutral-300 px-2 py-1.5 text-xs" />
                  <div className="mt-2 flex items-center gap-2">
                    <input value={p.alias || ""} onChange={(e) => setSquadCell(i, "alias", e.target.value)}
                      placeholder="Nome en Sofascore (se non enlaza a nota)" className="flex-1 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1.5 text-xs" />
                    <span className="shrink-0 text-[10px]" style={{ color: p.oRating != null ? "#1a8a4a" : "#c0392b" }}>
                      {p.oRating != null ? "✓ enlaza" : "✗ sen nota"}
                    </span>
                  </div>
                  <button onClick={() => removeSigning(p.name)} className="mt-2 text-[11px] text-red-500">
                    {p.signing ? "Borrar fichaxe" : "Eliminar da plantilla"}
                  </button>
                </div>
              ))}
            </div>

            {/* engadir fichaxe */}
            <div className="mt-4 rounded-lg border border-dashed border-neutral-300 bg-white p-3">
              <h3 className="mb-2 text-xs font-bold uppercase text-neutral-500">Engadir fichaxe / obxectivo</h3>
              <div className="grid grid-cols-[1fr_54px_70px] gap-2">
                <input value={newSigning.name} onChange={(e) => setNewSigning((s) => ({ ...s, name: e.target.value }))}
                  placeholder="Nome (Sofascore)" className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm" />
                <input inputMode="numeric" value={newSigning.dorsal} onChange={(e) => setNewSigning((s) => ({ ...s, dorsal: e.target.value }))}
                  placeholder="Nº" className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm tabular-nums" />
                <select value={newSigning.pos} onChange={(e) => setNewSigning((s) => ({ ...s, pos: e.target.value }))}
                  className="rounded-md border border-neutral-300 px-1 py-1.5 text-sm">
                  {["GK", "DEF", "MED", "DEL"].map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <input value={newSigning.nick} onChange={(e) => setNewSigning((s) => ({ ...s, nick: e.target.value }))}
                placeholder="Apodo (opcional)" className="mt-2 w-full rounded-md border border-neutral-300 px-2 py-1.5 text-sm" />
              <input value={newSigning.note} onChange={(e) => setNewSigning((s) => ({ ...s, note: e.target.value }))}
                placeholder="Frase ou adxectivo (opcional)" className="mt-2 w-full rounded-md border border-neutral-300 px-2 py-1.5 text-xs" />
              <button onClick={addSigning} disabled={busy}
                className="mt-3 w-full rounded-lg border border-neutral-800 bg-neutral-800 py-2 text-sm font-bold text-white disabled:opacity-50">
                + Engadir
              </button>
            </div>

            {msg && <p className="mt-3 text-sm font-medium" style={{ color: msg.startsWith("✓") ? "#1a8a4a" : "#c0392b" }}>{msg}</p>}
            <button onClick={saveSquad} disabled={busy}
              className="mt-4 w-full rounded-lg py-3 text-sm font-bold text-white disabled:opacity-50"
              style={{ backgroundColor: RED }}>{busy ? "Gardando…" : "Gardar cambios do plantel"}</button>
          </>
        )}

        {/* ---- AXUSTES ---- */}
        {tab === "settings" && (
          <>
            <h2 className="mb-1 text-sm font-bold">Axustes</h2>
            <p className="mb-4 text-xs text-neutral-500">
              Actualiza os resultados dos partidos desde a API-Football. Faino os días de xornada
              para ver a clasificación actualizada.
            </p>
            <button onClick={reload} disabled={busy}
              className="w-full rounded-lg border border-neutral-300 bg-white py-3 text-sm font-semibold text-neutral-700 hover:bg-neutral-100 disabled:opacity-50">
              {busy ? "…" : "↻ Actualizar resultados desde a API"}
            </button>
            {msg && <p className="mt-3 text-sm font-medium" style={{ color: msg.startsWith("✓") ? "#1a8a4a" : "#c0392b" }}>{msg}</p>}
          </>
        )}
      </div>
    </div>
  );
}

/* --- mapa nome do backend → slug/cor do noso catálogo T --------------------
   O backend devolve nomes canónicos; buscamos o slug para pintar escudos/cor. */
const NAME_TO_KEY = Object.fromEntries(Object.entries(T).map(([k, v]) => [v.n, k]));

/* oPts − puntos: en gris mentres estea dentro do que move a sorte. */
const deltaCor = (d, ruido = 3) => (d > ruido ? "#1a8a4a" : d < -ruido ? "#c0392b" : "#737373");

function adaptStandings(apiRows) {
  // Converte a resposta de /api/standings ao formato que usa a táboa.
  return apiRows.map((r) => {
    const k = NAME_TO_KEY[r.team] || r.slug;
    const meta = T[k] || { n: r.team, c: "#888", s: (r.team || "?").slice(0, 3).toUpperCase() };
    return {
      k, ...meta,
      pld: r.pld, w: r.w, d: r.d, l: r.l, gf: r.gf, ga: r.ga, gd: r.gd, pts: r.pts,
      opts: r.oPts ?? 0, ruido: r.ruido ?? 3,
      F: (r.form || []).slice(-5),
      udo: r.team === "UD Ourense",
      // probabilidades énchense despois desde /api/probs
      pC: 0, pP: 0, pR: 0,
    };
  });
}

/* ======================================================== FICHA EQUIPO ==== */
/* Plantel dun equipo con notas. Tocar un xogador abre a mesma ficha que na Plantilla. */
function TeamPlayers({ t, slug }) {
  const [d, setD] = useState(null);
  const [sort, setSort] = useState("nota");
  const [sel, setSel] = useState(null);
  useEffect(() => {
    let alive = true;
    setD(null); setSel(null);
    api.teamPlayers(slug).then((x) => alive && setD(x)).catch(() => alive && setD({ players: [] }));
    return () => { alive = false; };
  }, [slug]);
  const POS = { G: "POR", D: "DEF", M: "MED", F: "DEL" };
  const val = {
    nota: (p) => p.nota - (p.provisional ? 100 : 0),
    achega: (p) => p.achega ?? -99,
    mins: (p) => p.mins,
  }[sort];
  const list = d ? [...d.players].sort((a, b) => val(b) - val(a) || (b.achega ?? -99) - (a.achega ?? -99)) : [];
  const th = (k, label, cls = "") => (
    <th className={`p-0 text-right font-medium ${cls}`} aria-sort={sort === k ? "descending" : "none"}>
      <button onClick={() => setSort(k)} className={`w-full px-1 py-2 text-right ${sort === k ? "font-bold text-neutral-900" : "text-neutral-500"}`}>{label}{sort === k ? " ↓" : ""}</button>
    </th>
  );
  return (
    <section className="mt-4 rounded-lg border border-neutral-200 bg-white p-4">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="text-xs font-bold uppercase tracking-wide text-neutral-500">{t.tpPlayers}</h3>
        {d?.avg != null && <span className="text-xs text-neutral-500">{t.tpAvg}: <b className="tabular-nums text-neutral-900">{d.avg.toFixed(1)}</b> · {d.matches} {t.pdGames}</span>}
      </div>
      {!d ? <Loading text={t.loading} /> : !list.length ? (
        <p className="py-6 text-center text-sm text-neutral-500">{t.tpNoRatings}</p>
      ) : (
        <>
          <table className="w-full table-fixed text-xs">
            <thead><tr className="border-b border-neutral-200">
              <th className="px-1 py-2 text-left font-medium text-neutral-500">{t.tpPlayer}</th>
              {th("mins", t.pdMin, "w-11")}{th("achega", t.contrib, "w-16")}{th("nota", t.sortRating, "w-14")}
            </tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.key} onClick={() => setSel(p)} className="cursor-pointer border-b border-neutral-100 hover:bg-neutral-50">
                  <td className="px-1 py-2.5">
                    <button className="flex w-full items-center gap-2 text-left">
                      <span className="w-8 shrink-0 text-[10px] font-bold text-neutral-500">{POS[p.pos] || p.pos}</span>
                      <span className="min-w-0 font-semibold leading-tight">{p.name}</span>
                    </button>
                  </td>
                  <td className="px-1 text-right tabular-nums text-neutral-600">{p.mins}</td>
                  <td className="px-1 text-right tabular-nums text-neutral-600">{signed(p.achega)}</td>
                  <td className="px-1 text-right">
                    <span className="inline-grid h-7 w-9 place-items-center rounded-md font-black tabular-nums text-white" title={p.provisional ? t.provisional : undefined}
                      style={{ backgroundColor: ratingColor(p.nota), outline: p.provisional ? "1.5px dashed #a3a3a3" : "none", outlineOffset: 1 }}>{p.nota.toFixed(1)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[11px] text-neutral-500">{t.ratingHelp}</p>
        </>
      )}
      {sel && <PlayerDetail t={t} team={slug} name={sel.key} title={sel.name} onClose={() => setSel(null)} />}
    </section>
  );
}

function TeamProfile({ t, slug, onBack, backLabel }) {
  const [d, setD] = useState(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      try { const x = await api.teamProfile(slug); if (alive) setD(x); }
      catch { if (alive) setD({ error: true }); }
    })();
    return () => { alive = false; };
  }, [slug]);

  const meta = (name, s) => {
    const k = NAME_TO_KEY[name] || s;
    return T[k] ? { ...T[k], k } : { n: name, c: "#888", s: (name || "?").slice(0, 3).toUpperCase(), k: s };
  };
  const back = (
    <button onClick={onBack} className="mb-4 text-xs font-semibold text-neutral-500 hover:text-neutral-900">{backLabel || t.tpBack}</button>
  );
  if (!d) return <div>{back}<div className="rounded-lg border border-neutral-200 bg-white p-8 text-center text-neutral-400">···</div></div>;
  if (d.error) return <div>{back}<div className="rounded-lg border border-neutral-200 bg-white p-8 text-center text-neutral-400">—</div></div>;

  const team = meta(d.team, d.slug);
  const played = d.fixtures.filter((f) => f.played);
  const upcoming = d.fixtures.filter((f) => !f.played).sort((a, b) => (a.late || false) - (b.late || false) || a.jornada - b.jornada);
  const oDelta = +(d.oPts - d.pts).toFixed(1);

  return (
    <div>
      {back}
      {/* cabeceira */}
      <div className="mb-4 flex items-center gap-4 rounded-xl border border-neutral-200 bg-white p-5" style={team.udo ? { borderColor: RED } : undefined}>
        <Crest team={team} size={64} />
        <div className="flex-1">
          <h1 className="text-2xl font-black tracking-tight" style={team.udo ? { color: RED } : undefined}>{d.team}</h1>
          <div className="mt-1 flex items-center gap-3 text-sm text-neutral-500">
            <span className="font-bold text-neutral-900">{d.pos}º</span>
            <span>{d.pts} {t.pts}</span>
            <FormDots form={d.form} />
          </div>
        </div>
      </div>

      {/* resumo en números */}
      <div className="mb-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
        {[[t.pld, d.pld], [t.pts, d.pts], ["GF", d.gf], ["GC", d.ga], [t.gd, d.gd > 0 ? `+${d.gd}` : d.gd], ["oPts", d.oPts]].map(([label, val]) => (
          <div key={label} className="rounded-lg border border-neutral-200 bg-white p-3 text-center">
            <div className="text-lg font-black tabular-nums">{val}</div>
            <div className="text-[10px] uppercase tracking-wide text-neutral-400">{label}</div>
          </div>
        ))}
      </div>

      {/* oPts vs pts */}
      <div className="mb-4 rounded-md bg-white px-3 py-2 text-sm font-semibold ring-1 ring-neutral-200" style={{ color: deltaCor(oDelta, d.ruido) }}>
        {t.deserves} {Math.abs(oDelta).toFixed(1)} {oDelta > 0 ? t.morePts : t.lessPts} <span className="font-normal text-neutral-500">(oPts {d.oPts} {t.vs} {d.pts} {t.pts})</span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* próximo partido */}
        {d.next && (
          <section className="rounded-lg border border-neutral-200 bg-white p-4">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-neutral-500">{t.tpNext} · {t.tpJ}{d.next.jornada}</h3>
            <div className="mb-3 flex items-center justify-center gap-3">
              {(() => { const h = meta(d.next.home, d.next.home_slug), a = meta(d.next.away, d.next.away_slug); return (<>
                <div className="flex flex-col items-center gap-1"><Crest team={h} size={34} /><span className="text-[11px]" style={h.udo ? { color: RED } : undefined}>{h.n}</span></div>
                <div className="text-center"><div className="text-xl font-black tabular-nums">{d.next.likely_score[0]}-{d.next.likely_score[1]}</div><div className="text-[9px] uppercase text-neutral-400">{t.mdOGoals}</div>
                  <div className="mt-1 flex justify-center"><SignoChip v={d.next.likely_1x2} home={h} away={a} t={t} /></div>
                </div>
                <div className="flex flex-col items-center gap-1"><Crest team={a} size={34} /><span className="text-[11px]" style={a.udo ? { color: RED } : undefined}>{a.n}</span></div>
              </>); })()}
            </div>
            <Bar1X2 vs={[d.next.p_win, d.next.p_draw, d.next.p_loss]} labels={[t.tpWin, t.tpDraw, t.tpLoss]} />
            <div className="mt-1 text-center text-[10px] text-neutral-400">{d.next.is_home ? t.tpHome : t.tpAway} · {dataCurta(d.next.date, t.lang)} · oGoals {d.next.oGoals_home} – {d.next.oGoals_away}</div>
          </section>
        )}

        {/* calendario */}
        <section className="rounded-lg border border-neutral-200 bg-white p-4">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-neutral-500">{t.tpCalendar}</h3>
          <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
            {played.map((f, i) => {
              const rv = meta(f.rival, f.rival_slug);
              const col = f.result === "W" ? "#1a8a4a" : f.result === "L" ? "#c0392b" : "#9a9a9a";
              return (
                <div key={`p${i}`} className="flex items-center gap-2 rounded px-2 py-1 text-xs">
                  <span className="w-6 text-neutral-400 tabular-nums">{t.tpJ}{f.jornada}</span>
                  <span className="w-8 text-[9px] uppercase text-neutral-400">{f.is_home ? t.tpHome : t.tpAway}</span>
                  <Crest team={rv} size={16} />
                  <span className="flex-1 truncate text-neutral-700">{rv.n}</span>
                  <span className="font-bold tabular-nums">{f.gf}-{f.ga}</span>
                  <span className="grid h-4 w-4 place-items-center rounded-full text-[9px] font-bold text-white" style={{ backgroundColor: col }}>{t.res[f.result]}</span>
                </div>
              );
            })}
            {upcoming.map((f, i) => {
              const rv = meta(f.rival, f.rival_slug);
              return (
                <div key={`u${i}`} className="flex items-center gap-2 rounded px-2 py-1 text-xs opacity-70">
                  <span className="w-6 text-neutral-400 tabular-nums">{t.tpJ}{f.jornada}</span>
                  <span className="w-8 text-[9px] uppercase text-neutral-400">{f.is_home ? t.tpHome : t.tpAway}</span>
                  <Crest team={rv} size={16} />
                  <span className="flex-1 truncate text-neutral-600">{rv.n}</span>
                  <span className="text-[10px] text-neutral-400">{f.late ? t.late : dataCurta(f.date, t.lang)}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* perfil de estilo */}
      {d.style && d.style.played > 0 && (
        <section className="mt-4 rounded-lg border border-neutral-200 bg-white p-4">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-neutral-500">{t.tpStyle}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {[[t.tpOffense, d.style.offense, "#c0392b"], [t.tpDefense, d.style.defense, "#2f6fd0"], [t.tpHomePerf, d.style.home, "#1a8a4a"], [t.tpAwayPerf, d.style.away, "#e0a500"]].map(([label, val, col]) => (
              <div key={label}>
                <div className="mb-0.5 flex justify-between text-xs"><span className="text-neutral-600">{label}</span><span className="font-bold tabular-nums">{val}</span></div>
                <div className="h-2.5 w-full overflow-hidden rounded bg-neutral-200"><div className="h-full rounded" style={{ width: `${val}%`, backgroundColor: col }} /></div>
              </div>
            ))}
          </div>
          {d.style_note && (
            <div className="mt-3 rounded-md bg-neutral-50 p-3 text-xs text-neutral-600">
              <span className="font-semibold">{t.tpStyleNote}: </span>{d.style_note}
            </div>
          )}
        </section>
      )}

      <TeamPlayers t={t} slug={slug} />

      {/* ---- Rendemento xG (capa de análise; só se hai estatísticas metidas) ---- */}
      {d.xg && (
        <section className="mt-5 rounded-lg border border-neutral-200 bg-white p-4">
          <h3 className="mb-1 text-sm font-bold">{t.tpXgTitle}</h3>
          <p className="mb-3 text-[11px] text-neutral-400">{d.xg.stats.matches} {t.tpXgMatches}</p>

          {/* barras goles vs xG */}
          {[["af", d.xg.stats.gf, d.xg.stats.xgf, d.xg.stats.off_diff],
            ["co", d.xg.stats.ga, d.xg.stats.xga, d.xg.stats.def_diff]].map(([kind, goals, xg, diff]) => {
            const max = Math.max(goals, xg, 1);
            const isOff = kind === "af";
            // para ofensiva: diff+ é bo; para defensiva: diff+ é bo tamén (concede menos)
            const good = diff >= 0;
            return (
              <div key={kind} className="mb-3">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-600">{isOff ? t.tpXgFor : t.tpXgAgainst}</span>
                  <span className="tabular-nums font-bold" style={{ color: good ? "#1a8a4a" : "#c0392b" }}>
                    {diff > 0 ? "+" : ""}{diff}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-16 text-[10px] text-neutral-400">{t.tpXgGoals}</span>
                    <div className="h-2.5 flex-1 rounded bg-neutral-100">
                      <div className="h-full rounded" style={{ width: `${(goals / max) * 100}%`, backgroundColor: RED }} />
                    </div>
                    <span className="w-7 text-right text-[10px] tabular-nums font-semibold">{goals}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-16 text-[10px] text-neutral-400">xG</span>
                    <div className="h-2.5 flex-1 rounded bg-neutral-100">
                      <div className="h-full rounded bg-neutral-400" style={{ width: `${(xg / max) * 100}%` }} />
                    </div>
                    <span className="w-7 text-right text-[10px] tabular-nums font-semibold">{xg}</span>
                  </div>
                </div>
              </div>
            );
          })}

          {/* análise textual: Gemini se hai, se non as etiquetas por umbrais */}
          <div className="mt-3 rounded-md bg-neutral-50 p-3 text-xs leading-relaxed text-neutral-700">
            {d.xg.analysis && t.lang === "gl"
              ? d.xg.analysis
              : ((t.lang === "es" && d.xg.insights_es) || d.xg.insights || []).map((s, i) => <p key={i} className={i > 0 ? "mt-1.5" : ""}>{s}</p>)}
          </div>
        </section>
      )}
    </div>
  );
}


/* ============================================================= ANÁLISE ==== */
function Analysis({ t, onTeamClick }) {
  const [tab, setTab] = useState("merited");
  const tabs = [["merited", t.anMerited], ["projection", t.anProjection], ["objectives", t.anObjectives], ["compare", t.anCompare]];
  return (
    <div>
      <SectionHead title={t.nav.analysis} sub={t.season} />
      <div className="mb-4 inline-flex flex-wrap gap-1 rounded-lg border border-neutral-200 bg-white p-1">
        {tabs.map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${tab === k ? "text-white" : "text-neutral-600 hover:text-neutral-900"}`}
            style={tab === k ? { backgroundColor: RED } : undefined}>{label}</button>
        ))}
      </div>
      {tab === "merited" && <MeritedTable t={t} onTeamClick={onTeamClick} />}
      {tab === "projection" && <Projection t={t} onTeamClick={onTeamClick} />}
      {tab === "objectives" && <Objectives t={t} />}
      {tab === "compare" && <Compare t={t} />}
    </div>
  );
}

const anMeta = (team, slug) => {
  const k = NAME_TO_KEY[team] || slug;
  return T[k] ? { ...T[k], k } : { n: team, c: "#888", s: (team || "?").slice(0, 3).toUpperCase(), k: slug };
};

/* Idea 4 — Táboa merecida */
function MeritedTable({ t, onTeamClick }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { let a = true; (async () => { try { const r = await api.merited(); if (a) setRows(r); } catch { if (a) setRows([]); } })(); return () => { a = false; }; }, []);
  if (!rows) return <Loading text={t.loading} />;
  return (
    <div>
      <p className="mb-3 text-xs text-neutral-500">{t.anMeritedSub}</p>
      <div className="scroll-x rounded-lg border border-neutral-200 bg-white">
        <table className="w-full min-w-[420px] text-sm">
          <thead className="bg-neutral-100 text-xs uppercase text-neutral-500">
            <tr><th className="px-2 py-2.5">{t.anMeritedPos}</th><th className="px-3 py-2.5 text-left">{t.team}</th><th className="px-2 py-2.5">oPts</th><th className="px-2 py-2.5">{t.pts}</th><th className="px-2 py-2.5">{t.anRealPos}</th><th className="px-2 py-2.5">Δ</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const m = anMeta(r.team, r.slug);
              return (
                <tr key={r.slug} onClick={() => onTeamClick && onTeamClick(m.k)} className="tap cursor-pointer border-t border-neutral-100 hover:bg-neutral-50" style={m.udo ? { backgroundColor: "#fdecec" } : undefined}>
                  <td className="px-2 py-2 text-center font-bold tabular-nums">{r.meritedPos}</td>
                  <td className="px-3 py-2"><div className="flex items-center gap-2"><Crest team={m} size={18} /><span className={m.udo ? "font-bold" : ""} style={m.udo ? { color: RED } : undefined}>{m.n}</span></div></td>
                  <td className="px-2 py-2 text-center font-bold tabular-nums">{r.oPts}</td>
                  <td className="px-2 py-2 text-center tabular-nums text-neutral-500">{r.pts}</td>
                  <td className="px-2 py-2 text-center tabular-nums text-neutral-400">{r.realPos}º</td>
                  <td className="px-2 py-2 text-center font-medium tabular-nums" style={{ color: r.delta > 0 ? "#1a8a4a" : r.delta < 0 ? "#c0392b" : "#9a9a9a" }}>{r.delta > 0 ? `+${r.delta}` : r.delta}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* Idea 10 — Proxección (posición media + rango) */
function Projection({ t, onTeamClick }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { let a = true; (async () => { try { const r = await api.probs(); if (a) setRows([...r].sort((x, y) => x.avgPos - y.avgPos)); } catch { if (a) setRows([]); } })(); return () => { a = false; }; }, []);
  if (!rows) return <Loading text={t.loading} />;
  return (
    <div>
      <p className="mb-3 text-xs text-neutral-500">{t.anProjSub}</p>
      <div className="space-y-1.5">
        {rows.map((r) => {
          const m = anMeta(r.team, r.slug);
          const lo = Math.min(r.posBest, r.posWorst), hi = Math.max(r.posBest, r.posWorst);
          const leftPct = ((lo - 1) / 19) * 100, widthPct = ((hi - lo) / 19) * 100;
          const avgPct = ((r.avgPos - 1) / 19) * 100;
          return (
            <div key={r.slug} onClick={() => onTeamClick && onTeamClick(m.k)} className="tap grid cursor-pointer grid-cols-[130px_1fr_54px] items-center gap-2 rounded px-2 py-1 hover:bg-neutral-50" style={m.udo ? { backgroundColor: "#fdecec" } : undefined}>
              <div className="flex items-center gap-2"><Crest team={m} size={18} /><span className={`truncate text-xs ${m.udo ? "font-bold" : "text-neutral-700"}`} style={m.udo ? { color: RED } : undefined}>{m.n}</span></div>
              <div className="relative h-5">
                <div className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full" style={{ left: `${leftPct}%`, width: `${Math.max(2, widthPct)}%`, backgroundColor: m.udo ? "#f4b8b8" : "#d4d4d4" }} />
                <div className="absolute top-1/2 h-4 w-1 -translate-y-1/2 rounded" style={{ left: `${avgPct}%`, backgroundColor: m.udo ? RED : "#555" }} />
              </div>
              <span className="text-right text-xs tabular-nums text-neutral-500">{lo}º-{hi}º</span>
            </div>
          );
        })}
      </div>
      <div className="mt-2 text-[10px] text-neutral-400">{t.anRange} P10-P90 · {t.anAvgPos} = liña</div>
    </div>
  );
}

/* Idea 12 — Qué precisa a UDO */
function Objectives({ t }) {
  const [d, setD] = useState(null);
  useEffect(() => { let a = true; (async () => { try { const r = await api.objectives("UD Ourense"); if (a) setD(r); } catch { if (a) setD({ err: true }); } })(); return () => { a = false; }; }, []);
  if (!d) return <Loading text={t.loading} />;
  if (d.err) return <div className="rounded-lg border border-neutral-200 bg-white p-8 text-center text-neutral-400">—</div>;
  const goals = [[t.anChampion, d.champion, "#1a8a4a"], [t.anPlayoffG, d.playoff, "#e0a500"], [t.anSafety, d.safety, "#5e4c5e"]];
  return (
    <div>
      <p className="mb-3 text-xs text-neutral-500">{t.anObjSub}</p>
      <div className="mb-3 rounded-lg border border-neutral-200 bg-white p-3 text-sm">
        <span className="font-bold" style={{ color: RED }}>UD Ourense</span> · {d.current_pts} {t.anPts} · {d.remaining} {t.gamesLeft}{d.current_ppg != null ? ` · ${t.ppgNow} ${d.current_ppg.toFixed(2)} ${t.ppg}` : ""}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {goals.map(([label, g, col]) => (
          <div key={label} className="rounded-lg border border-neutral-200 bg-white p-4 text-center">
            <div className="text-xs font-bold uppercase tracking-wide" style={{ color: col }}>{label}</div>
            <div className="mt-2 text-3xl font-black tabular-nums">{g.need}</div>
            <div className="text-[10px] uppercase text-neutral-500">{t.anNeed} ({t.anThreshold} ~{g.threshold})</div>
            <div className="mt-1.5 text-xs font-semibold" style={{ color: g.reachable ? "#525252" : "#c0392b" }}>
              {!g.reachable ? t.notPossible : g.need > 0 && g.ppg != null ? `${g.ppg.toFixed(2)} ${t.ppg}` : "✓"}</div>
          </div>
        ))}
      </div>

      {/* Estatísticas do modelo + gráfica de probabilidades */}
      {d.model && (
        <div className="mt-5 rounded-lg border border-neutral-200 bg-white p-4">
          <div className="mb-1 text-xs font-bold uppercase tracking-wide text-neutral-500">
            {t.anModelTitle}
          </div>
          <p className="mb-3 text-xs text-neutral-400">
            {t.anModelSub}
          </p>

          {/* posición proxectada */}
          <div className="mb-4 flex items-baseline gap-2">
            <span className="text-3xl font-black tabular-nums">{d.model.proj_pos}º</span>
            <span className="text-xs text-neutral-400">
              {t.anProjPos} · {t.anRange.toLowerCase()} {d.model.pos_best}º–{d.model.pos_worst}º
            </span>
          </div>

          {/* gráfica de barras de probabilidades */}
          <div className="space-y-2.5">
            {[
              [t.anChampion, d.model.p_champion, "#1a8a4a"],
              [t.anPlayoffG, d.model.p_playoff, "#e0a500"],
              [t.anSafety, d.model.p_safety, "#5e4c5e"],
            ].map(([label, pct, col]) => (
              <div key={label}>
                <div className="mb-0.5 flex justify-between text-[11px]">
                  <span className="font-semibold uppercase text-neutral-500">{label}</span>
                  <span className="font-black tabular-nums" style={{ color: col }}>{pct}%</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-neutral-100">
                  <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: col }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* Idea 14 — Comparador de dous equipos */
function Compare({ t }) {
  const teams = Object.entries(T).map(([k, v]) => ({ k, n: v.n })).sort((a, b) => a.n.localeCompare(b.n));
  const [s1, setS1] = useState("ourense");
  const [s2, setS2] = useState("ponferradina");
  const [d1, setD1] = useState(null);
  const [d2, setD2] = useState(null);
  useEffect(() => { let a = true; (async () => { try { const x = await api.teamProfile(s1); if (a) setD1(x); } catch { if (a) setD1(null); } })(); return () => { a = false; }; }, [s1]);
  useEffect(() => { let a = true; (async () => { try { const x = await api.teamProfile(s2); if (a) setD2(x); } catch { if (a) setD2(null); } })(); return () => { a = false; }; }, [s2]);

  const sel = (val, setter, exclude) => (
    <select value={val} onChange={(e) => setter(e.target.value)} className="w-full rounded-md border border-neutral-200 bg-white px-2 py-1.5 text-sm">
      {teams.filter((tm) => tm.k !== exclude).map((tm) => <option key={tm.k} value={tm.k}>{tm.n}</option>)}
    </select>
  );
  // mellor: 1 se gaña o maior, −1 se gaña o menor. Empate: ningún resaltado
  const rowM = (label, a, b, mellor = 1, fmt = (v) => v) => {
    const w = a == null || b == null ? 0 : Math.sign(a - b) * mellor;
    return (
      <div className="grid grid-cols-3 items-center border-t border-neutral-100 py-1.5 text-sm">
        <span className="text-left font-bold tabular-nums" style={w > 0 ? { color: RED } : undefined}>{a == null ? "–" : fmt(a)}</span>
        <span className="text-center text-[10px] uppercase text-neutral-500">{label}</span>
        <span className="text-right font-bold tabular-nums" style={w < 0 ? { color: RED } : undefined}>{b == null ? "–" : fmt(b)}</span>
      </div>
    );
  };
  const xg = (d, k) => d.xg?.stats?.[k];
  return (
    <div>
      <p className="mb-3 text-xs text-neutral-500">{t.anCompareSub}</p>
      <div className="mb-3 grid grid-cols-2 gap-3">{sel(s1, setS1, s2)}{sel(s2, setS2, s1)}</div>
      {(!d1 || !d2) ? <Loading text={t.loading} /> : (
        <div className="rounded-lg border border-neutral-200 bg-white p-4">
          <div className="mb-2 grid grid-cols-3 items-center">
            <div className="flex justify-start"><Crest team={anMeta(d1.team, d1.slug)} size={40} /></div>
            <span className="text-center text-[10px] uppercase text-neutral-400">vs</span>
            <div className="flex justify-end"><Crest team={anMeta(d2.team, d2.slug)} size={40} /></div>
          </div>
          {rowM(t.pos, d1.pos, d2.pos, -1, (v) => `${v}º`)}
          {rowM(t.pts, d1.pts, d2.pts)}
          {rowM("oPts", d1.oPts, d2.oPts)}
          {rowM(t.gf, d1.gf, d2.gf)}
          {rowM(t.ga, d1.ga, d2.ga, -1)}
          {rowM(t.gd, d1.gd, d2.gd)}
          {rowM(`xG ${t.tpXgForShort}`, xg(d1, "xgf"), xg(d2, "xgf"))}
          {rowM(`xG ${t.tpXgAgainstShort}`, xg(d1, "xga"), xg(d2, "xga"), -1)}
          {rowM("% balón", xg(d1, "possession_avg"), xg(d2, "possession_avg"), 1, (v) => `${v}%`)}
          <div className="grid grid-cols-3 items-center border-t border-neutral-100 pt-2"><div className="flex"><FormDots form={d1.form} /></div><span className="text-center text-[10px] uppercase text-neutral-500">{t.form}</span><div className="flex justify-end"><FormDots form={d2.form} /></div></div>
        </div>
      )}
    </div>
  );
}

/* =========================================================== DASHBOARD ==== */
function Dashboard({ t, onTeamClick }) {
  const [view, setView] = useState("table");
  const [rows, setRows] = useState(null);   // null = cargando; [] = erro/baleiro
  const [err, setErr] = useState(false);
  const [resume, setResume] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const rs = await api.resume();
        if (alive && Array.isArray(rs)) setResume(rs);
      } catch { /* sen currículum: a vista amosará aviso */ }
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        // primeiro a clasificación, na orde da API (desempate oficial da RFEF)
        const st = adaptStandings(await api.standings());
        if (!alive) return;
        setRows(st);
        // as probabilidades chegan despois, sen facer esperar á táboa
        const pr = await api.probs().catch(() => null);
        if (!alive || !pr) return;
        const by = Object.fromEntries(pr.map((p) => [p.slug, p]));
        setRows(st.map((r) => (by[r.k] ? { ...r, pC: by[r.k].pChamp, pP: by[r.k].pPO, pR: by[r.k].pRel, probs: true } : r)));
      } catch {
        // backend durmido/caído: amosamos aviso de recarga, NON datos falsos
        if (alive) { setRows([]); setErr(true); }
      }
    })();
    return () => { alive = false; };
  }, []);

  // Ordenación por columna. Por defecto, a orde da API: clasificación co desempate oficial.
  const [sort, setSort] = useState({ col: "default", dir: "desc" });

  const sorted = useMemo(() => {
    if (!rows) return [];
    const arr = [...rows];
    if (sort.col === "default") return arr;
    const val = (r) => ({
      pld: r.pld, gf: r.gf, ga: r.ga, gd: r.gd, pts: r.pts,
      opts: r.opts, diff: r.opts - r.pts,
    }[sort.col]);
    const s = sort.dir === "desc" ? -1 : 1;
    return arr.sort((a, b) => (val(a) - val(b)) * s || b.pts - a.pts);
  }, [rows, sort]);

  const toggleSort = (col) =>
    setSort((p) => p.col === col
      ? (p.dir === "desc" ? { col, dir: "asc" } : { col: "default", dir: "desc" })
      : { col, dir: "desc" });

  const zoneOf = (i) => (i === 0 ? "promo" : i <= 4 ? "po" : i >= 15 ? "rel" : null);
  const showZones = sort.col === "default";

  return (
    <div>
      <SectionHead title={t.nav.dashboard} sub={t.season} />
      <div className="mb-4 inline-flex rounded-lg border border-neutral-200 bg-white p-1">
        {[["table", t.vTable], ["probs", t.vProbs], ["resume", t.vResume]].map(([k, label]) => (
          <button key={k} onClick={() => setView(k)}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${view === k ? "bg-neutral-900 text-white" : "text-neutral-600 hover:text-neutral-900"}`}>
            {label}
          </button>
        ))}
      </div>

      {rows === null ? (
        <Loading text={t.loading} />
      ) : err ? (
        <div className="rounded-lg border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-400">{t.loadErr}</div>
      ) : view === "table" ? (
        <div className="scroll-x rounded-lg border border-neutral-200 bg-white">
          <table className="w-full border-collapse text-[13px] sm:min-w-[720px] sm:text-sm">
            <thead className="bg-neutral-100 text-[11px] uppercase text-neutral-500 sm:text-xs sm:tracking-wide">
              <tr>
                <th className="px-2 py-2.5 text-center font-semibold">#</th>
                <th className="px-3 py-2.5 text-left font-semibold">{t.team}</th>
                <SortTh col="pld" label={t.pld} sort={sort} onClick={toggleSort} />
                <SortTh cls="hidden sm:table-cell" col="gf" label={t.gf} sort={sort} onClick={toggleSort} />
                <SortTh cls="hidden sm:table-cell" col="ga" label={t.ga} sort={sort} onClick={toggleSort} />
                <SortTh col="gd" label={t.gd} sort={sort} onClick={toggleSort} />
                <SortTh col="pts" label={t.pts} sort={sort} onClick={toggleSort} bold />
                <SortTh col="opts" label={t.oPts} sort={sort} onClick={toggleSort} />
                <SortTh col="diff" label={t.diff} sort={sort} onClick={toggleSort} title="oPts - Pts" />
                <th className="hidden px-3 py-2.5 text-center font-semibold sm:table-cell">{t.form}</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r, i) => {
                const z = showZones ? zoneOf(i) : null;
                const delta = +(r.opts - r.pts).toFixed(1);
                return (
                  <tr key={r.k} onClick={() => onTeamClick && onTeamClick(r.k)} className={`tap cursor-pointer border-t border-neutral-100 ${r.udo ? "" : "hover:bg-neutral-50"}`} style={r.udo ? { backgroundColor: "#fdecec" } : undefined}>
                    <td className="relative px-2 py-2 text-center tabular-nums text-neutral-500">
                      {z && <span className="absolute left-0 top-0 h-full w-1.5" style={{ backgroundColor: ZONE[z].bar }} />}
                      {i + 1}
                    </td>
                    <td className="px-1.5 py-2 sm:px-3"><div className="flex items-center gap-2 sm:gap-2.5"><Crest team={r} /><span className={"leading-tight " + (r.udo ? "font-bold" : "font-medium")} style={r.udo ? { color: RED } : undefined}>{r.n}</span></div></td>
                    <td className="px-0.5 py-2 text-center tabular-nums text-neutral-600 sm:px-2">{r.pld}</td>
                    <td className="hidden px-2 py-2 text-center tabular-nums text-neutral-600 sm:table-cell">{r.gf}</td>
                    <td className="hidden px-2 py-2 text-center tabular-nums text-neutral-600 sm:table-cell">{r.ga}</td>
                    <td className="px-0.5 py-2 text-center tabular-nums text-neutral-600 sm:px-2">{r.gd > 0 ? `+${r.gd}` : r.gd}</td>
                    <td className="px-0.5 py-2 text-center font-bold tabular-nums sm:px-2">{r.pts}</td>
                    <td className="px-0.5 py-2 text-center tabular-nums text-neutral-500 sm:px-2">{r.opts.toFixed(1)}</td>
                    <td className="py-2 pl-0.5 pr-2 text-center font-medium tabular-nums sm:px-2" style={{ color: deltaCor(delta, r.ruido) }}>{signed(delta)}</td>
                    <td className="hidden px-3 py-2 text-center sm:table-cell"><FormDots form={r.F} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="border-t border-neutral-100 px-3 py-2.5 text-[11px] text-neutral-500">{t.diffHelp}</p>
        </div>
      ) : view === "probs" && !rows.some((r) => r.probs) ? (
        <Loading text={t.loading} />
      ) : view === "probs" ? (
        <div className="rounded-lg border border-neutral-200 bg-white p-4">
          <div className="mb-3 flex items-baseline justify-between">
            <h3 className="text-sm font-bold">{t.probsTitle}</h3>
            <span className="text-xs text-neutral-400">10.000 {t.sims}</span>
          </div>
          <div className="space-y-2">
            {rows.map((r) => (
              <div key={r.k} className="grid grid-cols-[130px_1fr] items-center gap-3 rounded px-2 py-1" style={r.udo ? { backgroundColor: "#fdecec" } : undefined}>
                <div className="flex items-center gap-2"><Crest team={r} size={18} /><span className={`truncate text-xs ${r.udo ? "font-bold" : "text-neutral-700"}`} style={r.udo ? { color: RED } : undefined}>{r.n}</span></div>
                <div className="grid grid-cols-3 gap-2">
                  <ProbMini label={t.champ} v={r.pC} color={ZONE.promo.bar} />
                  <ProbMini label={t.playoff} v={r.pP} color={ZONE.po.bar} />
                  <ProbMini label={t.releg} v={r.pR} color={ZONE.rel.bar} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <ResumeView t={t} resume={resume} />
      )}

      <Legend t={t} />
    </div>
  );
}

/* Vista Currículum: ranking polo valor real dos puntos. */
function ResumeView({ t, resume }) {
  if (!resume) {
    return <div className="rounded-lg border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-400">···</div>;
  }
  const maxRes = Math.max(...resume.map((r) => r.resume), 1);
  const meta = (r) => {
    const k = NAME_TO_KEY[r.team] || r.slug;
    return T[k] ? { ...T[k], k } : { n: r.team, c: "#888", s: (r.team || "?").slice(0, 3).toUpperCase(), k: r.slug };
  };
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4">
      <div className="mb-1 text-sm font-bold">{t.resumeTitle}</div>
      <p className="mb-3 text-xs text-neutral-500">{t.resumeSub}</p>
      <div className="space-y-1.5">
        {resume.map((r, i) => {
          const m = meta(r);
          return (
            <div key={r.slug || i} className="grid grid-cols-[20px_1fr_auto] items-center sm:grid-cols-[20px_140px_1fr_auto] gap-2 rounded px-2 py-1" style={m.udo ? { backgroundColor: "#fdecec" } : undefined}>
              <span className="text-center text-xs tabular-nums text-neutral-400">{i + 1}</span>
              <div className="flex items-center gap-2">
                <Crest team={m} size={18} />
                <span className={`truncate text-xs ${m.udo ? "font-bold" : "text-neutral-700"}`} style={m.udo ? { color: RED } : undefined}>{m.n}</span>
              </div>
              <div className="hidden items-center gap-2 sm:flex">
                <div className="h-2.5 flex-1 overflow-hidden rounded bg-neutral-200">
                  <div className="h-full rounded" style={{ width: `${(r.resume / maxRes) * 100}%`, backgroundColor: m.udo ? RED : "#2f6fd0" }} />
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs tabular-nums">
                <span className="font-bold">{r.resume}</span>
                <span className="text-neutral-400">({r.pts})</span>
                <span className="w-9 text-right font-medium" style={{ color: r.diff > 0.3 ? "#1a8a4a" : r.diff < -0.3 ? "#c0392b" : "#9a9a9a" }}>
                  {signed(r.diff)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3 text-[10px] text-neutral-400">
        {t.resumeCol} · (puntos reais) · Δ
      </div>
    </div>
  );
}

function ProbMini({ label, v, color }) {
  return (
    <div>
      <div className="mb-0.5 flex justify-between text-[10px] text-neutral-500"><span>{label}</span><span className="tabular-nums font-medium">{v}%</span></div>
      <Bar value={v} color={color} />
    </div>
  );
}

/* ============================================================= XORNADA ==== */
function Matchday({ t, onTeamClick }) {
  const [md, setMd] = useState(null);          // null = cargando
  const [rec, setRec] = useState(null);
  useEffect(() => {
    let alive = true;
    api.matchday().then((d) => alive && setMd(d)).catch(() => alive && setMd({ matches: [], err: true }));
    api.modelRecord().then((d) => alive && setRec(d)).catch(() => { /* sen balance: non se amosa */ });
    return () => { alive = false; };
  }, []);

  const lado = (team) => (
    <button onClick={() => onTeamClick(team.k)} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
      <Crest team={team} size={38} />
      <span className={`text-center text-xs leading-tight ${team.udo ? "font-bold" : "text-neutral-700"}`} style={team.udo ? { color: RED } : undefined}>{team.n}</span>
    </button>
  );
  const card = (m) => {
    const home = anMeta(m.home, m.home_slug), away = anMeta(m.away, m.away_slug), udo = home.udo || away.udo;
    return (
      <div key={m.home} className="overflow-hidden rounded-xl border border-neutral-200 bg-white p-4" style={udo ? { borderColor: RED } : undefined}>
        <div className="flex items-start justify-between gap-2">
          {lado(home)}
          <div className="flex flex-col items-center px-2">
            <div className="text-2xl font-black tabular-nums">{m.likely_score[0]}<span className="mx-1 text-neutral-300">-</span>{m.likely_score[1]}</div>
            <div className="mb-1 text-[9px] uppercase tracking-wide text-neutral-500">{t.mdOGoals}</div>
            <SignoChip v={m.likely_1x2} home={home} away={away} t={t} />
          </div>
          {lado(away)}
        </div>
        <div className="mt-3"><Bar1X2 vs={[m.p_home, m.p_draw, m.p_away]} labels={[`1 ${home.s}`, "X", `2 ${away.s}`]} /></div>
        <div className="mt-2 flex flex-wrap justify-between gap-x-3 border-t border-neutral-100 pt-2 text-[11px] tabular-nums text-neutral-500">
          <span>{t.mdTop}: {m.top_scores.map((x) => `${x.h}-${x.a} (${x.p}%)`).join(" · ")}</span>
          <span>oGoals {m.oGoals_home.toFixed(1)} – {m.oGoals_away.toFixed(1)}</span>
        </div>
      </div>
    );
  };
  const data = md?.matches?.[0]?.date;
  return (
    <div>
      <SectionHead title={t.mdTitle} sub={md?.jornada ? `${t.jornada} ${md.jornada}${data ? ` · ${dataCurta(data, t.lang)}` : ""} · ${t.mdSub}` : t.mdSub} />
      {md === null ? <Loading text={t.loading} /> : md.matches.length === 0 ? (
        <div className="rounded-lg border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">{md.err ? t.errLoad : t.mdNoData}</div>
      ) : <div className="grid gap-3 sm:grid-cols-2">{md.matches.map(card)}</div>}
      {md?.aprazados?.length > 0 && <>
        <h2 className="mb-2 mt-6 text-sm font-bold">{t.mdLate}</h2>
        <div className="grid gap-3 sm:grid-cols-2">{md.aprazados.map(card)}</div>
      </>}
      {rec?.last && (
        <section className="mt-6 rounded-lg border border-neutral-200 bg-white p-4">
          <h2 className="text-sm font-bold">{t.mdRecord}</h2>
          <p className="mb-3 text-xs text-neutral-500">{t.mdRecordSub(rec.last.jornada)}</p>
          <table className="w-full text-xs">
            <thead><tr className="text-[10px] uppercase text-neutral-500"><th /><th className="px-2 py-1 font-medium">{t.mdPred}</th><th className="px-2 py-1 font-medium">{t.mdReal}</th><th className="w-7" /></tr></thead>
            <tbody>
              {rec.last.matches.map((m) => {
                const h = anMeta(m.home, m.home_slug), a = anMeta(m.away, m.away_slug), udo = h.udo || a.udo;
                return (
                  <tr key={m.home} className="border-t border-neutral-100">
                    <td className="py-1.5"><span className="flex items-center gap-1.5"><Crest team={h} size={18} /><span className="truncate" style={udo ? { color: RED, fontWeight: 700 } : undefined}>{h.s} – {a.s}</span><Crest team={a} size={18} /></span></td>
                    <td className="text-center tabular-nums text-neutral-500">{m.likely_score[0]}-{m.likely_score[1]}</td>
                    <td className="text-center font-bold tabular-nums">{m.hg}-{m.ag}</td>
                    <td className="text-right font-bold" style={{ color: m.signo ? "#1a8a4a" : "#b0b0b0" }}>{m.exacto ? "✓✓" : m.signo ? "✓" : "✗"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-neutral-600">{t.mdTotal(rec.total)}</p>
        </section>
      )}
    </div>
  );
}

/* =========================================================== SIMULADOR ==== */
function Simulator({ t }) {
  const [results, setResults] = useState({});   // clave "jornada:idx" → "1"|"X"|"2"
  const [days, setDays] = useState(null);        // [{jornada, fixtures:[[h,a],...]}]
  const [activeDay, setActiveDay] = useState(0);
  const [base, setBase] = useState(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [mds, st] = await Promise.all([
          api.matchdays(3),
          api.standings(),
        ]);
        if (!alive) return;
        const b = {};
        adaptStandings(st).forEach((r) => { b[r.k] = { ...r }; });
        setBase(b);
        const ds = (mds?.jornadas || []).map((jd) => ({
          jornada: jd.jornada,
          key: jd.jornada ?? "late",
          fixtures: jd.matches.map((m) => [NAME_TO_KEY[m.home] || m.home_slug, NAME_TO_KEY[m.away] || m.away_slug]),
          names: jd.matches.map((m) => [m.home, m.away]),
        }));
        setDays(ds);
      } catch {
        if (alive) { setErr(true); setDays([]); setBase({}); }
      }
    })();
    return () => { alive = false; };
  }, []);

  const baseOrder = useMemo(
    () => base ? Object.keys(base) : [],      // a orde da API: clasificación oficial
    [base]
  );

  // tabla proxectada: aplica TODOS os resultados fixados das 3 xornadas (encadeado)
  const projected = useMemo(() => {
    if (!base || !days) return [];
    const map = Object.fromEntries(Object.entries(base).map(([k, v]) => [k, { ...v }]));
    days.forEach((day) => {
      day.fixtures.forEach(([h, a], i) => {
        const res = results[`${day.key}:${i}`];
        if (!res || !map[h] || !map[a]) return;
        if (res === "1") { map[h].pts += 3; map[h].gd += 1; map[a].gd -= 1; }
        else if (res === "2") { map[a].pts += 3; map[a].gd += 1; map[h].gd -= 1; }
        else { map[h].pts += 1; map[a].pts += 1; }
      });
    });
    // a igualdade, queda a orde oficial de partida
    return Object.values(map).sort((x, y) => y.pts - x.pts || y.gd - x.gd || baseOrder.indexOf(x.k) - baseOrder.indexOf(y.k));
  }, [results, base, days, baseOrder]);

  // probabilidades da UDO, agora e cos resultados fixados (o resto simúlase)
  const [udoNow, setUdoNow] = useState(null);
  const [udoThen, setUdoThen] = useState(null);
  const daUdo = (ps) => ps.find((p) => p.slug === "ourense");
  useEffect(() => { let a = true; api.probs().then((p) => a && setUdoNow(daUdo(p))).catch(() => {}); return () => { a = false; }; }, []);
  useEffect(() => {
    const fx = (days || []).flatMap((d) => d.names.map(([home, away], i) => {
      const v = results[`${d.key}:${i}`];
      return v && { home, away, hg: v === "1" ? 1 : 0, ag: v === "2" ? 1 : 0 };
    })).filter(Boolean);
    if (!fx.length) { setUdoThen(null); return undefined; }
    let a = true;
    const id = setTimeout(() => api.simulate(fx, 10000).then((d) => a && setUdoThen(daUdo(d.probs))).catch(() => a && setUdoThen(null)), 400);
    return () => { a = false; clearTimeout(id); };
  }, [results, days]);

  const zoneOf = (i) => (i === 0 ? "promo" : i <= 4 ? "po" : i >= 15 ? "rel" : null);
  const fixedCount = Object.keys(results).filter((k) => results[k]).length;

  if (days === null || base === null) {
    return <div><SectionHead title={t.simTitle} sub={t.simSub} /><Loading text={t.loading} /></div>;
  }
  if (err || days.length === 0) {
    return <div><SectionHead title={t.simTitle} sub={t.simSub} /><div className="rounded-lg border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-400">{err ? t.loadErr : t.mdNoData}</div></div>;
  }

  const day = days[activeDay] || days[0];
  const fixtures = day.fixtures;

  return (
    <div>
      <SectionHead title={t.simTitle} sub={t.simSub} action={fixedCount > 0 && (
        <button onClick={() => setResults({})} className="rounded px-3 py-1 text-xs font-semibold text-neutral-500 hover:bg-neutral-200">↺ {t.reset}</button>
      )} />

      {/* pestanas de xornadas */}
      <div className="scroll-x mb-4 inline-flex max-w-full gap-1 rounded-lg border border-neutral-200 bg-white p-1">
        {days.map((d, i) => {
          const fixedInDay = d.fixtures.filter((_, idx) => results[`${d.key}:${idx}`]).length;
          return (
            <button key={d.key} onClick={() => setActiveDay(i)}
              className={`tap shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition ${activeDay === i ? "text-white" : "text-neutral-600 hover:bg-neutral-100"}`}
              style={activeDay === i ? { backgroundColor: RED } : undefined}>
              {d.jornada ? <><span className="hidden sm:inline">{t.jornada} </span><span className="sm:hidden">{t.tpJ}</span>{d.jornada}</> : t.simLate}{fixedInDay > 0 ? ` ·${fixedInDay}` : ""}
            </button>
          );
        })}
      </div>

      <section className="mb-5 rounded-lg border border-neutral-200 bg-white p-4">
        <div className="grid gap-2 sm:grid-cols-2">
          {fixtures.map(([h, a], i) => {
            const th = T[h] ? { ...T[h], k: h } : { n: h, c: "#888", s: "?", k: h };
            const ta = T[a] ? { ...T[a], k: a } : { n: a, c: "#888", s: "?", k: a };
            const rkey = `${day.key}:${i}`;
            return (
            <div key={i} className="flex items-center justify-between gap-1.5 rounded-md border border-neutral-100 px-2 py-2">
              <div className="flex min-w-0 flex-1 items-center justify-end gap-1">
                <span className={`truncate text-[11px] sm:text-xs ${th.udo ? "font-bold" : "text-neutral-700"}`} style={th.udo ? { color: RED } : undefined}>{th.n}</span>
                <Crest team={th} size={22} />
              </div>
              <div className="flex shrink-0 gap-0.5">
                {["1", "X", "2"].map((v) => (
                  <button key={v} onClick={() => setResults((p) => ({ ...p, [rkey]: p[rkey] === v ? undefined : v }))}
                    className={`tap h-7 w-7 rounded text-xs font-bold transition ${results[rkey] === v ? "text-white" : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"}`}
                    style={results[rkey] === v ? { backgroundColor: RED } : undefined}>{v}</button>
                ))}
              </div>
              <div className="flex min-w-0 flex-1 items-center gap-1">
                <Crest team={ta} size={22} />
                <span className={`truncate text-[11px] sm:text-xs ${ta.udo ? "font-bold" : "text-neutral-700"}`} style={ta.udo ? { color: RED } : undefined}>{ta.n}</span>
              </div>
            </div>
          ); })}
        </div>
      </section>

      {udoNow && (
        <section className="mb-5 rounded-lg border border-neutral-200 bg-white p-4">
          <h3 className="mb-2 text-sm font-bold">{t.simUdo}</h3>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[[t.safety, (p) => 100 - p.pRel], [t.playoff, (p) => p.pPO], [t.anProjPos, (p) => p.avgPos]].map(([label, f], i) => {
              const u = i === 2 ? "º" : "%", a = f(udoNow), b = udoThen && f(udoThen), d = b == null ? 0 : +(b - a).toFixed(1) * (i === 2 ? -1 : 1);
              return (
                <div key={label} className="rounded bg-neutral-50 p-2">
                  <div className="text-[10px] uppercase text-neutral-500">{label}</div>
                  <div className="text-xl font-black tabular-nums" style={{ color: d > 0 ? "#1a8a4a" : d < 0 ? "#c0392b" : undefined }}>{(b ?? a).toFixed(1)}{u}</div>
                  {b != null && <div className="text-[10px] tabular-nums text-neutral-500">{t.simNow}: {a.toFixed(1)}{u}</div>}
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-neutral-500">{fixedCount ? t.simThen : t.simHint}</p>
        </section>
      )}

      <section className="rounded-lg border border-neutral-200 bg-white">
        <h3 className="border-b border-neutral-100 px-4 py-3 text-sm font-bold">{t.proj}</h3>
        <div className="p-2">
          {projected.map((r, i) => {
            const z = zoneOf(i), prevIdx = baseOrder.indexOf(r.k), moved = prevIdx - i;
            return (
              <div key={r.k} className="flex items-center gap-2 rounded px-2 py-1.5 text-sm" style={r.udo ? { backgroundColor: "#fdecec" } : undefined}>
                <span className="relative w-6 text-center tabular-nums text-neutral-400">
                  {z && <span className="absolute left-0 top-0 h-full w-1 rounded" style={{ backgroundColor: ZONE[z].bar }} />}{i + 1}
                </span>
                <Crest team={r} size={20} />
                <span className={`flex-1 truncate ${r.udo ? "font-bold" : "font-medium"}`} style={r.udo ? { color: RED } : undefined}>{r.n}</span>
                {moved !== 0 && <span className="text-[10px] font-bold tabular-nums" style={{ color: moved > 0 ? "#1a8a4a" : "#c0392b" }}>{moved > 0 ? `▲${moved}` : `▼${-moved}`}</span>}
                <span className="w-8 text-right font-bold tabular-nums">{r.pts}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* Fallback do Centro de Mando (mentres non hai datos reais / liga sen empezar). */

/* ======================================================= CENTRO DE MANDO == */
function CommandCenter({ t, onTeamClick }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [nx, vs, ev] = await Promise.all([
          api.nextMatch("UD Ourense").catch(() => null),
          api.headToHead("ourense").catch(() => null),
          api.evolution("ourense").catch(() => null),
        ]);
        if (!alive) return;
        setData({ next: nx?.next || null, vs, evo: ev?.evolution || [] });
      } catch { if (alive) setData({}); }
    })();
    return () => { alive = false; };
  }, []);

  const vs = data?.vs?.them ? data.vs : null;
  const nx = data?.next;
  const us = anMeta("UD Ourense", "ourense");
  const udoIsHome = nx?.home === "UD Ourense";
  const them = nx ? (udoIsHome ? anMeta(nx.away, nx.away_slug) : anMeta(nx.home, nx.home_slug)) : null;

  // evolución: SÓ datos reais. Se a liga aínda non empezou, queda baleiro e
  // amosaremos un aviso en vez de datos inventados.
  const evo = (data?.evo && data.evo.length)
    ? data.evo.map((e) => [e.jornada, e.pts, e.oPts])
    : [];
  const gap = evo.length ? evo[evo.length-1][2] - evo[evo.length-1][1] : 0;
  const hasEvo = evo.length > 0;

  if (data === null) {
    return <div><SectionHead title="UD Ourense" sub={t.season} accent /><Loading text={t.loading} /></div>;
  }

  return (
    <div>
      <SectionHead title="UD Ourense" sub={vs ? `${vs.us.pos}º · ${vs.us.pts} ${t.pts}` : t.season} accent />
      {nx && (
        <a href={api.reportUrl()} target="_blank" rel="noopener noreferrer"
          className="tap mb-4 flex items-center justify-center gap-2 rounded-lg py-3 text-sm font-bold text-white"
          style={{ backgroundColor: RED }}>
          {t.reportBtn || "↓ Descargar informe do próximo partido (PDF)"}
        </a>
      )}
      {!nx ? <div className="rounded-lg border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">{data.vs || data.evo?.length ? t.mdNoData : t.errLoad}</div> : (
      <div className="grid gap-4 md:grid-cols-2">
        {/* próximo partido: local á esquerda, visitante á dereita; as barras, dende a UDO */}
        <section className="rounded-lg border border-neutral-200 bg-white p-4">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-neutral-500">{t.hubNext} · {t.tpJ}{nx.jornada} · {dataCurta(nx.date, t.lang)}</h3>
          <div className="mb-3 flex items-start justify-center gap-3">
            {[udoIsHome ? us : them, null, udoIsHome ? them : us].map((tm, i) => tm ? (
              <button key={i} onClick={() => onTeamClick(tm.k)} className="flex w-24 flex-col items-center gap-1">
                <Crest team={tm} size={40} />
                <span className={`text-center text-xs leading-tight ${tm.udo ? "font-bold" : "text-neutral-600"}`} style={tm.udo ? { color: RED } : undefined}>{tm.n}</span>
              </button>
            ) : (
              <div key={i} className="text-center">
                <div className="text-3xl font-black tabular-nums">{nx.likely_score[0]}<span className="mx-1 text-neutral-300">-</span>{nx.likely_score[1]}</div>
                <div className="text-[9px] uppercase tracking-wide text-neutral-500">{t.mdOGoals}</div>
              </div>
            ))}
          </div>
          <Bar1X2 vs={udoIsHome ? [nx.p_home, nx.p_draw, nx.p_away] : [nx.p_away, nx.p_draw, nx.p_home]} labels={[t.win, t.draw, t.loss]} />
          <div className="mt-3 flex flex-wrap justify-between gap-x-3 border-t border-neutral-100 pt-2 text-[11px] tabular-nums text-neutral-500">
            <span>{t.mdTop}: {nx.top_scores.map((x) => `${x.h}-${x.a} (${x.p}%)`).join(" · ")}</span>
            <span>oGoals {nx.oGoals_home.toFixed(1)} – {nx.oGoals_away.toFixed(1)}</span>
          </div>
        </section>

        {/* cara a cara */}
        {vs && (
          <section className="rounded-lg border border-neutral-200 bg-white p-4">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-neutral-500">{t.h2h}</h3>
            <div className="mb-2 flex justify-between"><Crest team={us} size={28} /><Crest team={them} size={28} /></div>
            {[[t.pos, "pos", -1], [t.pts, "pts", 1], [t.gf, "gf", 1], [t.ga, "ga", -1], [t.elo, "elo", 1]].map(([label, k, mellor]) => {
              const a = vs.us[k], b = vs.them[k], w = Math.sign(a - b) * mellor, f = (v) => (k === "pos" ? `${v}º` : v);
              return (
                <div key={k} className="grid grid-cols-3 items-center py-1 text-sm tabular-nums">
                  <span className={`text-left ${w > 0 ? "font-bold" : "text-neutral-500"}`} style={w > 0 ? { color: RED } : undefined}>{f(a)}</span>
                  <span className="text-center text-[10px] uppercase text-neutral-500">{label}</span>
                  <span className={`text-right ${w < 0 ? "font-bold" : "text-neutral-500"}`}>{f(b)}</span>
                </div>
              );
            })}
            <div className="grid grid-cols-3 items-center pt-1"><div className="flex justify-start"><FormDots form={vs.us.form || []} /></div><span className="text-center text-[10px] uppercase text-neutral-500">{t.hubForm}</span><div className="flex justify-end"><FormDots form={vs.them.form || []} /></div></div>
          </section>
        )}
      </div>)}

      {/* rendimiento */}
      <section className="mt-4 rounded-lg border border-neutral-200 bg-white p-4">
        <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-neutral-500">{t.perf}</h3>
        <p className="mb-3 text-xs text-neutral-500">{t.perfSub}</p>
        {hasEvo ? (
          <>
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-sm font-bold" style={{ backgroundColor: "#f5f5f5", color: deltaCor(gap, 0.77 * Math.sqrt(evo.length)) }}>
              {t.deserves} {Math.abs(gap).toFixed(1)} {gap > 0 ? t.morePts : t.lessPts}
            </div>
            <EvoChart evo={evo} t={t} />
          </>
        ) : (
          <div className="py-6 text-center text-sm text-neutral-400">{t.mdNoData}</div>
        )}
      </section>
    </div>
  );
}

function EvoChart({ evo }) {
  const W = window.innerWidth < 640 ? 340 : 600, H = 180, pad = { l: 28, r: 12, t: 12, b: 20 };
  const maxY = Math.ceil(Math.max(...evo.map((e) => Math.max(e[1], e[2]))) + 1);
  const x = (i) => pad.l + (evo.length > 1 ? i / (evo.length - 1) : 0.5) * (W - pad.l - pad.r);
  const y = (v) => H - pad.b - (v / maxY) * (H - pad.t - pad.b);
  const path = (idx) => evo.map((e, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(e[idx]).toFixed(1)}`).join(" ");
  const area = evo.map((e, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(e[2]).toFixed(1)}`).join(" ") + " " + [...evo].reverse().map((e, i) => `L${x(evo.length - 1 - i).toFixed(1)},${y(e[1]).toFixed(1)}`).join(" ") + " Z";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ maxHeight: 220 }}>
      {Array.from({ length: maxY + 1 }).map((_, i) => i % 5 === 0 ? <g key={i}><line x1={pad.l} x2={W - pad.r} y1={y(i)} y2={y(i)} stroke="#eee" /><text x={pad.l - 6} y={y(i) + 3} textAnchor="end" fontSize="9" fill="#737373">{i}</text></g> : null)}
      {evo.map((e, i) => <text key={e[0]} x={x(i)} y={H - 6} textAnchor="middle" fontSize="9" fill="#737373">{e[0]}</text>)}
      <path d={area} fill="#c0392b12" />
      <path d={path(2)} fill="none" stroke="#9a9a9a" strokeWidth="2" strokeDasharray="4 3" />
      <path d={path(1)} fill="none" stroke={RED} strokeWidth="2.5" />
      {evo.map((e, i) => <circle key={e[0]} cx={x(i)} cy={y(e[1])} r="2.5" fill={RED} />)}
    </svg>
  );
}

/* ============================================================== PLANTILLA == */
/* Ficha de xogador: modal cos datos agregados (goles, asist, /90, duelos...). */
function PlayerDetail({ t, name, title, team, onClose, actions }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    (async () => {
      try { const r = await (team ? api.teamPlayer(team, name) : api.playerDetail(name)); if (alive) setData(r); }
      catch { if (alive) setData({ games: 0, stats: null }); }
      finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [name, team]);

  const s = data?.stats;
  const pc = (v) => (v != null ? `${v}%` : "—");
  const nn = (v) => (v == null ? "—" : v);
  const blocks = s ? [
    [t.pdProf, [
      [t.pdPassPct, pc(s.pass_pct)], [t.pdDuels, pc(s.duels_won_pct)], [t.pdAerial, pc(s.aerial_pct)],
    ]],
    [t.pdProd, [
      [t.pdGoals, s.xg != null ? `${s.goals} (xG ${s.xg.toFixed(1)})` : s.goals],
      [t.pdAssists, s.xa != null ? `${s.assists} (xA ${s.xa.toFixed(1)})` : s.assists],
      [t.pdGA90, s.ga_per90],
      ...(s.key_passes != null ? [[t.pdKey, s.key_passes], [t.pdRecov, s.recov]] : []),
      ...(s.saves != null ? [[t.pdSaves, s.saves], [t.pdPrevented, signed(s.goals_prevented)]] : []),
      [t.pdTackles, s.tackles_pg],
    ]],
    [t.pdWork, [
      [t.pdMinutes, s.minutes], [t.pdAvail, pc(s.avail_pct)], [t.pdPass90, nn(s.passes_p90)], [t.pdDuels90, nn(s.duels_p90)],
    ]],
  ] : [];
  const why = s?.breakdown ? Object.entries(s.breakdown).filter(([k, v]) => k !== "porteria" || s.saves != null) : [];
  const maxWhy = Math.max(0.5, ...why.map(([, v]) => Math.abs(v)));

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-black">{title || name}</h3>
          <button onClick={onClose} className="tap text-neutral-400">✕</button>
        </div>
        {actions}
        {loading ? <Loading text={t.loading} /> : !s ? (
          <p className="py-8 text-center text-sm text-neutral-400">{t.pdNoData || "Aínda non hai estatísticas deste xogador."}</p>
        ) : (
          <>
            {/* rendemento: calidade (nota) e importancia (achega), por separado */}
            <div className="mb-4 grid grid-cols-[auto_1fr_1fr] items-center gap-3">
              <div className="grid h-16 w-16 place-items-center rounded-xl text-2xl font-black text-white"
                style={{ backgroundColor: ratingColor(s.orating_avg), outline: s.provisional ? "2px dashed #a3a3a3" : "none", outlineOffset: 2 }}>
                {s.orating_avg != null ? s.orating_avg.toFixed(1) : "–"}
              </div>
              <div>
                <div className="text-[10px] uppercase text-neutral-500">{t.contrib}</div>
                <div className="text-xl font-black tabular-nums">{signed(s.achega)}</div>
              </div>
              <div className="text-xs tabular-nums text-neutral-500">
                {s.margin != null && <div>{t.pdMargin}: <b>±{s.margin.toFixed(1)}</b></div>}
                <div><b>{s.games}</b> {t.pdGames}{s.provisional ? ` · ${t.provisional}` : ""}</div>
                {s.match_avg != null && <div>{t.pdMatchAvg}: <b>{s.match_avg.toFixed(1)}</b></div>}
                <div>{t.pdORbest}: <b>{s.orating_best?.toFixed(1)}</b></div>
                <div>{t.pdWorst}: <b>{s.orating_worst?.toFixed(1)}</b></div>
              </div>
            </div>

            <h4 className="mb-1 text-xs font-bold text-neutral-700">{t.pdForm}</h4>
            <div className="scroll-x mb-4 flex gap-1 pb-1">
              {s.form.map((f) => (
                <div key={f.jornada} className="shrink-0 text-center">
                  <div className="grid h-7 w-8 place-items-center rounded text-[11px] font-bold tabular-nums text-white" style={{ backgroundColor: ratingColor(f.oRating) }}>{f.oRating?.toFixed(1)}</div>
                  <div className="text-[9px] tabular-nums text-neutral-500">{t.tpJ}{f.jornada}</div>
                  <div className="text-[9px] tabular-nums text-neutral-400">{f.mins}'</div>
                </div>
              ))}
            </div>

            {why.length > 0 && (
              <div className="mb-4">
                <h4 className="text-xs font-bold text-neutral-700">{t.pdWhy}</h4>
                <p className="mb-2 text-[11px] text-neutral-500">{t.pdWhyHelp}</p>
                {why.map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[8.5rem_1fr_2.5rem] items-center gap-2 py-0.5 text-xs">
                    <span className="text-neutral-600">{t.blk[k]}</span>
                    <span className="relative h-2.5 rounded bg-neutral-100">
                      <span className="absolute inset-y-0 left-1/2 w-px bg-neutral-300" />
                      <span className="absolute inset-y-0 rounded" style={{
                        width: `${(Math.abs(v) / maxWhy) * 50}%`, [v < 0 ? "right" : "left"]: "50%",
                        backgroundColor: v < 0 ? "#c0392b" : "#1a8a4a" }} />
                    </span>
                    <span className="text-right font-bold tabular-nums">{signed(v)}</span>
                  </div>
                ))}
              </div>
            )}

            {blocks.map(([head, metrics]) => (
              <div key={head} className="mb-3">
                <h4 className="mb-1 text-xs font-bold text-neutral-700">{head}</h4>
                <div className="grid grid-cols-2 gap-x-4">
                  {metrics.map(([label, val]) => (
                    <div key={label} className="flex items-baseline justify-between border-b border-neutral-100 py-1.5 text-xs">
                      <span className="text-neutral-500">{label}</span>
                      <span className="font-bold tabular-nums">{val}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {!s.completo && <p className="text-[11px] text-neutral-500">{t.pdBasic}</p>}
          </>
        )}
      </div>
    </div>
  );
}

function Squad({ t }) {
  const [filter, setFilter] = useState("all");
  const [players, setPlayers] = useState(null);   // null = cargando (nada de mock)
  const [selected, setSelected] = useState(null);
  const [sort, setSort] = useState("rating");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sq = await api.squad();
        if (!alive) return;
        setPlayers(Array.isArray(sq) ? sq.map((p) => ({
          ...p,
          born: typeof p.born === "string" ? parseInt(p.born.slice(0, 4)) : p.born,
          oR: p.oRating ?? null,
        })) : []);
      } catch { if (alive) setPlayers([]); }
    })();
    return () => { alive = false; };
  }, []);

  const GROUP = { GK: "gk", POR: "gk", DEF: "df", DF: "df", LI: "df", LD: "df", MED: "mf", MC: "mf", MCO: "mf", DEL: "fw", EI: "fw", ED: "fw", DC: "fw" };
  const POS = { GK: "POR", POR: "POR", DEF: "DEF", DF: "DFC", LI: "LI", LD: "LD", MED: "MED", MC: "MC", MCO: "MCO", DEL: "DEL", EI: "EI", ED: "ED", DC: "DC" };
  const rc = ratingColor;
  const fmtMV = (v) => (v == null ? "—" : `${Math.round(v / 1000)} mil €`);
  // provisionais e sen nota, sempre ao final ao ordenar por nota
  const key = {
    num: (p) => p.dorsal ?? 999,
    rating: (p) => (p.oR == null ? 200 : (p.provisional ? 100 : 0) - p.oR),
    contrib: (p) => (p.achega == null ? 999 : -p.achega),
  }[sort];
  const list = players === null ? [] : (filter === "all" ? players : players.filter((p) => GROUP[p.pos] === filter))
    .slice().sort((a, b) => key(a) - key(b) || (b.achega ?? -99) - (a.achega ?? -99));
  const tabs = [["all", t.all], ["gk", t.gk], ["df", t.df], ["mf", t.mf], ["fw", t.fw]];

  return (
    <div>
      <SectionHead title={t.squadTitle} sub="UD Ourense · 2026-27" accent />
      <div className="mb-4 inline-flex flex-wrap gap-1 rounded-lg border border-neutral-200 bg-white p-1">
        {tabs.map(([k, label]) => (
          <button key={k} onClick={() => setFilter(k)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${filter === k ? "text-white" : "text-neutral-600 hover:text-neutral-900"}`}
            style={filter === k ? { backgroundColor: RED } : undefined}>{label}</button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-1 text-xs">
        <span className="mr-1 text-neutral-500">{t.sortBy}:</span>
        {[["rating", t.sortRating], ["contrib", t.sortContrib], ["num", t.sortNum]].map(([k, label]) => (
          <button key={k} onClick={() => setSort(k)} aria-pressed={sort === k}
            className={`tap rounded-md px-3 py-1.5 font-medium ${sort === k ? "bg-neutral-800 text-white" : "text-neutral-600 hover:bg-neutral-100"}`}>{label}</button>
        ))}
      </div>
      {players === null ? <Loading text={t.loading} /> : (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((p) => (
          <div key={p.name} onClick={() => setSelected(p)}
            className="tap relative cursor-pointer overflow-hidden rounded-xl border border-neutral-200 bg-white p-3 transition hover:shadow-md">
            <div className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: RED }} />
            <div className="mb-2 flex items-start justify-between">
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-black tabular-nums">{p.dorsal ?? "–"}</span>
                <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-neutral-500">{POS[p.pos] || p.pos}</span>
              </div>
              <span className="grid h-9 w-9 place-items-center rounded-lg text-sm font-black text-white" title={p.oR != null && p.provisional ? t.provisional : undefined}
                style={{ backgroundColor: rc(p.oR), outline: p.oR != null && p.provisional ? "2px dashed #a3a3a3" : "none", outlineOffset: 2 }}>{p.oR != null ? p.oR.toFixed(1) : "–"}</span>
            </div>
            <h4 className="truncate text-sm font-bold leading-tight">{p.display || p.name}</h4>
            <div className="mt-0.5 text-xs text-neutral-500">
              {p.born ? `${2026 - p.born} ${t.years} · ` : ""}{p.nat}
            </div>
            {p.note && <div className="mt-1.5 line-clamp-2 text-[11px] italic text-neutral-500">"{p.note}"</div>}
            {p.games > 0 && <div className="mt-2 flex flex-wrap justify-between gap-x-2 border-t border-neutral-100 pt-1.5 text-[11px]"><span><span className="text-neutral-500">{t.games}: </span><span className="font-semibold text-neutral-700">{p.games}</span></span>
              {p.achega != null && <span><span className="text-neutral-500">{t.contrib}: </span><span className="font-semibold tabular-nums text-neutral-700">{signed(p.achega)}</span></span>}</div>}
          </div>
        ))}
      </div>
      )}
      <p className="mt-4 text-xs text-neutral-400">{t.ratingHelp}</p>
      {selected && <PlayerDetail t={t} name={selected.name} title={selected.display} onClose={() => setSelected(null)} />}
    </div>
  );
}

/* --------------------------------------------------------- compartidos ---- */

function Legend({ t }) {
  return (
    <div className="mt-4 flex flex-wrap gap-4 rounded-lg border border-neutral-200 bg-white px-4 py-3 text-xs">
      {[[ZONE.promo.bar, t.legend.promo], [ZONE.po.bar, t.legend.po], [ZONE.rel.bar, t.legend.rel]].map(([c, label]) => (
        <span key={label} className="flex items-center gap-1.5"><span className="h-3 w-3 rounded" style={{ backgroundColor: c }} />{label}</span>
      ))}
    </div>
  );
}
