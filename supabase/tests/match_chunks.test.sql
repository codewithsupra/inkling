-- Run AFTER 20261215_page_chunks.sql. Everything is rolled back.
begin;

do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  pa bigint;
  pb bigint;
  e extensions.vector(384) := (select array_agg(0.1::float4)::extensions.vector from generate_series(1, 384));
  n int;
begin
  insert into auth.users (id, instance_id, aud, role, email) values
    (a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', a || '@t.local'),
    (b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', b || '@t.local');
  insert into pages (slug, title, nodes, created_by) values ('a-' || a, 'A page', '[]', a) returning id into pa;
  insert into pages (slug, title, nodes, created_by) values ('b-' || b, 'B page', '[]', b) returning id into pb;
  insert into page_chunks (page_id, user_id, position, content, content_hash, embedding)
    values (pa, a, 0, 'a secret', 'h1', e), (pb, b, 0, 'b secret', 'h2', e);

  set local role authenticated;

  perform set_config('request.jwt.claim.sub', a::text, true);
  select count(*) into n from match_chunks(e, 6);
  if n <> 1 then raise exception 'user A should see exactly 1 chunk, saw %', n; end if;
  if exists (select 1 from match_chunks(e, 6) where content = 'b secret') then
    raise exception 'user A saw user B content';
  end if;

  -- a user cannot plant a chunk pointing at someone else's page
  begin
    insert into page_chunks (page_id, user_id, position, content, content_hash, embedding)
      values (pb, a, 9, 'planted', 'h3', e);
    raise exception 'user A should not be able to insert into page_chunks';
  exception when insufficient_privilege then null;
  end;

  reset role;
  delete from pages where id = pa;
  select count(*) into n from page_chunks where page_id = pa;
  if n <> 0 then raise exception 'chunks should cascade-delete with the page, found %', n; end if;
end $$;

rollback;
select 'ok';
