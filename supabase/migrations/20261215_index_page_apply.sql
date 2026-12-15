-- Server-only helpers for the index-page Edge Function (service role). Run in the SQL editor.

create or replace function index_page_snapshot(p_page_id bigint)
returns table (id bigint, title text, nodes jsonb, created_by uuid, digest text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.title, p.nodes, p.created_by, md5(coalesce(p.title, '') || coalesce(p.nodes::text, ''))
  from pages p where p.id = p_page_id;
$$;

-- Returns false when the page changed (or a kept chunk was replaced) since the caller read it,
-- so the caller re-reads and retries. One transaction + a per-page lock = no duplicate rows.
create or replace function index_page_apply(
  p_page_id bigint,
  p_user_id uuid,
  p_digest text,
  p_keep jsonb,   -- [{"position":0,"hash":"..."}]
  p_rows jsonb    -- [{"position":1,"block_ids":["a"],"content":"..","content_hash":"..","embedding":"[0.1,...]"}]
) returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  current_digest text;
  owner uuid;
begin
  perform pg_advisory_xact_lock(p_page_id);

  select md5(coalesce(p.title, '') || coalesce(p.nodes::text, '')), p.created_by into current_digest, owner
    from pages p where p.id = p_page_id;
  if not found then return true; end if;                 -- page deleted: cascade already cleaned up
  if owner is distinct from p_user_id or current_digest is distinct from p_digest then return false; end if;

  if exists (
    select 1 from jsonb_to_recordset(p_keep) as k(position int, hash text)
    where not exists (
      select 1 from page_chunks c
      where c.page_id = p_page_id and c.position = k.position and c.content_hash = k.hash
    )
  ) then return false; end if;

  delete from page_chunks c
  where c.page_id = p_page_id
    and c.position not in (
      select position from jsonb_to_recordset(p_keep) as k(position int, hash text)
      union
      select position from jsonb_to_recordset(p_rows) as r(position int)
    );

  insert into page_chunks (page_id, user_id, position, block_ids, content, content_hash, embedding)
  select p_page_id, p_user_id, r.position, r.block_ids, r.content, r.content_hash, r.embedding::extensions.vector
  from jsonb_to_recordset(p_rows) as r(
    position int, block_ids text[], content text, content_hash text, embedding text
  )
  on conflict (page_id, position) do update set
    block_ids = excluded.block_ids,
    content = excluded.content,
    content_hash = excluded.content_hash,
    embedding = excluded.embedding,
    user_id = excluded.user_id;

  return true;
end $$;

revoke execute on function index_page_snapshot(bigint) from public, anon, authenticated;
revoke execute on function index_page_apply(bigint, uuid, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function index_page_snapshot(bigint) to service_role;
grant execute on function index_page_apply(bigint, uuid, text, jsonb, jsonb) to service_role;
