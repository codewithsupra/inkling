-- Run in the Supabase SQL editor AFTER 20261215_ai_quota.sql. Everything is rolled back.
begin;

do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  r record;
  i int;
begin
  insert into auth.users (id, instance_id, aud, role, email)
  values (a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', a || '@test.local'),
         (b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', b || '@test.local');

  update ai_limits set daily_per_user = 30, burst_per_minute = 5, global_daily = 500;

  -- no consent
  perform set_config('request.jwt.claim.sub', a::text, true);
  select * into r from consume_quota('assist');
  if r.allowed or r.reason <> 'no_consent' then raise exception 'expected no_consent, got %', r.reason; end if;

  -- consent, remaining decrements
  insert into ai_settings (user_id, consented_at) values (a, now()), (b, now());
  select * into r from consume_quota('assist');
  if not r.allowed or r.remaining <> 29 then raise exception 'expected allowed/29, got % / %', r.allowed, r.remaining; end if;

  -- burst: calls 2..5 allowed, 6th denied
  for i in 2..5 loop
    select * into r from consume_quota('assist');
    if not r.allowed then raise exception 'call % should be allowed', i; end if;
  end loop;
  select * into r from consume_quota('assist');
  if r.allowed or r.reason <> 'burst' then raise exception 'expected burst, got %', r.reason; end if;

  -- user B unaffected by A
  perform set_config('request.jwt.claim.sub', b::text, true);
  select * into r from consume_quota('ask');
  if not r.allowed or r.remaining <> 29 then raise exception 'B should have 29 left, got %', r.remaining; end if;

  -- daily: age A's rows out of the burst window, fill to 30, 31st denied
  perform set_config('request.jwt.claim.sub', a::text, true);
  update ai_usage set created_at = now() - interval '2 minutes' where user_id = a;
  insert into ai_usage (user_id, kind, outcome, created_at)
    select a, 'assist', 'ok', now() - interval '2 minutes' from generate_series(1, 25);
  select * into r from consume_quota('assist');
  if r.allowed or r.reason <> 'daily' or r.remaining <> 0 then raise exception 'expected daily/0, got %/%', r.reason, r.remaining; end if;

  -- global cap
  update ai_limits set global_daily = 1;
  perform set_config('request.jwt.claim.sub', b::text, true);
  select * into r from consume_quota('ask');
  if r.allowed or r.reason <> 'capacity' then raise exception 'expected capacity, got %', r.reason; end if;

  -- BYOK skips daily and global caps (A is over daily and global is 1)
  perform set_config('request.jwt.claim.sub', a::text, true);
  update ai_usage set created_at = now() - interval '2 minutes' where user_id = a;
  select * into r from consume_quota('assist', true);
  if not r.allowed then raise exception 'byok should bypass daily/global, got %', r.reason; end if;
end $$;

rollback;
select 'ok';
