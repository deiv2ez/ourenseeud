# Ourense é UD · Rexistro do proceso

Proxecto: webapp de seguimento estatístico da 1ª RFEF (Grupo 1), foco na UD Ourense.
Dominio previsto: ourenseeud.vercel.app · Marca: "Ourense é UD" / "a nosa vida" (gl/es).

---

## Estado actual (última actualización: J-simulador pendente)

FEITO e probado:
- Motor Python: elo.py (Elo por equipo con ventaxa de campo + margen de vitoria)
  e montecarlo.py (Poisson bivariante + fuerzas ataque/defensa moduladas por Elo,
  shrinkage con poucos partidos, blend con cuotas). 10k sims en ~5,5s.
- Métricas de marca: oGoals (goles esperados do modelo) e oPts (puntos merecidos).
- API FastAPI (main.py): /standings, /probs (cacheado), /match/next (con cuotas),
  /simulate (qué-pasa-si). Todos probados con TestClient.
- store.py: capa de datos JSON. season_2026_27.json de arranque (mock coherente).
- Frontend: home con hero grande + dashboard bilingüe, escudos con monograma de
  respaldo (/public/escudos/{slug}.png), cores do Excel para zonas, oPts/Δ/xG.
- api.js: cliente do frontend.

FEITO:
- Simulador interactivo (udo-simulator.jsx): fixa 1-X-2 da xornada,
  ve táboa + probabilidades lado a lado. Sim. lixeira en cliente + /api/simulate.
- Endpoints novos: /api/matchday (xornada en curso), /api/simulate (agora devolve
  {table, probs}).

FEITO:
- Centro de Mando (udo-command-center.jsx): próximo partido (1-X-2 +
  oGoals + marcador probable), cara a cara (pos/pts/goles/forma/Elo), e gráfico
  de evolución oPts vs Pts estilo Torvik (a brecha = merecido vs conseguido).
- Endpoints: /api/team/{slug}/evolution, /api/team/{slug}/vs, marcador probable
  en match_probs.

PENDENTE: Xerador de lineup PNG (último da orde acordada).

PENDENTE (orde acordada): Simulador → Centro de Mando UDO → Xerador lineup PNG.
Máis adiante: scraping real, sección fichaxes/rumores (admin), multimedia, Twitter.

---

## Verificacións de datos (contra fontes reais)

[OK] 20 equipos do Grupo 1 2026-27 confirmados. O 20º é Arenas Club (de Getxo).
[OK] UD Ourense ascendeu vía playoff en 2025-26; debuta en 1ª RFEF en 2026-27.
[!!] CALENDARIO REAL xa publicado (RFEF PDF, 29/06/2026):
     - J1 (29 ago): UD Ourense - SD Ponferradina
     - J2: CD Mirandés - UD Ourense
     O noso season_2026_27.json ten emparellamentos MOCK que NON coinciden co real.
     → Antes de producción: substituír polo calendario oficial (scrapear PDF RFEF).
[i] Fontes útiles detectadas: RFEF (oficial, PDF calendario), Flashscore, BeSoccer,
    FotMob (dá forma, xogadores, próximos rivais), Futbolme.

---

## Decisións tomadas
- Métrica propia chámase oGoals / oPts (marca Ourense).
- Motor: Poisson + Elo, con blend opcional de cuotas (Bet365 etc.).
- Lineup compartible: saída PNG para redes.
- Escudos: non se incrustan (marca dos clubs); sistema con PNG + monograma fallback.
- Deploy previsto: frontend en Vercel, backend Python en Render/Railway/Fly
  (o Monte Carlo non encaixa en serverless de Vercel).

## ⚠️ BLOQUEANTE ANTES DE PUBLICAR
- Poñer a temporada A CERO: hai 8 xornadas MOCK xogadas en season_2026_27.json
  que hai que borrar (played = []).
- Meter o calendario OFICIAL da RFEF (J1-J38, todos os equipos a 0 puntos).
  A liga arranca o 29/08/2026 (J1: UD Ourense - SD Ponferradina).
- Ata entón, desenvólvese sobre o mock (máis cómodo: ten datos para ver a estética).

## Simulador — decisións
- Alcance inicial: só a xornada en curso (ampliarase despois).
- Ao meter un resultado: actualízanse á vez a TÁBOA (reordénase) e as
  PROBABILIDADES, lado a lado.

## Preguntas abertas para o usuario
- (ver conversa) formato de zonas, cores exactas, orde de features.

## Verificación plantilla UD Ourense 2026-27 (25/08/2026)
- 18 jugadores, valor 1,53 M€, edad media 26,2, estadio O Couto (5.625).
- Siguen (vistos): Rufo Sánchez, Santiago De Prado, Víctor Gamarra, Hugo Busto, Fernando Iglesias...
- Altas verano 2026: S. Baldrich (DEL, UCAM), Xabi Domínguez (DEL, Recreativo), Curro (CEN, Xerez).
- Bajas: Manu Núñez, Pablo Parrilla, Y. Zayzoun.
- DECISIÓN: el generador de lineup NO lleva plantilla hardcodeada. Recibe 11
  nombres + formación (los pone el admin o se scrapean de Transfermarkt).
  El once tipo cambia cada jornada; no debe fijarse en código.
