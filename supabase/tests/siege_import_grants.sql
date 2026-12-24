-- Check for 20261224120000_siege_camp_import_grants.sql. Everything is rolled back; any failed assert stops the run.
begin;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-0000000000e1', 'guest@example.test'),
  ('a0000000-0000-0000-0000-0000000000e2', 'greedy@example.test'),
  ('a0000000-0000-0000-0000-0000000000e3', 'chest@example.test');
insert into profiles (id, player_name, auth_user_id, player_id, coins) values
  ('b0000000-0000-0000-0000-0000000000e1', 'GuestMoved', 'a0000000-0000-0000-0000-0000000000e1', 'a0000000-0000-0000-0000-0000000000e1', 0),
  ('b0000000-0000-0000-0000-0000000000e2', 'Greedy', 'a0000000-0000-0000-0000-0000000000e2', 'a0000000-0000-0000-0000-0000000000e2', 0),
  ('b0000000-0000-0000-0000-0000000000e3', 'ChestFirst', 'a0000000-0000-0000-0000-0000000000e3', 'a0000000-0000-0000-0000-0000000000e3', 0);
insert into siege_camps (user_id, stones, imported) values ('a0000000-0000-0000-0000-0000000000e3', 4, false);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  -- wall 1 + mill 2 + forge 1 = 4 + 20 + 5; the looks are 25 + 45 on top of what was earned since a lost crown
  r := camp_import(11, 40, 1, 0, 0, 0, '{"mill": 2, "forge": 1, "range": 0, "moat": 3}',
    '{"wall": "jade", "tower": "ember", "fire": "nonsense"}', array['wall:jade', 'wall:jade', 'wall:neon', 'moat:jade', 'wall:classic'],
    '{"legend": "none", "mount": "wolf", "cape": "flame", "body": "human"}', array['mount:wolf', 'mount:dragon', 'mount:wolf:x']);
  assert r ->> 'status' = 'ok' and (r ->> 'imported')::boolean, 'imported';
  assert r -> 'districts' = '{"mill": 2, "forge": 1}'::jsonb, 'the districts move in, unknown and empty ones do not';
  assert r -> 'owned_styles' = '["wall:jade"]'::jsonb and r -> 'styles' = '{"wall": "jade", "tower": "classic", "fire": "classic", "flag": "classic"}'::jsonb, 'an owned look is kept and worn, an unowned one is not';
  assert r -> 'owned_hero' = '["mount:wolf"]'::jsonb and r -> 'hero' = '{"legend": "none", "mount": "wolf", "body": "human"}'::jsonb, 'the same for the hero; free items need no purchase';
  assert (r ->> 'stones')::integer = 11 and (r ->> 'earned')::integer = 40, 'looks bought before a lost crown do not eat the stones';
  assert (camp_import(500, 900, 6, 6, 6, 6) ->> 'stones')::integer = 11, 'a second import changes nothing';

  assert camp_add_stones(5, null) ->> 'status' = 'bad_request' and camp_add_stones(5, 'x') ->> 'status' = 'bad_request', 'a request needs an id';
  r := camp_add_stones(5, 'request-0001');
  assert (r ->> 'stones')::integer = 16 and (r ->> 'granted')::integer = 5, 'paid';
  r := camp_add_stones(5, 'request-0001');
  assert (r ->> 'stones')::integer = 16 and (r ->> 'granted')::integer = 5 and (r ->> 'repeated')::boolean, 'the same request is answered, not paid again';
  assert (camp_add_stones(5, 'request-0002') ->> 'stones')::integer = 21, 'another request is paid';
  begin
    perform count(*) from siege_stone_grants;
    assert false, 'the table must be closed to clients';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000e2","role":"authenticated"}', true);
do $$
declare r jsonb; v_worth integer;
begin
  assert (camp_add_stones(5, 'request-0001') ->> 'granted')::integer = 5, 'ids belong to one account';
  reset role;
  delete from siege_camps where user_id = 'a0000000-0000-0000-0000-0000000000e2';
  set local role authenticated;
  r := camp_import(99999, 99999, 99, 99, 99, 99, '{"mill": 9, "forge": 1e30, "range": "3"}', null,
    array(select b || ':' || s from unnest(array['wall', 'tower', 'fire', 'flag']) b, unnest(array['ember', 'jade', 'bone', 'royal', 'crystal']) s), null, null);
  assert r -> 'districts' = '{"mill": 3, "forge": 3}'::jsonb, 'levels are clamped, text is no level';
  select 882 + 110 + sum(camp_style_cost(split_part(x, ':', 1), split_part(x, ':', 2))) + (r ->> 'stones')::integer into v_worth
    from jsonb_array_elements_text(r -> 'owned_styles') x;
  assert v_worth <= 1500 and (r ->> 'earned')::integer = 1500, 'a made-up camp is worth 1500 stones at most, got ' || v_worth;
end $$;

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000e3","role":"authenticated"}', true);
do $$
declare r jsonb;
begin
  r := camp_import(2, 2, 0, 0, 0, 0, '[]', '7', array[null, 'wall:'], '"x"', '{}');
  assert (r ->> 'stones')::integer = 6 and r -> 'districts' = '{}'::jsonb and r -> 'hero' = '{}'::jsonb, 'stones from chests stay, junk does no harm';
end $$;

reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);
do $$
begin
  begin
    perform camp_add_stones(5, 'request-0009');
    assert false, 'a signed-out caller must not reach the camp';
  exception when insufficient_privilege then null;
  end;
  begin
    perform camp_import(1, 1, 0, 0, 0, 0);
    assert false, 'nor import one';
  exception when insufficient_privilege then null;
  end;
  raise notice 'camp import and grants ok';
end $$;

rollback;
