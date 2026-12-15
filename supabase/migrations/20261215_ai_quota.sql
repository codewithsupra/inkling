-- AI quota, usage log and consent. Run in the Supabase SQL editor.

create table if not exists ai_limits (
  id boolean primary key default true check (id),
  daily_per_user int not null default 30,
  burst_per_minute int not null default 5,
  global_daily int not null default 500
);
insert into ai_limits (id) values (true) on conflict do nothing;

create table if not exists ai_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  consented_at timestamptz
);

create table if not exists ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('assist', 'ask', 'index')),
  tokens_in int,
  tokens_out int,
  latency_ms int,
  outcome text,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_user_time on ai_usage (user_id, created_at desc);

create table if not exists ai_global_usage (
  day date primary key,
  count int not null default 0
);

alter table ai_limits enable row level security;
alter table ai_usage enable row level security;
alter table ai_global_usage enable row level security;
alter table ai_settings enable row level security;
-- ai_limits, ai_usage, ai_global_usage: no policies, so only the security-definer functions touch them.

drop policy if exists "own consent read" on ai_settings;
drop policy if exists "own consent insert" on ai_settings;
drop policy if exists "own consent update" on ai_settings;
create policy "own consent read" on ai_settings for select to authenticated using (user_id = auth.uid());
create policy "own consent insert" on ai_settings for insert to authenticated with check (user_id = auth.uid());
create policy "own consent update" on ai_settings for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function consume_quota(p_kind text, p_byok boolean default false)
returns table (allowed boolean, reason text, remaining int, reset_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  lim ai_limits;
  day_start timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  used_today int;
  used_minute int;
  g int;
begin
  if uid is null then
    return query select false, 'no_consent', 0, now();
    return;
  end if;
  if p_kind not in ('assist', 'ask') then
    raise exception 'invalid kind';
  end if;

  select * into lim from ai_limits limit 1;
  perform pg_advisory_xact_lock(hashtext(uid::text));

  if not exists (select 1 from ai_settings where user_id = uid and consented_at is not null) then
    return query select false, 'no_consent', 0, day_start + interval '1 day';
    return;
  end if;

  select count(*) into used_today from ai_usage
    where user_id = uid and kind in ('assist', 'ask') and created_at >= day_start;
  if not p_byok and used_today >= lim.daily_per_user then
    return query select false, 'daily', 0, day_start + interval '1 day';
    return;
  end if;

  select count(*) into used_minute from ai_usage
    where user_id = uid and kind in ('assist', 'ask') and created_at >= now() - interval '1 minute';
  if used_minute >= lim.burst_per_minute then
    return query select false, 'burst', lim.daily_per_user - used_today, now() + interval '1 minute';
    return;
  end if;

  if p_byok then
    g := 0;  -- user's own key: skip the shared global budget
  else
    insert into ai_global_usage (day, count) values (current_date, 1)
      on conflict (day) do update set count = ai_global_usage.count + 1
      where ai_global_usage.count < lim.global_daily
      returning count into g;
  end if;
  if g is null then
    return query select false, 'capacity', lim.daily_per_user - used_today, day_start + interval '1 day';
    return;
  end if;

  insert into ai_usage (user_id, kind, outcome) values (uid, p_kind, 'pending');
  return query select true, 'ok', lim.daily_per_user - used_today - 1, day_start + interval '1 day';
end $$;

create or replace function record_usage(
  p_kind text, p_tokens_in int, p_tokens_out int, p_latency_ms int, p_outcome text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  row_id bigint;
begin
  if uid is null then return; end if;
  select id into row_id from ai_usage
    where user_id = uid and kind = p_kind and outcome = 'pending'
    order by created_at desc limit 1;
  if row_id is null then
    insert into ai_usage (user_id, kind, tokens_in, tokens_out, latency_ms, outcome)
      values (uid, p_kind, p_tokens_in, p_tokens_out, p_latency_ms, p_outcome);
  else
    update ai_usage set tokens_in = p_tokens_in, tokens_out = p_tokens_out,
      latency_ms = p_latency_ms, outcome = p_outcome where id = row_id;
  end if;
end $$;

revoke execute on function consume_quota(text, boolean) from public, anon;
revoke execute on function record_usage(text, int, int, int, text) from public, anon;
grant execute on function consume_quota(text, boolean) to authenticated;
grant execute on function record_usage(text, int, int, int, text) to authenticated;
