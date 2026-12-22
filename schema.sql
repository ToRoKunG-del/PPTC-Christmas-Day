-- Run once on a new Supabase project. Replace <HASH> with the SHA-256 hex digest
-- of a unique random 32-byte server secret (digest the exact environment string).
begin;
create table public.reindeer_games (
  id uuid primary key,
  updated_at timestamptz not null default now(),
  state jsonb not null check (jsonb_typeof(state)='object')
);
create index reindeer_recent on public.reindeer_games(updated_at desc);
alter table public.reindeer_games enable row level security;
revoke all on public.reindeer_games from public, anon, authenticated;
grant select,insert,update on public.reindeer_games to anon;
-- The project publishable key alone cannot read or write game rows.
-- With no distinct WITH CHECK clause, the same condition applies to writes.
create policy race_server on public.reindeer_games for all to anon using (
  (select encode(sha256(convert_to(current_setting('request.headers',true)::json ->> 'x-race-secret','UTF8')),'hex')) = '<HASH>'
);
commit;
