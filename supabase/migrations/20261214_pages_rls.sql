-- Row Level Security for the pages table.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Each signed-in user can only see and change rows where created_by is their own id.

alter table public.pages enable row level security;

drop policy if exists "pages: select own" on public.pages;
create policy "pages: select own"
  on public.pages for select to authenticated
  using (created_by = auth.uid());

drop policy if exists "pages: insert own" on public.pages;
create policy "pages: insert own"
  on public.pages for insert to authenticated
  with check (created_by = auth.uid());

drop policy if exists "pages: update own" on public.pages;
create policy "pages: update own"
  on public.pages for update to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

drop policy if exists "pages: delete own" on public.pages;
create policy "pages: delete own"
  on public.pages for delete to authenticated
  using (created_by = auth.uid());
