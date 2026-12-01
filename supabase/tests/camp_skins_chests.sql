-- Check for the camp looks (20261202110000_siege_camps.sql) and the stones chests drop (20261203100000_chest_camp_stones.sql).
-- Everything is rolled back; any failed assert stops the run.
begin;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-0000000000d1', 'looks@example.test'),
  ('a0000000-0000-0000-0000-0000000000d2', 'chestless@example.test');

insert into profiles (id, player_name, auth_user_id, player_id, coins) values
  ('b0000000-0000-0000-0000-0000000000d1', 'LooksPlayer', 'a0000000-0000-0000-0000-0000000000d1', 'a0000000-0000-0000-0000-0000000000d1', 5000);

do $$
begin
  assert camp_style_cost('wall', 'classic') = 0 and camp_style_cost('wall', 'dark') = 25 and camp_style_cost('tower', 'frost') = 30
     and camp_style_cost('fire', 'dark') = 25 and camp_style_cost('flag', 'frost') = 20, 'look prices';
  assert camp_style_cost('wall', 'rainbow') is null and camp_style_cost('moat', 'dark') is null, 'unknown look or building';
  assert chest_stones('small') = 1 and chest_stones('big') = 3 and chest_stones('huge') = 0, 'stones per chest';
end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);

do $$
declare r jsonb; c jsonb;
begin
  -- a chest bought before any camp exists leaves its stones waiting, and the camp still reads as "none" so the device camp is imported
  r := buy_chest('small');
  assert r ->> 'status' = 'ok', 'the chest opens';
  assert (r -> 'chest' ->> 'stones')::integer = 1, 'a small chest shows one stone';
  assert camp_get() ->> 'status' = 'none', 'a chest alone does not make the camp';

  -- importing the device camp keeps the chest stone
  c := camp_import(5, 5, 0, 0, 0, 0);
  assert c ->> 'status' = 'ok' and (c ->> 'imported')::boolean, 'the device camp is imported over the waiting stones';
  assert (c ->> 'stones')::integer = 6, 'chest stone plus the device stones';
  assert c -> 'styles' = '{"wall": "classic", "tower": "classic", "fire": "classic", "flag": "classic"}'::jsonb and c -> 'owned_styles' = '[]'::jsonb, 'a new camp wears the classic look everywhere and owns none';

  -- a big chest drops three
  r := buy_chest('big');
  assert (r -> 'chest' ->> 'stones')::integer = 3, 'a big chest shows three stones';
  assert (camp_get() ->> 'stones')::integer = 9, 'the stones are in the camp';
end $$;

do $$
declare r jsonb;
begin
  r := camp_buy_style('tower', 'dark');
  assert r ->> 'status' = 'not_enough', 'nine stones do not buy a thirty-stone look';
  assert camp_buy_style('tower', 'rainbow') ->> 'status' = 'unknown_style', 'unknown look';
  assert camp_buy_style('tower', 'classic') ->> 'status' = 'unknown_style', 'the free look is not for sale';
  assert camp_buy_style('moat', 'dark') ->> 'status' = 'unknown_style', 'unknown building';
  assert camp_set_style('tower', 'dark') ->> 'status' = 'not_owned', 'a look has to be bought first';
end $$;

reset role;
update siege_camps set stones = 90 where user_id = 'a0000000-0000-0000-0000-0000000000d1';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);

do $$
declare r jsonb;
begin
  r := camp_buy_style('tower', 'dark');
  assert r ->> 'status' = 'ok' and r -> 'styles' ->> 'tower' = 'dark', 'bought and put on';
  assert r -> 'styles' ->> 'wall' = 'classic', 'the other buildings keep their look';
  assert (r ->> 'stones')::integer = 60 and r -> 'owned_styles' = '["tower:dark"]'::jsonb, 'thirty stones paid';
  assert camp_buy_style('tower', 'dark') ->> 'status' = 'owned', 'bought once';
  assert (camp_get() ->> 'stones')::integer = 60, 'an owned look costs nothing again';
  assert camp_set_style('tower', 'classic') -> 'styles' ->> 'tower' = 'classic', 'the free look can always be put back on';
  assert camp_set_style('tower', 'dark') -> 'styles' ->> 'tower' = 'dark', 'an owned look can be put on again';
  assert camp_set_style('tower', 'frost') ->> 'status' = 'not_owned', 'not an unowned one';
  assert camp_set_style('wall', 'dark') ->> 'status' = 'not_owned', 'a look of the tower does not dress the wall';
  r := camp_buy_style('wall', 'frost');
  assert r -> 'styles' ->> 'wall' = 'frost' and r -> 'styles' ->> 'tower' = 'dark', 'each building has its own look';
end $$;

reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);
do $$
begin
  begin
    perform camp_buy_style('wall', 'dark');
    assert false, 'a signed-out caller must not buy';
  exception when insufficient_privilege then
    null;
  end;
  assert get_player_camp('LooksPlayer') -> 'styles' ->> 'tower' = 'dark', 'a profile shows the looks worn';
  raise notice 'camp looks and chest stones ok';
end $$;

rollback;