- Lineup: formato 16:9 (Twitter/X), formaciones elegibles, render en backend (Pillow).

## FEITO — Xerador de lineup PNG (completa a orde acordada)
- lineup.py (Pillow): imaxe 16:9 (1600x900) para Twitter/X. Campo con franxas,
  fichas vermellas con dorsal, nomes lexibles, cabeceira coa formación, marca de auga.
- Formacións elexibles: 4-3-3, 4-4-2, 3-5-2, 5-3-2, 4-2-3-1, 3-4-3, 4-1-4-1.
- Xogadores como parámetro (o admin edítaos). Validación de nº de xogadores.
- Endpoints: POST /api/lineup.png · GET /api/formations. Probados.

## RESUMO: as 4 pezas da orde acordada están FEITAS
API ✓ · Simulador ✓ · Centro de Mando ✓ · Lineup PNG ✓
Seguinte fronte (a decidir): scraping real / sección fichaxes-rumores (admin) /
multimedia / integración Twitter / deploy (Vercel + Render).

## CORRECCIÓN plantilla (25/08/2026) — o usuario aporta a plantilla real
- ERRO previo: dei por bos Gamarra e Hugo Busto (do ano pasado). NON seguen.
- Plantilla real 2026-27 guardada en squad.js (22 xogadores con valor de mercado).
  Referencias por valor: Julio Cabrera e Álvaro Bastida (200k€).
- REGRA: a plantilla que dá o usuario manda sobre calquera scraping.

## IDEA rexistrada (para máis adiante)
- Sección "ex-ourensáns": seguimento de xogadores que pasaron pola UDO e onde xogan agora.

## AXUSTE lineup
- Facelo máis parecido á app do Avilés: máis minimalista, xogadores MÁIS GRANDES.

## FEITO — Lineup v2 (estilo Avilés, corrixido)
- Reescrito: fondo vermello sólido con degradado sutil, camisetas GRANDES co dorsal
  dentro, nomes limpos debaixo. Reparto por celdas (sen solapes). Porteiro centrado.
- Probado coa plantilla REAL 2026-27 (4-3-3: Vizoso; Noel-Labrada-Irazu-Cabrera;
  Curro-Bastida-Tejón; Gandarillas-Baldrich-Ferreiro).
- squad.js: plantilla real como fonte de datos do once.

## Sección plantilla — decisións
- Vista: cuadrícula de tarxetas (unha por xogador).
- Mostrar valor de mercado (non protagonista) + NOTA de rendemento.
- NOTA = "oRating" (marca propia, coherente con oGoals/oPts). IMPORTANTE:
  as notas de Sofascore/FlashScore veñen dun feed de eventos por xogador (de pago,
  mala cobertura en 1ª RFEF, non scrapeable fiable). Así que oRating calcúlase co
  que temos: minutos, goles, asistencias, resultado, rendemento vs modelo.
  Deixar hook para un feed mellor no futuro. Non vender como "igual a Sofascore".
- Orde de traballo acordada: 1) plantilla → 3) scraping → 2) posta a cero+calendario.

## FEITO — Sección plantilla + oRating
- rating.py: oRating (nota propia 1-10, áncora 6.0). Pondera por posición, goles,
  asistencias, resultado, portería a cero, goles encaixados. season_rating = media.
- Endpoint /api/squad: plantilla + oRating calculado das notas por partido.
  data/squad.json editable polo admin (plantilla real + match_ratings).
- udo-squad.jsx: cuadrícula de tarxetas. Filtro por liña, orde por dorsal/oRating/
  valor/idade. oRating destacado (cor: verde≥7.0, ámbar≥6.3, marrón baixo).
- Nota: oRating NON é Sofascore (feed non dispoñible en 1ª RFEF); é transparente.

SEGUINTE (orde): 3) scraping real → 2) posta a cero + calendario oficial.

## ⏸️ PAUSA — sesión cerrada (25/08/2026)
DECISIÓN PENDENTE para retomar: estratexia de scraping.
- Recomendación dada: RFEF como base fiable (limpo, legal, datos básicos) +
  complementos (BeSoccer/FlashScore) CACHEADOS e opcionais, con degradación
  elegante se fallan. Transfermarkt: só para fase de fichaxes (é o que máis banea).
- Riscos explicados por fonte: RFEF (baixo legal, básico) · FlashScore/BeSoccer
  (zona gris, prohiben scraping, bloquean bots) · Transfermarkt (o máis restritivo).
