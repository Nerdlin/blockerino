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
  assert camp_skin_cost('night') = 0 and camp_skin_cost('autumn') = 20 and camp_skin_cost('winter') = 20
     and camp_skin_cost('desert') = 30 and camp_skin_cost('neon') = 40, 'look prices';
  assert camp_skin_cost('rainbow') is null, 'unknown look';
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
  assert c ->> 'skin' = 'night' and c -> 'skins' = '[]'::jsonb, 'a new camp wears the night look and owns none';

  -- a big chest drops three
  r := buy_chest('big');
  assert (r -> 'chest' ->> 'stones')::integer = 3, 'a big chest shows three stones';
  assert (camp_get() ->> 'stones')::integer = 9, 'the stones are in the camp';
end $$;

do $$
declare r jsonb;
begin
  r := camp_buy_skin('neon');
  assert r ->> 'status' = 'not_enough', 'nine stones do not buy a forty-stone look';
  assert camp_buy_skin('rainbow') ->> 'status' = 'unknown_skin', 'unknown look';
  assert camp_buy_skin('night') ->> 'status' = 'unknown_skin', 'the free look is not for sale';
  assert camp_set_skin('autumn') ->> 'status' = 'not_owned', 'a look has to be bought first';
end $$;

reset role;
update siege_camps set stones = 60 where user_id = 'a0000000-0000-0000-0000-0000000000d1';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);

do $$
declare r jsonb;
begin
  r := camp_buy_skin('autumn');
  assert r ->> 'status' = 'ok' and r ->> 'skin' = 'autumn', 'bought and put on';
  assert (r ->> 'stones')::integer = 40 and r -> 'skins' = '["autumn"]'::jsonb, 'twenty stones paid';
  assert camp_buy_skin('autumn') ->> 'status' = 'owned', 'bought once';
  assert (camp_get() ->> 'stones')::integer = 40, 'an owned look costs nothing again';
  assert camp_set_skin('night') ->> 'skin' = 'night', 'the free look can always be put back on';
  assert camp_set_skin('autumn') ->> 'skin' = 'autumn', 'an owned look can be put on again';
  assert camp_set_skin('neon') ->> 'status' = 'not_owned', 'not an unowned one';
end $$;

reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);
do $$
begin
  begin
    perform camp_buy_skin('autumn');
    assert false, 'a signed-out caller must not buy';
  exception when insufficient_privilege then
    null;
  end;
  assert get_player_camp('LooksPlayer') ->> 'skin' = 'autumn', 'a profile shows the look worn';
  raise notice 'camp looks and chest stones ok';
end $$;

rollback;
