"""
odds_store.py — Persistencia das cuotas en Supabase (PostgreSQL na nube).

Por que Supabase e non o disco de Render: o plan gratuíto de Render borra o disco
ao reiniciar/durmir, así que as cuotas metidas o martes perderíanse. Supabase
gárdaas de verdade.

Usa a API REST de Supabase (sen dependencias pesadas, só httpx que xa temos vía
FastAPI). A CLAVE SECRETA vai nunha variable de entorno de Render, NUNCA no frontend.

FALLBACK: se non hai variables de entorno de Supabase configuradas, todas as
funcións devolven None/[] e o resto do sistema segue co JSON local. Así non se
rompe nada; a persistencia actívase só cando poñas as claves en Render.

Configuración en Render (Environment):
  SUPABASE_URL     = https://<proxecto>.supabase.co
  SUPABASE_KEY     = sb_secret_xxx  (clave secreta, ou service_role legacy)

Táboa esperada en Supabase (créase co SQL que se indica no PROCESO.md):
  create table odds (
    jornada int, home text, away text,
    c_home float8, c_draw float8, c_away float8,
    updated_at timestamptz default now(),
    primary key (jornada, home, away)
  );
"""
import os
import httpx

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY", "")
TABLE = "odds"


def enabled() -> bool:
    """True se Supabase está configurado. Se non, o sistema usa o JSON local."""
    return bool(SUPABASE_URL and SUPABASE_KEY)


def _headers() -> dict:
    return {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json",
    }


def save_odds(jornada: int, entries: list[dict]) -> int:
    """
    Garda (upsert) as cuotas dunha xornada. `entries` = [{home,away,c_home,c_draw,c_away}].
    Devolve cantas se gardaron. Se Supabase non está activo, devolve 0.
    """
    if not enabled() or not entries:
        return 0
    rows = [{
        "jornada": jornada,
        "home": e["home"], "away": e["away"],
        "c_home": e["c_home"], "c_draw": e["c_draw"], "c_away": e["c_away"],
    } for e in entries]
    url = f"{SUPABASE_URL}/rest/v1/{TABLE}"
    # Prefer: resolution=merge-duplicates → upsert pola clave primaria
    headers = {**_headers(), "Prefer": "resolution=merge-duplicates,return=minimal"}
    with httpx.Client(timeout=15) as client:
        r = client.post(url, json=rows, headers=headers)
        r.raise_for_status()
    return len(rows)


def load_odds() -> dict:
    """
    Le todas as cuotas gardadas. Devolve un dict {(home,away): {home,draw,away}}
    para inxectar rápido no calendario. Se Supabase non está activo, devolve {}.
    """
    if not enabled():
        return {}
    url = f"{SUPABASE_URL}/rest/v1/{TABLE}?select=jornada,home,away,c_home,c_draw,c_away"
    try:
        with httpx.Client(timeout=15) as client:
            r = client.get(url, headers=_headers())
            r.raise_for_status()
            data = r.json()
    except Exception:
        return {}   # ante calquera fallo, seguimos co modelo só (sen cuotas)
    out = {}
    for row in data:
        out[(row["home"], row["away"])] = {
            "home": row["c_home"], "draw": row["c_draw"], "away": row["c_away"],
        }
    return out


# ---------------------------------------------------------------- match stats --
STATS_TABLE = "match_stats"


def save_stats(jornada: int, home: str, away: str,
               stats_home: dict, stats_away: dict) -> bool:
    """
    Garda (upsert) as estatísticas dun partido (xG, tiros, posesión, etc.) como
    dous JSON (local e visitante). Se Supabase non está activo, devolve False.
    """
    if not enabled():
        return False
    import json as _json
    row = {
        "jornada": jornada, "home": home, "away": away,
        "stats_home": _json.dumps(stats_home), "stats_away": _json.dumps(stats_away),
    }
    url = f"{SUPABASE_URL}/rest/v1/{STATS_TABLE}"
    headers = {**_headers(), "Prefer": "resolution=merge-duplicates,return=minimal"}
    with httpx.Client(timeout=15) as client:
        r = client.post(url, json=[row], headers=headers)
        r.raise_for_status()
    return True