- Prioridade acordada: 1) clasificación+resultados  2) stats por xogador (oRating).
- Modo: empezar MANUAL, automatizar despois.
- O usuario decide mañá. AO RETOMAR: preguntar decisión e, segundo ela, construír
  o scraper RFEF primeiro (base), con caché en backend.

### Estado global do proxecto (todo probado e en /outputs)
FEITO: motor (elo+montecarlo), API FastAPI, dashboard, simulador, centro de mando,
xerador lineup PNG v2 (estilo Avilés), sección plantilla + oRating.
PENDENTE: scraping → posta a cero + calendario oficial → (despois) fichaxes/rumores,
multimedia, Twitter, ex-ourensáns, deploy (Vercel + Render/Railway).
BLOQUEANTE PUBLICACIÓN: poñer temporada a cero + meter calendario oficial RFEF.

## INVESTIGACIÓN de fontes de datos 1ª RFEF (26/08/2026)
Resultado da investigación pedida polo usuario (APIs, FBref, open data):

APIS que SÍ cobren 1ª RFEF (verificado):
- API-Football (api-sports.io): +1200 ligas, 1ª RFEF incluída. FREE = 100 peticións/día
  (sen tarxeta). De pago desde 19$/mes. JSON, GET-only, header x-apisports-key.
  ⭐ Mellor relación cobertura/prezo para este proxecto. Ollo: xG "inconsistente".
- Sportmonks: di cubrir "Primera Federación" end-to-end. Free tier só 2 ligas
  (danesa+escocesa) → para nós habería que pagar. Máis caro.
- FootyStats: ten "Primera Division RFEF Group 1" con datos por tempada.
- TheStatsAPI: 50$/mes, inclúe xG. Caro para uso persoal.

APIS que NON serven:
- football-data.org: free "for ever" pero só 12 grandes ligas. NON ten 1ª RFEF.
- FBref (Sports Reference): NON cobre 1ª RFEF (España só ata La Liga/Segunda).
  → IMPORTANTE: descarta a idea de sacar xG real estilo Torvik de FBref nesta
    categoría. Reforza usar o noso oGoals propio.

CONCLUSIÓN / recomendación técnica:
- Mellor opción: API-Football plan FREE (100 req/día). Para uso persoal/círculo
  pequeno abonda de sobra se CACHEAMOS no backend (clasificación/resultados cambian
  1 vez/semana). Evita scraping fráxil e é legal (API oficial de datos).
- Fallback/complemento: scraping RFEF (base limpa) + volcado manual a Excel para
  datos difíciles (idea do usuario, moi válida para o que a API non dea).
- xG real: non dispoñible fiable en 1ª RFEF por ningunha vía → usar oGoals propio.

DECISIÓN do usuario sobre scraping (hoxe):
- Acepta scraping con tempos de espera aleatorios (rate limiting).
- Alternativa válida: volcado manual a Excel subible (scraping manual) para datos difíciles.
- Poucas peticións (uso individual/círculo). Protexer con contrasinal/usuario ao inicio.

## DECISIÓN scraping/datos (26/08)
- FONTE BASE: API-Football (plan FREE) + scraping RFEF de apoio. SEN Excel de entrada.
- Excel manual: NON necesario ao inicio. O oRating xa se calcula de goles/minutos/
  resultado que dá a API. Só faría falta Excel para AXUSTAR notas a man ou datos
  cualitativos (lesionado/sancionado). Se xorde, plantilla trivial de 3-4 columnas.
- ACCESO: usuario+contrasinal POR PERSOA. Admin = usuario "david".
  → Construír: cliente API-Football (cacheado) + auth con roles (admin/user).

## FEITO — Fonte de datos (API-Football) + Autenticación (26/08)
- apifootball.py: cliente API-Football con CACHÉ en disco (TTL 6h) e modo MOCK
  para desenvolver sen chave. Degradación elegante (usa caché vella se a API falla).
  Verificado: coverage de 1ª RFEF ten standings+players+lineups pero NON
  statistics_players → confirma oRating propio. Chave en env API_FOOTBALL_KEY.
- ingest.py: adaptador API-Football → formato interno (store). Illa o provedor.
  Correr manual: `python -m app.ingest [--real]`. Probado en mock.
- auth.py: usuarios+contrasinal por persoa, hash bcrypt, JWT, roles admin/user.
  (Nota: cambiei passlib por bcrypt directo por bug de versión.)
  Usuarios creados: david (ADMIN), afeccionado (user de proba). Chave JWT_SECRET en env.
- main.py: /api/login, /api/me, /api/admin/reload (só admin). Probado todo o fluxo
  (200 login, 401 sen token, 403 user en ruta admin, 200 admin).

PENDENTE (orde orixinal): 2) posta a cero + calendario oficial (BLOQUEANTE publicación).
Despois: fichaxes/rumores (admin), multimedia, Twitter, ex-ourensáns, deploy.

