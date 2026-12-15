-- Retrieval store for "Ask your workspace". Run in the Supabase SQL editor.
create extension if not exists vector with schema extensions;

create table if not exists page_chunks (
  id bigint generated always as identity primary key,
  page_id bigint not null references pages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  position int not null,
  block_ids text[] not null default '{}',
  content text not null,
  content_hash text not null,
  embedding extensions.vector(384) not null,
  unique (page_id, position)
);

create index if not exists page_chunks_embedding_hnsw
  on page_chunks using hnsw (embedding extensions.vector_cosine_ops);
create index if not exists page_chunks_user on page_chunks (user_id);

alter table page_chunks enable row level security;

drop policy if exists "own chunks select" on page_chunks;
drop policy if exists "own chunks insert" on page_chunks;
drop policy if exists "own chunks update" on page_chunks;
drop policy if exists "own chunks delete" on page_chunks;
-- Users may only READ their chunks. Only index-page (service role) writes, so nobody can plant a row
-- pointing at another user's page_id (foreign keys ignore RLS) and have it filled with that user's text.
create policy "own chunks select" on page_chunks for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on page_chunks from authenticated, anon;

-- SECURITY INVOKER (the default): runs as the caller, so RLS on page_chunks and pages applies.
create or replace function match_chunks(query_embedding extensions.vector(384), match_count int default 6)
returns table (
  page_id bigint, slug text, title text, block_ids text[], content text, similarity float
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select c.page_id, p.slug, p.title, c.block_ids, c.content,
         1 - (c.embedding <=> query_embedding) as similarity
  from page_chunks c
  join pages p on p.id = c.page_id
  -- explicit owner filter: lets the planner use page_chunks_user and sort exactly, instead of an
  -- HNSW scan over every user's rows that RLS would thin out afterwards (recall collapse at scale)
  where c.user_id = (select auth.uid())
  order by c.embedding <=> query_embedding
  limit least(match_count, 20);
$$;

grant execute on function match_chunks(extensions.vector, int) to authenticated;
revoke execute on function match_chunks(extensions.vector, int) from anon, public;