def load_stats() -> list[dict]:
    """
    Le todas as estatísticas de partidos gardadas. Devolve unha lista de
    {jornada, home, away, stats_home, stats_away}. Se non hai Supabase, [].
    """
    if not enabled():
        return []
    import json as _json
    url = f"{SUPABASE_URL}/rest/v1/{STATS_TABLE}?select=jornada,home,away,stats_home,stats_away"
    try:
        with httpx.Client(timeout=15) as client:
            r = client.get(url, headers=_headers())
            r.raise_for_status()
            data = r.json()
    except Exception:
        return []
    out = []
    for row in data:
        try:
            sh = _json.loads(row["stats_home"]) if isinstance(row["stats_home"], str) else row["stats_home"]
            sa = _json.loads(row["stats_away"]) if isinstance(row["stats_away"], str) else row["stats_away"]
        except Exception:
            sh, sa = {}, {}
        out.append({"jornada": row["jornada"], "home": row["home"],
                    "away": row["away"], "stats_home": sh, "stats_away": sa})
    return out


# ---------------------------------------------------- player oRatings (UDO) ----
RATINGS_TABLE = "player_ratings"


def save_ratings(jornada: int, players: list[dict]) -> int:
    """
    Garda (upsert) os oRatings dos xogadores dunha xornada. `players` = lista de
    dicts con polo menos {name, oRating, pos, mins, goals, assists}. Devolve cantos.
    """
    if not enabled() or not players:
        return 0
    import json as _json
    rows = [{
        "jornada": jornada, "player": p["name"],
        "orating": p["oRating"], "pos": p.get("pos"), "mins": p.get("mins"),
        "detail": _json.dumps(p),
    } for p in players]
    url = f"{SUPABASE_URL}/rest/v1/{RATINGS_TABLE}"
    headers = {**_headers(), "Prefer": "resolution=merge-duplicates,return=minimal"}
    with httpx.Client(timeout=15) as client:
        r = client.post(url, json=rows, headers=headers)
        r.raise_for_status()
    return len(rows)


def load_ratings() -> list[dict]:
    """
    Le todas as actuacións gardadas: lista de {jornada, player, orating, pos, mins, detail,
    achega, completo}. A nota NON se le gardada: recalcúlase sempre desde `detail` coa
    fórmula actual, así un cambio de fórmula non obriga a volver pegar nada.
    Se non hai Supabase, [].
    """
    if not enabled():
        return []
    url = f"{SUPABASE_URL}/rest/v1/{RATINGS_TABLE}?select=jornada,player,orating,pos,mins,detail"
    try:
        import json as _json
        from . import orating as _or
        with httpx.Client(timeout=15) as client:
            r = client.get(url, headers=_headers())
            r.raise_for_status()
            rows = r.json()
    except Exception:
        return []
    for row in rows:
        det = row.get("detail")
        if isinstance(det, str):
            try:
                det = _json.loads(det)
            except Exception:
                det = None
        row["detail"] = det if isinstance(det, dict) else None
        row["achega"], row["completo"] = None, False
        if row["detail"] and "pass_ok" in row["detail"]:
            try:
                row["orating"] = _or.orating(det)
                row["achega"] = _or.achega(det)
                row["completo"] = bool(det.get("s"))
            except Exception as exc:
                print(f"[orating] non se puido recalcular {row.get('player')} X{row.get('jornada')}: {exc}")
    return rows


def delete_ratings_except(jornada: int, keep: list[str]) -> int:
    """Borra da xornada as filas de xogadores que non están en `keep` (nomes vellos/duplicados)."""
    if not enabled() or not keep:
        return 0
    old = [r["player"] for r in load_ratings() if r["jornada"] == jornada and r["player"] not in keep]
    with httpx.Client(timeout=15) as client:
        for name in old:
            r = client.delete(f"{SUPABASE_URL}/rest/v1/{RATINGS_TABLE}", headers=_headers(),
                              params={"jornada": f"eq.{jornada}", "player": f"eq.{name}"})
            r.raise_for_status()
    return len(old)


# ------------------------------------------------ oRatings dos 20 equipos -----
TEAM_RATINGS_TABLE = "team_ratings"


def save_team_ratings(rows: list[dict]) -> int:
    """Garda (upsert) actuacións por equipo e partido: [{jornada, team, event_id, players}]."""
    if not enabled() or not rows:
        return 0
    headers = {**_headers(), "Prefer": "resolution=merge-duplicates,return=minimal"}
    with httpx.Client(timeout=30) as client:
        r = client.post(f"{SUPABASE_URL}/rest/v1/{TEAM_RATINGS_TABLE}", json=rows, headers=headers)
        if r.status_code == 404:
            raise RuntimeError("falta a táboa team_ratings: executa supabase_team_ratings.sql en Supabase")
        r.raise_for_status()
    return len(rows)