## ⚠️ RECORDATORIO SEGURIDADE antes de producción
- Cambiar JWT_SECRET e contrasinais reais (os de proba son de desenvolvemento).
- Restrinxir CORS ao dominio de Vercel (agora está en "*").
- users.json NON se sobe a git (contén hashes). Engadir a .gitignore.

## ✅ RESOLTO — Posta a cero + calendario oficial (26/08)
- Descargado o PDF OFICIAL da RFEF (Primera_Federacion_Grupo_I.pdf) e parseado.
- season_2026_27.json REXENERADO A CERO: played=[], 380 partidos en remaining,
  38 xornadas, calendario oficial completo con datas. VALIDADO:
  380 partidos, 38/equipo, 20 equipos, todos os nomes canónicos ✓.
- J1 (30/08/2026): UD Ourense - SD Ponferradina (confirmado oficial).
- Verificado na API: standings a 0, matchday=J1, probs de playoff ~25% (5/20,
  correcto con forzas iniciais iguais).
- scripts/import_rfef_calendar.py: ferramenta reutilizable para reimportar o PDF.
- MODO NORMAL de actualización: API-Football (cando a liga arranque, os resultados
  entran solos vía ingest). O PDF foi só a carga inicial.
- ⚠️ BLOQUEANTE DE PUBLICACIÓN: RESOLTO. Xa se pode publicar coa temporada limpa.

### Estado global
FEITO: motor, API, dashboard, simulador, centro de mando, lineup PNG, plantilla+
oRating, cliente API-Football+ingest, auth (david admin), calendario oficial a cero.
PENDENTE: fichaxes/rumores (admin), multimedia, Twitter, ex-ourensáns, xuntar todo
nunha app navegable, deploy (Vercel + Render/Railway).

