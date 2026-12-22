-- oRating dos 20 equipos: unha fila por equipo e partido (os xogadores van en jsonb).
-- Execútase UNHA vez en Supabase → SQL Editor. Repetilo non borra nada.
create table if not exists team_ratings (
  jornada    int    not null,
  team       text   not null,
  event_id   bigint,
  players    jsonb  not null,
  updated_at timestamptz default now(),
  primary key (jornada, team)
);
alter table team_ratings enable row level security;
