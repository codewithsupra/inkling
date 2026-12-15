-- TEMPLATE: replace <PROJECT_REF> and <INDEX_WEBHOOK_SECRET> (the value of the INDEX_WEBHOOK_SECRET
-- Supabase secret), then run in the SQL editor. Do not commit the filled-in copy.
-- Uses pg_net directly, so it works without the dashboard's Database Webhooks feature.
-- net.http_post is asynchronous: saving a page never waits for indexing.
create extension if not exists pg_net with schema extensions;

create or replace function public.notify_index_page() returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform net.http_post(
    url := 'https://<PROJECT_REF>.supabase.co/functions/v1/index-page',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-webhook-secret', '<INDEX_WEBHOOK_SECRET>'
    ),
    body := jsonb_build_object('type', tg_op, 'record', jsonb_build_object('id', new.id)),
    timeout_milliseconds := 5000
  );
  return new;
end $$;

revoke execute on function public.notify_index_page() from public, anon, authenticated;

drop trigger if exists index_page_on_change on public.pages;
create trigger index_page_on_change
  after insert or update of title, nodes on public.pages
  for each row execute function public.notify_index_page();