## AXUSTES aplicados (26/08, tras revisar preview)
- Escudo UDO en vez de "é" (BrandCrest, placeholder ata ter o PNG).
- Escudos na clasificación (Crest carga /escudos/{k}.png con fallback monograma).
- Playoff en AMARELO (#e0a500) en vez de azul.
- oGoals: UDO en vermello RESPECTANDO orde local/visitante (se xoga fóra, é o 2º).
- MOTOR: peso extra a partidos FÓRA (AWAY_WEIGHT=1.15). Probado: gañar fóra dá
  algo máis de forza que gañar na casa, moderado. Probs seguen sumando 1.
- Feedback usuario: sección UD Ourense "fantástica"; plantilla gústalle (fotos despois).

## 💡 IDEAS FUTURAS do usuario (para valorar e implementar máis adiante)
Seccións analíticas:
- Posibles fichaxes / xogadores da categoría destacados.
- Eficacia por Game State: rendemento en contextos concretos (ex: empatando fóra
  nos últimos 20 min). O modelo táctico cambia segundo o marcador.
- "Vitorias baleiras": menos valor a vitoria se o rival tivo expulsión temperá.
- Semellanza histórica: correlación % da UDO actual con tempadas/equipos icónicos.
- Gráficos radiais de estilo (PPDA, posesión tercio rival, eficacia defensiva).
- Game Flow: xG acumulado ao longo dos 90 min alterando prob. de vitoria.
- "Currículum/Resume Board": ponderar valor real dos puntos (gañar fóra a un
  candidato vale máis que na casa ao colista). [Conecta co AWAY_WEIGHT xa feito.]
- Táboa mestra ordenable por calquera columna (Puntos, xG, xGA, xPts).
- Filtros de temporalidade ("desde X1", "tras cambio de adestrador").

Novas FONTES de datos propostas (a valorar):
- Football-Data.co.uk (Buchdahl): CSV históricos con cuotas de peche. Sen bloqueos.
  → ideal para calibrar Poisson e validar Monte Carlo con prob. implícitas.
- ClubElo (api.clubelo.com/...): Elo baseline por CSV/URL. [OLLO: cobre 1ª RFEF? verificar]
- StatsBomb Open Data (statsbombpy): eventos alta fidelidade para CALIBRAR (non cobre
  1ª RFEF pero serve para adestrar algoritmos propios).
- Endpoints internos FotMob: JSON limpo, cobre 1ª RFEF (aliñacións, eventos, forma).
- Actas oficiais RFEF: JSON vía Network tab (sancións, minutos, tarxetas). Fonte da verdade.
- Paquetes: soccerdata / worldfootballR (xestionan caché, estandarizan extracción).

## FEITO — Preparación de DEPLOY (26/08)
- Recomendación: backend en RENDER (máis fácil de manter; dorme tras 15min, ok
  para uso persoal). Frontend en Vercel.
- render.yaml: config do backend (só clic "Apply"). JWT_SECRET auto, API_FOOTBALL_KEY
  e ALLOWED_ORIGIN a introducir na web.
- CORS restrinxido a ALLOWED_ORIGIN (env). Pendente de seguridade RESOLTO.
- Frontend: andamiaxe Vite completo (package.json, vite/tailwind/postcss config,
  index.html con título "Ourense é UD · a nosa vida" e favicon do escudo).
  BUILD PROBADO: 31 módulos, 53KB gzip, OK.
- vercel.json (SPA rewrites), .env.example (VITE_API_URL).
- public/escudos/ con README (onde poñer os PNG).
- .gitignore: NON sobe users.json, api_cache, node_modules, .env.
- DEPLOY.md: guía paso a paso só-clics (GitHub → Render → Vercel → CORS → admin).
- Backend verificado: carga cos 14 endpoints. Frontend verificado: build OK.

## ESTADO: LISTO PARA DESPREGAR
Todo o esencial + infraestrutura feito e probado. O usuario só ten que seguir
DEPLOY.md (clics). Pendente só-usuario: subir a GitHub, chave API-Football, PNG escudos.
Seccións futuras (ideas guardadas): fichaxes, ex-ourensáns, analíticas avanzadas.

## ✅ oRATING v3 — nota nova, calibrada coa liga enteira (22/12)
MOTIVO: a v2 non reflectía quen xoga mellor. Champi tiña catro 10 no colista. Medido con 5.293
actuacións (169 partidos, 20 equipos, X1-X17): a v2 premiaba dar moitos pases, e os pases
completados case non se relacionan co xG nin cos goles; ademais un medio sacaba 2,1 puntos máis
que un porteiro só polo posto (7,28 vs 5,15).

COMO FUNCIONA (idea de HQE adaptada): cada acción → goles engadidos/evitados; cada acción unha soa
vez; pase sobre o esperado segundo a zona; comparación coa media da liga no mesmo rol e minutos;
escala por percentís reais (5,5 = titular medio do seu posto).
- NOTA de tempada: media ponderada por minutos + 180' ficticios de 5,0. Provisional se <270'.
- ACHEGA: goles sobre un substituto (decil 10 dos habituais, 0,125 goles/90). Mide importancia.
- Dous niveis: completo (extracto JSON) e básico (o que xa había en Supabase).
  Correlación básico-completo por partido (≥60'): DEL 0,86 · MED 0,80 · DEF 0,66 · POR 0,17.

VALIDACIÓN (notas previas do once → resultado do partido seguinte, 139 partidos X4-X17):
            v2      v3    v3 básico   Sofascore
  dif. xG   0,18    0,37    0,29        0,30
  dif. gol  0,12    0,15    0,15        0,06
  A mellora en xG é clara (IC90 +0,07/+0,32); en goles NON é concluínte (IC90 −0,10/+0,17).
  Nota media do equipo vs puntos (Spearman, 20 equipos): v2 0,50 → v3 0,82.
  Parte da mellora vén do compoñente "equipo" (xG co xogador no campo).

DESCARTADO CON DATOS (non repetir):
- Optimizar pesos con Sobol (32.768 combinacións, axuste X4-X11, proba X12-X17): canto mellor
  no axuste, PEOR na proba (corr. −0,86). Os pesos son criterio razoado; NON tocar por un partido.
- Mesturar coa nota de Sofascore (20/35/50 %): empeora.
DESCARTADO POR DESEÑO: "max-of-K experts" (en HQE serviu para imitar a fórmula de 2K, non para
puntuar; cunha unidade común xa non fai falta).

LÍMITES: diferenzas de 0,2-0,3 na nota de tempada non significan nada (a nota é pouco estable
entre metades da tempada). Sofascore repite tiros en parte dos partidos: elimínanse por xogador+minuto.

BUGS CORRIXIDOS: a ficha sumaba os aéreos dúas veces en "% duelos"; a ficha só atopaba o nome exacto.

FICHEIROS: backend/app/{orating,odds_store,main}.py · backend/data/orating_calib.json (NOVO,
imprescindible) · backend/scripts/calibrar_orating.py (NOVO) · backend/tests/ (NOVO) ·
frontend/src/App.jsx · frontend/src/lib/{api,extractor}.js (extractor NOVO). Supabase: sen cambios de táboas.

## ✅ oRATING v3.1 — contraste coas impresións de David (22/12)
Cada percepción probouse como hipótese en TODA a liga (5.293 actuacións), non retocando partidos soltos.

CAMBIA (hai patrón):
- Erros graves (penalti, erro que dá gol, gol en propia, vermella): 0,45 → 0,15; erro que dá tiro 0,12 → 0,05.
  Cinco das notas discutidas (Tejón X6, Samu X13 e X17, Irazu X15, Baldrich X15) levaban ese golpe.
  Un penalti mandaba a nota ao percentil 4 do seu rol; Sofascore déixao no 24. Case non se repiten entre partidos.
- Definición (gol_extra) 0,50 → 0,35 e penaltis lanzados 0,60 → 0,35: fallar ocasións é pouco estable.
- Marxe de erro na ficha (±1 erro típico; un xogador varía 1,25 puntos dun partido a outro).
RESULTADO: fiabilidade entre metades da tempada 0,23 → 0,30; predición do xG seguinte igual (0,38 → 0,37);
  gol 0,16 → 0,18; notas de equipo vs puntos 0,82 → 0,81.

NON CAMBIA (probado, sen mellora): aéreos sobre o esperado, máis peso á defensa (x1,5, x2), quitar centros,
  pases clave aparte, máis peso ao volume, equipo só con xG, forma recente (vida media 3, 5, 8 partidos: peor).
- Axuste por rival e campo: o efecto existe (casa +0,34; contra a UDO a media é 6,2, contra o Bilbao Athletic 5,1) e baixa un
  pouco o erro da actuación seguinte, pero empeora a predición do equipo (0,376 → 0,362). Repetir a final de tempada.

DISPERSIÓN: a UDO é o equipo coas notas máis xuntas do grupo (desv. 0,29; o resto 0,30-0,60). NON é por ser un
  equipo baixo: Arenas, Coria e Unionistas teñen 0,48-0,54. A marxe de cada nota (~0,3) é igual á dispersión do equipo.
QUE FALTA NOS DATOS: goles anulados, regalos do porteiro que Sofascore non marca como erro (Vizoso X17), marcaxe, posición.

## ✅ NOTAS DOS 20 EQUIPOS (22/12)
- Ficha de cada equipo: sección "Xogadores e notas" (minutos, achega, nota; ordenable). Tocar un xogador abre
  a mesma ficha que na Plantilla. Na UDO, a lista sae da plantilla propia (apodos).
- Mesma fórmula e mesma escala para todos: 5,5 = titular medio do grupo no seu posto.
- CARGA SEMANAL (panel → Anterior → oRating): 1) copiar script, 2) pegalo na consola de sofascore.com,
  3) pegar o resultado ou subir o ficheiro. O panel di cantos partidos faltan e o script le SÓ eses
  (tamén os aprazados cando se xoguen). O mesmo extracto actualiza tamén a UDO.
