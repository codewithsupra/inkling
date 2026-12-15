-- pages.nodes is json (not jsonb) in this project: cast so the declared jsonb return type matches.
create or replace function index_page_snapshot(p_page_id bigint)
returns table (id bigint, title text, nodes jsonb, created_by uuid, digest text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.title, p.nodes::jsonb, p.created_by,
         md5(coalesce(p.title, '') || coalesce(p.nodes::text, ''))
  from pages p where p.id = p_page_id;
$$;

revoke execute on function index_page_snapshot(bigint) from public, anon, authenticated;
grant execute on function index_page_snapshot(bigint) to service_role;
