-- Image storage for Inkling (covers and image blocks).
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

-- A public bucket: images load with a plain <img src>. File paths contain a
-- random UUID, so they can't be guessed, but anyone holding a URL can view it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'page-assets',
  'page-assets',
  true,
  5242880, -- 5 MB
  array['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'image/svg+xml']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Files live under "<user id>/<page id>/<file>". Signed-in users may only
-- write inside their own folder.
drop policy if exists "page-assets: users upload to own folder" on storage.objects;
create policy "page-assets: users upload to own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'page-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "page-assets: users update own files" on storage.objects;
create policy "page-assets: users update own files"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'page-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "page-assets: users delete own files" on storage.objects;
create policy "page-assets: users delete own files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'page-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