- Táboa nova en Supabase: team_ratings (supabase_team_ratings.sql). Unha fila por equipo e partido, cos
  datos en jsonb; a nota NON se garda, recalcúlase ao ler.
- Endpoints: GET /api/team/{slug}/players · GET /api/team/{slug}/player/{id} · GET /api/admin/ratings-status.
- Comprobado: script real contra Sofascore = dataset de calibración; 169 partidos e 5.293 actuacións cargados en local.

## ✅ oRATING v3.2 — nota de tempada con escala propia (22/12)
MOTIVO (David, mirando outros equipos): a nota de tempada era a media dos partidos e quedaba toda preto do 5
(Anai Morales, 11 goles, 6,6 en ámbar); os minutos non contaban; Hugo Ríos saía dúas veces; porteiros baixos.

- NOTA DE TEMPADA: xa non é unha media. Compara a tempada de cada un coas do seu posto (percentís entre os que
  teñen ≥450'): 5,5 = habitual medio · 7,5 = 10 % mellor · 9 = 1 % mellor. É o que fai HQE co "overall".
  Ingredientes: 70 % notas de partido + 30 % goles achegados, divididos entre minutos + 2×90'×partidos do equipo.
  As notas de PARTIDO non cambian (porteiros: 0,07 de media).
- A escala corrixe o número de xornadas (con poucas, as medias dispersan máis): percentís estables coas X5, X9 e X13.
- Paradas: gol evitado 0,50 → 0,70 (dif. de goles seguinte 0,180 → 0,189; fiabilidade de porteiros 0,20 → 0,22).
- Fichas duplicadas de Sofascore: únense se mesmo equipo, nome contido no outro (≥2 palabras) e nunca coincidiron
  nun partido. Catro casos: Hugo Ríos, Álex Blanco, Ilyas El Arbaoui, Mustapha Muhammad.
- A ficha amosa tamén "Media dos partidos" e a marxe na escala nova (±1 aprox.: estirar a escala non dá máis certeza).

VALIDACIÓN (60 particións da tempada en metades): anticipa a outra metade IGUAL que a media vella
(achega 0,354 → 0,357; notas 0,375 → 0,376). Non é máis preditiva: distingue mellor. Equipo vs puntos: 0,82 → 0,82.
Os 8 xogadores que David pon arriba: percentil medio 85,5 → 89,4 (non se usaron para axustar).

NON CAMBIA (probado): máis peso a goles/xG (baixa a fiabilidade 0,30 → 0,26-0,28); acerto de pase esperado por posto
(non mellora, e Unzueta queda igual). Unzueta (62 % de pases, percentil 6 dos dianteiros; xA 0,03/90), Buján (0 goles,
percentil 94 en perdas) e Hugo Ríos (goles evitados −0,04: media exacta) non soben: os datos non o apoian.

## ✅ oRATING v3.3 — defensas de equipos frouxos e porteiros (22/12)
Tres preguntas de David antes de subir a v3.2 (a v3.3 inclúea):

1) ¿Castiga de máis aos defensas dos equipos frouxos? SI, pero non polo bloque de equipo. A nota dos defensas ía ligada á
   forza do equipo o dobre ca de Sofascore (0,56 fronte a 0,27; nos medios 0,61 e 0,54). Baixar o bloque EMPEORA a predición
   (xG 0,368 → 0,360). O que faltaba: as accións defensivas propias valían pouco. CAMBIO: x1,5 nos defensas.
   Fiabilidade dos defensas 0,29 → 0,34. Con x2 xa premia de máis aos centrais.
