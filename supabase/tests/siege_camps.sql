-- Check for 20261202110000_siege_camps.sql. Everything is rolled back; any failed assert stops the run.
begin;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-0000000000c1', 'builder@example.test'),
  ('a0000000-0000-0000-0000-0000000000c2', 'friend@example.test'),
  ('a0000000-0000-0000-0000-0000000000c3', 'stranger@example.test'),
  ('a0000000-0000-0000-0000-0000000000c4', 'importer@example.test'),
  ('a0000000-0000-0000-0000-0000000000c5', 'noprofile@example.test');

insert into profiles (id, player_name, auth_user_id, player_id, coins) values
  ('b0000000-0000-0000-0000-0000000000c1', 'Builder', 'a0000000-0000-0000-0000-0000000000c1', 'a0000000-0000-0000-0000-0000000000c1', 1000),
  ('b0000000-0000-0000-0000-0000000000c2', 'CampFriend', 'a0000000-0000-0000-0000-0000000000c2', 'a0000000-0000-0000-0000-0000000000c2', 0),
  ('b0000000-0000-0000-0000-0000000000c3', 'CampStranger', 'a0000000-0000-0000-0000-0000000000c3', 'a0000000-0000-0000-0000-0000000000c3', 0),
  ('b0000000-0000-0000-0000-0000000000c4', 'Importer', 'a0000000-0000-0000-0000-0000000000c4', 'a0000000-0000-0000-0000-0000000000c4', 0);

insert into friends (user_id_1, user_id_2, status) values
  ('a0000000-0000-0000-0000-0000000000c1', 'a0000000-0000-0000-0000-0000000000c2', 'accepted');

-- the building price table the client has too
do $$
begin
  assert camp_building_cost('wall', 0) = 4 and camp_building_cost('wall', 2) = 20, 'wall prices';
  assert camp_building_cost('tower', 0) = 6 and camp_building_cost('tower', 2) = 28, 'tower prices';
  assert camp_building_cost('fire', 1) = 12, 'fire prices';
  assert camp_building_cost('flag', 0) = 3 and camp_building_cost('flag', 2) = 16, 'flag prices';
  assert camp_building_cost('wall', 5) = 80 and camp_building_cost('tower', 5) = 100 and camp_building_cost('fire', 5) = 90 and camp_building_cost('flag', 5) = 75, 'level 6 prices';
  assert camp_building_cost('wall', 6) is null, 'nothing past level 6';
  assert camp_stone_price_for(0) = 150 and camp_stone_price_for(1) = 145 and camp_stone_price_for(6) = 120 and camp_stone_price_for(99) = 120, 'the banner makes stones cheaper, down to 120';
  assert camp_building_cost('moat', 0) is null, 'unknown building';
end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);

do $$
declare r jsonb; direct integer;
begin
  r := camp_get();
  assert r ->> 'status' = 'none', 'no camp yet';

  assert camp_add_stones(0, 'siege-camps-1') ->> 'status' = 'bad_amount', 'zero stones refused';
  assert camp_add_stones(101, 'siege-camps-2') ->> 'status' = 'bad_amount', 'too many at once refused';
  r := camp_add_stones(7, 'siege-camps-3');
  assert (r ->> 'stones')::integer = 7 and (r ->> 'earned')::integer = 7 and (r ->> 'granted')::integer = 7, 'seven stones paid';

  r := camp_upgrade('wall');
  assert r ->> 'status' = 'ok' and (r -> 'levels' ->> 'wall')::integer = 1 and (r ->> 'stones')::integer = 3, 'a wall level costs 4';
  r := camp_upgrade('tower');
  assert r ->> 'status' = 'not_enough' and (r ->> 'stones')::integer = 3, 'six stones needed for the tower';
  assert camp_upgrade('moat') ->> 'status' = 'unknown_building', 'unknown building';

  -- the daily cap on earned stones: 150 a day, the rest is not granted
  r := camp_add_stones(100, 'siege-camps-4');
  assert (r ->> 'granted')::integer = 100, 'a hundred more';
  r := camp_add_stones(100, 'siege-camps-5');
  assert (r ->> 'granted')::integer = 43, 'only what is left of the day is granted (150 - 7 - 100)';
  r := camp_add_stones(5, 'siege-camps-6');
  assert (r ->> 'granted')::integer = 0, 'nothing more today';

  raise notice 'siege camps ok (part 0)';
end $$;

-- the stones for the next checks (a client cannot write the table, the test does as the owner of it)

reset role;
update siege_camps set stones = 500 where user_id = 'a0000000-0000-0000-0000-0000000000c1';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);