def load_team_ratings(team: str) -> list[dict]:
    """Partidos dun equipo: [{jornada, players}]. [] se non hai datos, táboa ou Supabase."""
    return _get_team_ratings({"select": "jornada,players", "team": f"eq.{team}"})


def load_all_team_ratings() -> list[dict]:
    """Todos os partidos dos 20 equipos: [{jornada, team, event_id, players}]."""
    return _get_team_ratings({"select": "jornada,team,event_id,players"})


def load_team_ratings_index() -> list[dict]:
    """Que hai cargado, sen os datos: [{jornada, team, event_id}]."""
    return _get_team_ratings({"select": "jornada,team,event_id"})


def _get_team_ratings(params: dict) -> list[dict]:
    if not enabled():
        return []
    try:
        with httpx.Client(timeout=20) as client:
            r = client.get(f"{SUPABASE_URL}/rest/v1/{TEAM_RATINGS_TABLE}", headers=_headers(), params=params)
            r.raise_for_status()
            return r.json()
    except Exception as exc:
        print(f"[team_ratings] non se puido ler: {exc}")
        return []


# ------------------------------------------------- squad meta (edición admin) --
SQUAD_TABLE = "squad_meta"


def save_squad_meta(players: list[dict]) -> int:
    """
    Garda (upsert) os datos editables da plantilla: apodo (nome no frontend), dorsal,
    posición, nota/adxectivo, e se é un fichaxe. Clave: name (o nome de Sofascore, ou
    o nome dado para fichaxes). Devolve cantos.
    """
    if not enabled() or not players:
        return 0
    rows = [{
        "name": p["name"],
        "nick": p.get("nick"), "dorsal": p.get("dorsal"),
        "pos": p.get("pos"), "note": p.get("note"),
        "alias": p.get("alias"),   # nome(s) alternativos para casar co volcado de Sofascore
        "hidden": bool(p.get("hidden", False)),   # ocultar da plantilla (borrado lóxico)
        "signing": bool(p.get("signing", False)),
    } for p in players]
    url = f"{SUPABASE_URL}/rest/v1/{SQUAD_TABLE}"
    headers = {**_headers(), "Prefer": "resolution=merge-duplicates,return=minimal"}
    with httpx.Client(timeout=15) as client:
        r = client.post(url, json=rows, headers=headers)
        r.raise_for_status()
    return len(rows)


def load_squad_meta() -> list[dict]:
    """Le os datos editables da plantilla. Se non hai Supabase, []."""
    if not enabled():
        return []
    url = f"{SUPABASE_URL}/rest/v1/{SQUAD_TABLE}?select=name,nick,dorsal,pos,note,alias,hidden,signing"
    try:
        with httpx.Client(timeout=15) as client:
            r = client.get(url, headers=_headers())
            r.raise_for_status()
            return r.json()
    except Exception:
        return []


def delete_squad_meta(name: str) -> bool:
    """Borra un xogador engadido (fichaxe) da táboa squad_meta."""
    if not enabled():
        return False
    import urllib.parse
    q = urllib.parse.quote(name)
    url = f"{SUPABASE_URL}/rest/v1/{SQUAD_TABLE}?name=eq.{q}"
    with httpx.Client(timeout=15) as client:
        r = client.delete(url, headers=_headers())
        r.raise_for_status()
    return True


# ---------------------------------------------- resultados por partido -------
# Cada partido ten estado independente: "played" (con goles) ou "postponed".
# Isto fai que os aprazamentos e a carga parcial NON descuadren nada: non se
# razoa por "xornada completa" senón partido a partido.
RESULTS_TABLE = "match_results"


def save_result(jornada: int, home: str, away: str,
                hg: int | None, ag: int | None, status: str = "played") -> bool:
    """
    Garda (upsert) o resultado dun partido. status: "played" (con hg/ag) ou
    "postponed" (aprazado, sen goles). Clave: jornada+home+away.
    """
    if not enabled():
        return False
    row = {"jornada": jornada, "home": home, "away": away,
           "hg": hg, "ag": ag, "status": status}
    url = f"{SUPABASE_URL}/rest/v1/{RESULTS_TABLE}"
    headers = {**_headers(), "Prefer": "resolution=merge-duplicates,return=minimal"}
    with httpx.Client(timeout=15) as client:
        r = client.post(url, json=[row], headers=headers)
        r.raise_for_status()
    return True