2) ¿Castiga de máis a quen regatea ou arrisca? NON. 253 xogadores: relación entre regates intentados e infravaloración 0,02;
   perdas −0,08 (límite do azar ≈0,13). Un regate compensa desde o 44 % de acerto; a media é 46 % (medios) e 45 % (dianteiros).
3) Porteiros: o 97-99 % da diferenza entre eles son goles evitados, e só ≈25 % diso é sinal en media tempada (campo ≈56 %).
   CAMBIOS: a) Sofascore non daba ese dato en 27 actuacións (14 na X7): calcúlase con xGOT − goles (r 0,97);
   b) un penalti parado conta a metade; c) a nota de TEMPADA do porteiro achégase ao 5,5 (x0,7).
   Probado sen mellora: máis peso a saídas, balóns altos, pase, número de paradas.
VALIDACIÓN: anticipa a outra metade da tempada mellor ca v3.2, tamén medido con Sofascore (0,312 → 0,320, en 92 % das particións).
As notas de PARTIDO cambian pouco: defensas 0,15 e porteiros 0,11 de media; medios e dianteiros, nada.
OLLO: hai que volver cargar o ficheiro da liga no panel para que os porteiros teñan os datos novos (gpr, pps).

## ✅ SCOUTING — toda a liga cruzada (22/12)

Sección nova na navegación, con dúas pestanas: **Xogadores** (talento oculto, finalización e creación,
mapa de impacto, volume e eficacia, parecidos, buscador) e **Equipos** (goles e xG, dominio, estilo, táboa).

**Como está feito.** `GET /api/scouting` manda unha soa vez os totais dos 487 xogadores e 20 equipos (42 KB
comprimidos, en memoria ata que se cargan datos novos). Os /90, percentís, filtros e parecidos calcúlaos o
navegador en `lib/scout.js`. Non hai táboas novas en Supabase. A nota é a mesma ca nas fichas (comprobado).
As pezas comúns (`Crest`, `ratingColor`…) pasaron de App.jsx a `ui.jsx`.

