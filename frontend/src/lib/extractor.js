/* Script que se pega na consola do navegador en sofascore.com. Le as estatísticas por
   xogador dos dous equipos de cada partido rematado do Grupo 1 que AÍNDA NON está cargado
   e amosa o extracto para copiar ou descargar. Vai como texto (non se executa na app). */
const PLANTILLA = String.raw`(async () => {
  const TORNEO = 17073, TEMPADA = 97382, GRUPO = /Group 1/;
  const FEITOS = new Set([/*FEITOS*/]);
  const S = (ms) => new Promise((r) => setTimeout(r, ms));
  const get = async (u) => {
    const r = await fetch("/api/v1/" + u);
    if (r.status === 404) return null;
    if (!r.ok) throw new Error("Sofascore respondeu " + r.status + " en " + u);
    return r.json();
  };
  const CAMPOS = { gol: "goals", asi: "goalAssist", xg: "expectedGoals", xa: "expectedAssists", kp: "keyPass",
    tir: "totalShots", pOk: "accuratePass", pTo: "totalPass", poT: "totalOwnHalfPasses",
    prT: "totalOppositionHalfPasses", prO: "accurateOppositionHalfPasses", lbT: "totalLongBalls",
    ceO: "accurateCross", ceT: "totalCross", reO: "wonContest", reT: "totalContest",
    con: "totalProgressiveBallCarriesDistance", faR: "wasFouled", fal: "fouls", dis: "dispossessed",
    mal: "unsuccessfulTouch", enO: "wonTackle", sup: "challengeLost", int: "interceptionWon",
    rec: "ballRecovery", des: "totalClearance", blo: "outfielderBlock", aeG: "aerialWon", aeP: "aerialLost",
    duG: "duelWon", duP: "duelLost", erT: "errorLeadToAShot", erG: "errorLeadToAGoal", pp: "ownGoals",
    penC: "penaltyConceded", penP: "penaltyWon", par: "saves", gpr: "goalsPrevented", pps: "penaltySave",
    sal: "goodHighClaim", lib: "accurateKeeperSweeper", pun: "punches" };
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const partido = (j, e, lin, inc, sm, lado) => {
    const casa = lado === "home";
    const minuto = (i) => Math.min(i.time, 90);
    const I = inc.incidents || [];
    // Sofascore repite algúns tiros (dous provedores): un por xogador e minuto
    const vistos = new Set(), tiros = [];
    for (const t of (sm && sm.shotmap) || []) {
      const k = [t.player && t.player.id, t.time, t.addedTime || 0].join("-");
      if (!vistos.has(k)) { vistos.add(k); tiros.push(t); }
    }
    const goles = I.filter((i) => i.incidentType === "goal");
    const players = lin[lado].players.filter((p) => p.statistics && p.statistics.minutesPlayed).map((p) => {
      const id = p.player.id, st = p.statistics, s = {};
      for (const k in CAMPOS) { const v = st[CAMPOS[k]]; if (v) s[k] = r3(v); }
      let a = p.substitute ? null : 0, b = 91, roj = 0;
      for (const i of I) {
        if (i.incidentType === "substitution" && i.isHome === casa) {
          if (i.playerIn && i.playerIn.id === id) a = minuto(i);
          if (i.playerOut && i.playerOut.id === id) b = minuto(i);
        }
        if (i.incidentType === "card" && i.isHome === casa && i.player && i.player.id === id &&
            (i.incidentClass === "red" || i.incidentClass === "yellowRed")) { b = minuto(i); roj = 1; }
      }
      if (a === null) a = Math.max(0, 90 - st.minutesPlayed);
      const dentro = (t) => (a === 0 ? t >= 0 : t > a) && t <= b;
      const ex = { gfC: 0, gcC: 0, xfC: 0, xcC: 0, penG: 0, penT: 0, roj };
      for (const g of goles) if (dentro(minuto(g))) ex[g.isHome === casa ? "gfC" : "gcC"] += 1;
      for (const t of tiros) if (dentro(minuto(t))) ex[t.isHome === casa ? "xfC" : "xcC"] += t.xg || 0;
      for (const i of I) if (i.player && i.player.id === id && i.isHome === casa) {
        if (i.incidentType === "goal" && i.incidentClass === "penalty") { ex.penG++; ex.penT++; }
        if (i.incidentType === "inGamePenalty" && i.incidentClass === "missed") ex.penT++;
      }
      // Sofascore ás veces non dá os goles evitados: calcúlanse cos tiros a porta (xGOT − goles)
      if (p.position === "G" && st.goalsPrevented === undefined) {
        const aPorta = tiros.filter((t) => t.isHome !== casa && (t.shotType === "goal" || t.shotType === "save") && dentro(minuto(t)));
        if (aPorta.length) s.gpr = r3(aPorta.reduce((x, t) => x + (t.xgot || 0) - (t.shotType === "goal" ? 1 : 0), 0));
      }
      for (const k in ex) if (ex[k]) s[k] = r3(ex[k]);
      return { i: id, n: p.player.name.replace(/\s+/g, " ").trim(), p: p.position || "M", m: st.minutesPlayed, s };
    });
    return { j, e: e.id, t: casa ? e.homeTeam.name : e.awayTeam.name, h: e.homeTeam.name, a: e.awayTeam.name, players };
  };
  const caixa = document.createElement("div");
  caixa.style.cssText = "position:fixed;inset:8%;z-index:2147483647;background:#fff;color:#111;border:2px solid #C8102E;border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:10px;font:14px system-ui";
  const msg = document.createElement("b"); msg.textContent = "Lendo partidos…"; caixa.append(msg);
  const c = document.createElement("button"); c.textContent = "Pechar"; c.onclick = () => caixa.remove(); caixa.append(c); document.body.append(caixa);
  try {
    const matches = [], fallos = []; let baleiras = 0, lidos = 0, corte = "";
    for (let j = 1; j <= 38 && baleiras < 2 && !corte; j++) {
      const r = await get("unique-tournament/" + TORNEO + "/season/" + TEMPADA + "/events/round/" + j);
      const xogados = ((r && r.events) || []).filter((x) => GRUPO.test(x.tournament.name) && x.status.type === "finished");
      if (!xogados.length) { baleiras++; continue; }
      baleiras = 0;
      for (const e of xogados.filter((x) => !FEITOS.has(x.id))) {
        const nome = "X" + j + " " + e.homeTeam.name + " - " + e.awayTeam.name;
        msg.textContent = "Lendo " + nome + "… (" + lidos + " lidos). Non cambies de pestana.";
        try {
          const lin = await get("event/" + e.id + "/lineups"); await S(250);
          const inc = await get("event/" + e.id + "/incidents"); await S(250);
          const sm = await get("event/" + e.id + "/shotmap"); await S(250);
          const dous = lin && inc ? ["home", "away"].map((l) => partido(j, e, lin, inc, sm, l)) : [];
          if (dous.length && dous.every((d) => d.players.length >= 11)) { matches.push(...dous); lidos++; }
          else fallos.push(nome);
        } catch (err) {
          if (/ (403|429) /.test(err.message)) { corte = " Sofascore cortou a lectura: garda isto e repite máis tarde."; break; }
          fallos.push(nome);
        }
      }
    }
    const txt = JSON.stringify({ fmt: "orating3", matches });
    const aviso = (fallos.length ? " Sen estatísticas aínda: " + fallos.join(", ") + "." : "") + corte;
    if (!lidos) { msg.textContent = "Non hai partidos novos que cargar." + aviso; return; }
    msg.textContent = "✓ " + lidos + " partidos novos. Copia ou descarga, e lévao ao panel (Anterior → oRating)." + aviso;
    const ta = document.createElement("textarea"); ta.value = txt; ta.readOnly = true; ta.style.cssText = "flex:1;font:11px monospace";
    const b = document.createElement("button"); b.textContent = "Copiar"; b.style.cssText = "padding:12px;background:#C8102E;color:#fff;border:0;border-radius:8px;font-weight:700";
    b.onclick = async () => { ta.select(); try { await navigator.clipboard.writeText(txt); } catch { document.execCommand("copy"); } b.textContent = "✓ Copiado"; };
    const d = document.createElement("a"); d.textContent = "Descargar ficheiro"; d.download = "orating.json";
    d.href = URL.createObjectURL(new Blob([txt], { type: "application/json" })); d.style.cssText = "text-align:center;padding:8px;color:#C8102E;font-weight:700";
    caixa.append(ta, b, d, c); window.__orating = txt;
  } catch (err) { msg.textContent = "✗ " + err.message; }
})();`;

/** Script listo para pegar, saltando os partidos (ids de Sofascore) xa cargados. */
export const extractor = (feitos = []) => PLANTILLA.replace("/*FEITOS*/", feitos.join(","));
