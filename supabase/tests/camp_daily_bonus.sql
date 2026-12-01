-- Check for 20261203110000_camp_daily_bonus.sql. Everything is rolled back; any failed assert stops the run.
begin;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-0000000000e1', 'banner@example.test'),
  ('a0000000-0000-0000-0000-0000000000e2', 'plain@example.test');
insert into profiles (id, player_name, auth_user_id, player_id, coins) values
  ('b0000000-0000-0000-0000-0000000000e1', 'BannerMan', 'a0000000-0000-0000-0000-0000000000e1', 'a0000000-0000-0000-0000-0000000000e1', 0),
  ('b0000000-0000-0000-0000-0000000000e2', 'PlainMan', 'a0000000-0000-0000-0000-0000000000e2', 'a0000000-0000-0000-0000-0000000000e2', 0);
insert into siege_camps (user_id, flag) values ('a0000000-0000-0000-0000-0000000000e1', 3);
-- a row that only holds chest stones (not imported) gives nothing
insert into siege_camps (user_id, flag, imported) values ('a0000000-0000-0000-0000-0000000000e2', 6, false);

do $$
begin
  assert camp_daily_bonus('a0000000-0000-0000-0000-0000000000e1') = 15, 'five coins per banner level';
  assert camp_daily_bonus('a0000000-0000-0000-0000-0000000000e2') = 0, 'a row not yet imported gives nothing';
  assert camp_daily_bonus('a0000000-0000-0000-0000-0000000000ff') = 0, 'no camp, no bonus';
end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  r := claim_daily_reward();
  assert r ->> 'status' = 'claimed', 'claimed';
  assert (r ->> 'reward')::integer = streak_reward_coins((r ->> 'streak')::integer) + 15, 'the banner adds 15 to the reward';
  assert (r ->> 'coins')::integer >= (r ->> 'reward')::integer, 'and the coins are paid';
  begin
    perform camp_daily_bonus('a0000000-0000-0000-0000-0000000000e1');
    assert false, 'the bonus function is not callable from outside';
  exception when insufficient_privilege then
    null;
  end;
end $$;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000e2","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  r := claim_daily_reward();
  assert (r ->> 'reward')::integer = streak_reward_coins((r ->> 'streak')::integer), 'no bonus without an imported camp';
  raise notice 'camp daily bonus ok';
end $$;
rollback;