do $$
declare r jsonb; i integer;
begin
  for i in 1 .. 5 loop r := camp_upgrade('wall'); assert r ->> 'status' = 'ok', 'wall levels 2 to 6'; end loop;
  r := camp_upgrade('wall');
  assert r ->> 'status' = 'max', 'the wall stops at level 6';
  r := camp_upgrade('flag');
  assert (r -> 'levels' ->> 'flag')::integer = 1, 'a banner level';

  -- stones for coins: 150 each, three a day
  r := camp_buy_stones(0);
  assert r ->> 'status' = 'bad_count', 'zero refused';
  r := camp_buy_stones(4);
  assert r ->> 'status' = 'bad_count', 'more than the day allows refused';
  r := camp_buy_stones(2);
  -- the banner is at level 1 here: a stone costs 145
  assert r ->> 'status' = 'ok' and (r ->> 'coins')::integer = 710 and (r ->> 'bought_today')::integer = 2 and (r ->> 'stone_price')::integer = 145, 'two stones cost 290 coins at banner level 1';
  r := camp_buy_stones(2);
  assert r ->> 'status' = 'daily_limit' and (r ->> 'coins')::integer = 710, 'the day limit holds and costs nothing';
  r := camp_buy_stones(1);
  assert r ->> 'status' = 'ok' and (r ->> 'coins')::integer = 565, 'the third stone';
  assert (camp_get() ->> 'bought_today')::integer = 3, 'three bought today';

  begin
    perform count(*) from siege_camps;
    assert false, 'the table must be closed to clients';
  exception when insufficient_privilege then
    null;
  end;
  raise notice 'siege camps ok (part 1)';
end $$;

-- not enough coins
reset role;
update profiles set coins = 100 where id = 'b0000000-0000-0000-0000-0000000000c1';
update siege_camps set buy_day = null, bought_today = 0 where user_id = 'a0000000-0000-0000-0000-0000000000c1';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);

do $$
declare r jsonb;
begin
  r := camp_buy_stones(1);
  assert r ->> 'status' = 'not_enough_coins' and (r ->> 'coins')::integer = 100, 'coins short: nothing is taken';
  raise notice 'siege camps ok (part 2)';
end $$;

-- importing a camp built before the account
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000c4","role":"authenticated"}', true);

do $$
declare r jsonb;
begin
  r := camp_import(1000, 99999, 9, 1, 0, -4);
  assert (r ->> 'imported')::boolean, 'a first camp is imported';
  assert (r -> 'levels' ->> 'wall')::integer = 6 and (r -> 'levels' ->> 'tower')::integer = 1 and (r -> 'levels' ->> 'flag')::integer = 0, 'levels are clamped to 0..6';
  assert (r ->> 'earned')::integer = 1500, 'earned is capped at 1500';
  -- wall 6 levels = 204, tower 1 level = 6: 210 spent; 1500 earned leaves 1290 spare, so the 1000 asked for stay
  assert (r ->> 'stones')::integer = 1000, 'what was asked for stays when it fits what was earned';
  r := camp_import(5, 5, 0, 0, 0, 0);
  assert not (r ->> 'imported')::boolean and (r ->> 'stones')::integer = 1000, 'a second import changes nothing';
  raise notice 'siege camps ok (part 3)';
end $$;

-- an account without a profile
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000c5","role":"authenticated"}', true);

do $$
begin
  assert camp_add_stones(3, 'siege-camps-7') ->> 'status' = 'no_profile', 'no profile, no camp';
  assert camp_buy_stones(1) ->> 'status' = 'no_profile', 'no profile, no purchase';
  assert camp_import(1, 1, 0, 0, 0, 0) ->> 'status' = 'no_profile', 'no profile, no import';
  raise notice 'siege camps ok (part 4)';
end $$;

-- who may see a camp
reset role;
insert into siege_records (user_id, best_nights) values ('a0000000-0000-0000-0000-0000000000c1', 11);
set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  r := get_player_camp('builder');
  assert r ->> 'status' = 'ok' and (r -> 'levels' ->> 'wall')::integer = 6 and (r ->> 'best_nights')::integer = 11 and (r ->> 'has_camp')::boolean, 'an open profile shows its camp (name is not case sensitive)';
  assert get_player_camp('nobody here') ->> 'status' = 'not_found', 'unknown player';
  assert get_player_camp('CampFriend') ->> 'has_camp' = 'false', 'a player without a camp has none';
end $$;

-- a profile kept for friends: the friend sees the camp, the stranger does not
reset role;
insert into profile_privacy (user_id, visibility) values ('a0000000-0000-0000-0000-0000000000c1', 'friends');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);
do $$
begin
  assert get_player_camp('Builder') ->> 'status' = 'hidden', 'a stranger does not see a friends-only camp';
end $$;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
do $$
begin
  assert get_player_camp('Builder') ->> 'status' = 'ok', 'a friend sees it';
end $$;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
do $$
begin
  assert get_player_camp('Builder') ->> 'status' = 'ok', 'the owner always sees it';
end $$;

-- nobody
reset role;
update profile_privacy set visibility = 'nobody' where user_id = 'a0000000-0000-0000-0000-0000000000c1';
set local role anon;
select set_config('request.jwt.claims', '', true);
do $$
begin
  assert get_player_camp('Builder') ->> 'status' = 'hidden', 'a private camp is hidden from a signed-out visitor';
  assert get_player_camp('Importer') ->> 'status' = 'ok', 'an open camp can be looked at without an account';
  begin
    perform camp_get();
    assert false, 'a signed-out caller must not reach the camp';
  exception when insufficient_privilege then
    null;
  end;
  raise notice 'siege camps ok (part 5)';
end $$;

rollback;