**Probado antes de facelo (metades da tempada ao chou, 169 partidos):**
- *Talento oculto* (<50 % dos minutos e percentil ≥75 do posto en impacto axustado): na outra metade renden
  +0,034 goles/90 sobre a media, fronte a −0,024 do resto de suplentes; mellor no 96 % das particións
  (K = 800'). Os porteiros quedan fóra: con poucos partidos a súa nota é case todo ruído.
- *Rachas*: goles − xG case non se repite (r 0,13; asistencias − xA, 0,01). O quinto que máis fallaba pasa de
  0,08 a 0,20 goles/90; o quinto en racha, de 0,43 a 0,24. O xG anticipa os goles futuros mellor ca os goles
  (0,50 fronte a 0,45); o xA, as asistencias (0,30 fronte a 0,18).
- *Parecidos*: 23 medidas pesadas pola súa fiabilidade. Recoñece ao mesmo xogador entre metades no posto
  mediano 4 de 95 (D), 2 de 104 (M), 2 de 38 (F) e 4 de 23 (G); sen pesos era peor (5, 3 e 2,7).
- *Parecidos entre compañeiros* (revisión pedida por David: Labrada–Puime): de media os compañeiros non se
  parecen máis ca o resto, pero si no primeiro posto. En defensas, 18 de 124 tiñan un compañeiro de máis
  parecido (por azar, 5). Viña de catro medidas que marca o club: pases, % de acerto, % de longos e campo onde
  pasa. O bloque "equipo con el no campo" nunca entrou. Agora réstaselles o valor dos compañeiros: D 12, M 6 e
  F 2 (azar 5, 7 e 3), e recoñece igual de ben a cada xogador entre metades. Quitar esas medidas empeoraba
  (posto mediano en D, de 4 a 7). Porteiros sen axuste: son 20 con compañeiro e non melloraba.
- *Estilo*: a intensidade mídese por cada 100 pases do rival; sen axustar é menos estable (0,48 fronte a 0,58).

**Límites.** Sofascore só dá catro postos (POR/DEF/MED/DEL): laterais e centrais van xuntos, e algún extremo sae
como MED. Non hai idade, contrato nin pé bo. Os seguidos (★) gárdanse só no navegador de cada un.

Probas: `cd backend && python -m pytest tests -q` (30) · `cd frontend && npm test` (9).

## ✅ REVISIÓN XERAL + TALENTO OCULTO XUSTO (23/12)

**Modelo e servidor**
- *Marcador previsto*: antes, todo entre 0,9 e 1,9 goles daba "1" e case todo saía 1-1. Agora: primeiro o signo
  (empate se local e visitante están a menos de 10 puntos) e, entre os marcadores case igual de probables (≥80 % do
  mellor), o máis parecido aos goles esperados. 169 partidos, só con datos previos a cada xornada: exacto 14,8 %
  (antes 13,0), signo 42,6 % (antes 29,6). Con cuotas, a rexilla axústase a elas: marcador, signo e barras nunca se
  contradín. Substitúe ao logit de Elo, que acertaba igual (42,9 % fronte a 43,7 % do favorito) e podía contradicir as barras.
- *oPts* (`merecidos.py`): saía das forzas do modelo e era un espello comprimido dos puntos (correlación da diferenza
  cos puntos, −0,96). Agora sae do xG de cada partido e anticipa mellor os puntos seguintes (0,40 fronte a 0,13).
  Lugo pasa de −10,2 a −6,3; UDO, de +7,1 a +5,0. En gris, diferenzas de ata 0,77·√partidos (o normal no grupo).
- *Simulación* con matrices: mesmo resultado (±1 punto) e ~15× máis rápida. Obxectivos xa non simula dúas veces.
- *Aprazados*: un partido atrasado xa non tapa a xornada seguinte (Xornada só amosaba o Zamora–Barakaldo).
- *Currículum*: reparte os mesmos puntos que hai na táboa (antes case todos saían gañando polo extra de fóra).
- *Informe PDF*: as claves do rival comparaban totais de tempada con limiares por partido, e un signo estaba ao
  revés: saían sempre as mesmas. Textos novos (ver abaixo) e volve caber nunha páxina.
- Novo `/api/model-record`: que se previu e que pasou, última xornada e total.

**Pantallas**: desempate oficial na clasificación (a web reordenaba por diferenza de goles); no simulador, a vitoria
visitante sumáballe a diferenza de goles ao perdedor; simulador coas opcións da UDO en directo; comparador con xG;
Xornada con data, marcadores máis probables e balance; sen datos de recheo; todo traducido; táboas lexibles en móbil.

**Scouting**
- *Talento oculto*: 20 de 26 eran dos cinco primeiros, cando os suplentes con eses minutos repártense por toda a táboa
  (posto medio 9,8). Agora quítase o bloque "equipo con el no campo" e réstase o que suman os compañeiros: 18
  nomes, 8 do top 5, e a relación entre impacto e posto do equipo pasa de −0,54 a 0,02. Na outra metade renden mellor ca o
  resto de suplentes no 85 % das particións (co impacto total, 99 %: parte do nivel do equipo é calidade real).
- *Tipo de xogador* deducido: central/lateral coincide no 95 % entre metades; medios e dianteiros, 60 % (azar 21-27 %).
- 25 puntos fortes en vez de 13, sen repetir familia; os defensas compáranse con centrais ou con laterais.

**xG no motor: probado e DESCARTADO por agora (23/12).** Regra fixada antes de mirar: entra só se mellora en
walk-forward elixindo os axustes co pasado de cada xornada.
- Walk-forward aniñado, X6–X17 (119 partidos): log-loss 1,0888 fronte a 1,0838 do actual (−0,5 %), RPS −0,7 %,
  acerto 42,0 % fronte a 43,7 %. Non pasa. Desde a X10 (79 partidos) mellora un 0,4 %, sen ser concluínte.
- Con axustes fixos 70 % xG / shrink 25: +0,6 %, pero eses números elixíronse mirando estes mesmos partidos.
- Validación cruzada por xornadas (60×3): si mellora, 1,3 %, en todas as repeticións. Usa xornadas futuras.
- **Candidato conxelado** para xulgar só con partidos novos, da X18 en diante: 70 % xG + 30 % goles, shrink 25, resto
  igual. Se nuns 100 partidos novos mellora o log-loss, entra. Non reaxustar mentres.

**Textos do informe PDF** (`report_copy.py`, reescrito): fóra o repertorio de "dominio e presión alta", que os datos
desmenten (a UDO é a que menos presiona e a que menos balón ten). Cada frase sae dun dato comparado cos 20 equipos:
puntos febles do rival (só se está entre os 7 peores nesa medida), ameazas, como pode ser o partido, e que pasa se
marca primeiro cada un (calculado co ritmo de goles previsto). Os consellos saen deses mesmos feitos, e non se
recomenda algo que a UDO faga igual de mal. Gemini xa non escribe claves: inventaba o mesmo estilo.