def delete_result(jornada: int, home: str, away: str) -> bool:
    """Borra un resultado (para volver a marcalo como pendente)."""
    if not enabled():
        return False
    import urllib.parse
    q = lambda s: urllib.parse.quote(str(s))
    url = (f"{SUPABASE_URL}/rest/v1/{RESULTS_TABLE}"
           f"?jornada=eq.{q(jornada)}&home=eq.{q(home)}&away=eq.{q(away)}")
    with httpx.Client(timeout=15) as client:
        r = client.delete(url, headers=_headers())
        r.raise_for_status()
    return True


def load_results() -> list[dict]:
    """
    Le todos os resultados/aprazamentos gardados a man. Devolve lista de
    {jornada, home, away, hg, ag, status}. Sen Supabase, [].
    """
    if not enabled():
        return []
    url = f"{SUPABASE_URL}/rest/v1/{RESULTS_TABLE}?select=jornada,home,away,hg,ag,status"
    try:
        with httpx.Client(timeout=15) as client:
            r = client.get(url, headers=_headers())
            r.raise_for_status()
            return r.json()
    except Exception:
        return []


# ------------------------------------------------- aliñacións (once inicial) --
# Garda o once por xornada: formación + lista de jugadores coa súa posición no campo.
# Estrutura players: [{"name","x","y","slot"}], onde x/y son % dentro do campo.
LINEUP_TABLE = "lineups"


def save_lineup(jornada: int, formation: str, players: list[dict],
                is_home: bool | None = None, rival: str | None = None) -> bool:
    """Garda (upsert) a aliñación dunha xornada. Clave: jornada."""
    if not enabled():
        return False
    import json as _json
    row = {"jornada": jornada, "formation": formation,
           "players": _json.dumps(players),
           "is_home": is_home, "rival": rival}
    url = f"{SUPABASE_URL}/rest/v1/{LINEUP_TABLE}"
    headers = {**_headers(), "Prefer": "resolution=merge-duplicates,return=minimal"}
    with httpx.Client(timeout=15) as client:
        r = client.post(url, json=[row], headers=headers)
        r.raise_for_status()
    return True


def load_lineup(jornada: int) -> dict | None:
    """Le a aliñación dunha xornada. None se non existe."""
    if not enabled():
        return None
    url = (f"{SUPABASE_URL}/rest/v1/{LINEUP_TABLE}"
           f"?jornada=eq.{jornada}&select=jornada,formation,players,is_home,rival")
    try:
        import json as _json
        with httpx.Client(timeout=15) as client:
            r = client.get(url, headers=_headers())
            r.raise_for_status()
            rows = r.json()
            if not rows:
                return None
            row = rows[0]
            p = row.get("players")
            if isinstance(p, str):
                row["players"] = _json.loads(p)
            return row
    except Exception:
        return None


def load_all_lineups() -> list[dict]:
    """Le todas as aliñacións gardadas (para saber que xornadas teñen once)."""
    if not enabled():
        return []
    url = f"{SUPABASE_URL}/rest/v1/{LINEUP_TABLE}?select=jornada,formation,is_home,rival"
    try:
        with httpx.Client(timeout=15) as client:
            r = client.get(url, headers=_headers())
            r.raise_for_status()
            return r.json()
    except Exception:
        return []


# ---------------------------------------------- análise pre-game (informe) ---
# Texto libre que o admin pega para xerar a 2ª páxina do informe (análise táctico
# do rival con datos reais). Unha por xornada.
ANALYSIS_TABLE = "match_analysis"


def save_analysis(jornada: int, text: str) -> bool:
    """Garda (upsert) o texto de análise pre-game dunha xornada."""
    if not enabled():
        return False
    row = {"jornada": jornada, "analysis": text}
    url = f"{SUPABASE_URL}/rest/v1/{ANALYSIS_TABLE}"
    headers = {**_headers(), "Prefer": "resolution=merge-duplicates,return=minimal"}
    with httpx.Client(timeout=15) as client:
        r = client.post(url, json=[row], headers=headers)
        r.raise_for_status()
    return True


def load_analysis(jornada: int) -> str | None:
    """Le o texto de análise pre-game dunha xornada. None se non existe."""
    if not enabled():
        return None
    url = f"{SUPABASE_URL}/rest/v1/{ANALYSIS_TABLE}?jornada=eq.{jornada}&select=analysis"
    try:
        with httpx.Client(timeout=15) as client:
            r = client.get(url, headers=_headers())
            r.raise_for_status()
            rows = r.json()
            return rows[0]["analysis"] if rows else None
    except Exception:
        return None
