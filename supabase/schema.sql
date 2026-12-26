-- Mein Planer: verschlüsselte Dokumente, nur für den eigenen Login lesbar
create table if not exists public.docs (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (char_length(id) between 1 and 80),
  box jsonb not null check (pg_column_size(box) < 2000000),
  ts bigint not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.docs enable row level security;
drop policy if exists "docs_select_own" on public.docs;
drop policy if exists "docs_insert_own" on public.docs;
drop policy if exists "docs_update_own" on public.docs;
drop policy if exists "docs_delete_own" on public.docs;
create policy "docs_select_own" on public.docs for select to authenticated using ((select auth.uid()) = user_id);
create policy "docs_insert_own" on public.docs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "docs_update_own" on public.docs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "docs_delete_own" on public.docs for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.docs from anon;

-- Nur speichern, wenn der Stand neuer ist (verhindert, dass ein altes Gerät Neues überschreibt)
create or replace function public.put_doc(p_id text, p_box jsonb, p_ts bigint)
returns bigint language sql security invoker set search_path = public as $$
  insert into public.docs (user_id, id, box, ts) values (auth.uid(), p_id, p_box, p_ts)
  on conflict (user_id, id) do update set box = excluded.box, ts = excluded.ts, updated_at = now()
  where public.docs.ts < excluded.ts
  returning ts;
$$;
revoke execute on function public.put_doc(text, jsonb, bigint) from anon, public;
grant execute on function public.put_doc(text, jsonb, bigint) to authenticated;

-- Keep-alive: enthält keine persönlichen Daten
create table if not exists public.keepalive (id int primary key, note text);
insert into public.keepalive values (1, 'ping') on conflict do nothing;
alter table public.keepalive enable row level security;
drop policy if exists "keepalive_read" on public.keepalive;
create policy "keepalive_read" on public.keepalive for select to anon, authenticated using (true);

-- Live-Updates zwischen Geräten
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'docs') then
    alter publication supabase_realtime add table public.docs;
  end if;
end $$;
select 'ok' as status, (select count(*) from public.keepalive) as keepalive_rows;

-- Freigaben (zweiter Schritt)
grant usage on schema public to anon, authenticated;
grant select on public.keepalive to anon, authenticated;
grant select, insert, update, delete on public.docs to authenticated;
