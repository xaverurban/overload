-- Urban Workout sync storage.
--
-- One table holds every synced row as JSON, keyed by (user, table, id). The app's local
-- database (IndexedDB) stays the source of truth; this is a backup and sync layer.
-- Row Level Security limits every operation to the signed-in user's own rows, so the public
-- anon key can't read or write anyone else's data.

create table if not exists public.sync_rows (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  table_name text not null check (char_length(table_name) between 1 and 40),
  id text not null check (char_length(id) between 1 and 100),
  -- The row as the app stores it; null once deleted (deletions sync as soft deletes).
  data jsonb,
  -- When the change was made on the device; decides conflicts (last write wins per row).
  client_updated_at timestamptz not null,
  -- Set by the server on every accepted write; the pull cursor.
  server_updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, table_name, id),
  -- Keep single rows small (custom-exercise photos are capped at 200 KB on the device).
  constraint sync_rows_data_size check (data is null or pg_column_size(data) <= 400000)
);

create index if not exists sync_rows_pull on public.sync_rows (user_id, server_updated_at);

alter table public.sync_rows enable row level security;

drop policy if exists "Own rows: read" on public.sync_rows;
create policy "Own rows: read" on public.sync_rows
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Own rows: insert" on public.sync_rows;
create policy "Own rows: insert" on public.sync_rows
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "Own rows: update" on public.sync_rows;
create policy "Own rows: update" on public.sync_rows
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Own rows: delete" on public.sync_rows;
create policy "Own rows: delete" on public.sync_rows
  for delete to authenticated using (user_id = (select auth.uid()));

-- Last write wins per row, by the device's clock: an update carrying an older
-- client_updated_at than the stored row is skipped. Accepted writes get a fresh
-- server_updated_at so other devices pull them.
create or replace function public.sync_rows_lww()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.client_updated_at < old.client_updated_at then
    return null;
  end if;
  new.server_updated_at := now();
  return new;
end;
$$;

drop trigger if exists sync_rows_lww on public.sync_rows;
create trigger sync_rows_lww
  before insert or update on public.sync_rows
  for each row execute function public.sync_rows_lww();

-- Nothing for anonymous visitors.
revoke all on public.sync_rows from anon;
grant select, insert, update, delete on public.sync_rows to authenticated;
