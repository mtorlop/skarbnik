begin;
create table if not exists public.skarbnik_state (
 user_id uuid primary key references auth.users(id) on delete cascade,
 state jsonb not null,
 rev bigint not null default 0
);
alter table public.skarbnik_state enable row level security;
revoke all on public.skarbnik_state from public, anon, authenticated;
grant select, insert, update on public.skarbnik_state to authenticated;
drop policy if exists "Read own data" on public.skarbnik_state;
drop policy if exists "Insert own data" on public.skarbnik_state;
drop policy if exists "Update own data" on public.skarbnik_state;
create policy "Read own data" on public.skarbnik_state for select to authenticated using ((select auth.uid())=user_id);
create policy "Insert own data" on public.skarbnik_state for insert to authenticated with check ((select auth.uid())=user_id);
create policy "Update own data" on public.skarbnik_state for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
commit;
