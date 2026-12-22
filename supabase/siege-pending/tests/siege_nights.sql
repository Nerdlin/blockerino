-- Check for 20261202100000_siege_nights.sql. Everything is rolled back; any failed assert stops the run.
begin;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-0000000000f1', 'night-a@example.test'),
  ('a0000000-0000-0000-0000-0000000000f2', 'night-b@example.test'),
  ('a0000000-0000-0000-0000-0000000000f3', 'guest@example.test');
insert into profiles (id, player_name, auth_user_id, player_id) values
  ('b0000000-0000-0000-0000-0000000000f1', 'NightA', 'a0000000-0000-0000-0000-0000000000f1', 'a0000000-0000-0000-0000-0000000000f1'),
  ('b0000000-0000-0000-0000-0000000000f2', 'NightB', 'a0000000-0000-0000-0000-0000000000f2', 'a0000000-0000-0000-0000-0000000000f2');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000f1","role":"authenticated"}', true);

do $$
declare board jsonb; n integer; direct integer;
begin
  assert submit_siege_nights(4), 'a run is accepted';
  assert submit_siege_nights(9), 'a better run is accepted';
  assert submit_siege_nights(2), 'a worse run is accepted but changes nothing';
  assert not submit_siege_nights(0), 'no nights is refused';
  assert not submit_siege_nights(-3), 'a negative number is refused';
  assert not submit_siege_nights(100000), 'an implausible run is refused';
  assert not submit_siege_nights(null), 'nothing is refused';

  board := get_siege_leaderboard(10);
  assert jsonb_array_length(board) = 1, 'one player on the board';
  assert (board -> 0 ->> 'nights')::integer = 9, 'the best run is kept';
  assert (board -> 0 ->> 'player_name') = 'NightA', 'the name is shown';
  assert (board -> 0 ->> 'is_me')::boolean, 'the caller is marked';

  -- clients cannot read or write the table directly
  begin
    select count(*) into direct from siege_records;
    assert false, 'the table must be closed to clients';
  exception when insufficient_privilege then
    null;
  end;
  begin
    insert into siege_records (user_id, best_nights) values ('a0000000-0000-0000-0000-0000000000f1', 500);
    assert false, 'direct writes must be refused';
  exception when insufficient_privilege then
    null;
  end;
  raise notice 'siege nights ok (part 1)';
end $$;

-- a second player, and the board order
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000f2","role":"authenticated"}', true);

do $$
declare board jsonb;
begin
  assert submit_siege_nights(12), 'the second player is accepted';
  board := get_siege_leaderboard(10);
  assert jsonb_array_length(board) = 2, 'two players';
  assert (board -> 0 ->> 'player_name') = 'NightB' and (board -> 0 ->> 'nights')::integer = 12, 'the best is first';
  assert (board -> 0 ->> 'is_me')::boolean, 'the caller is marked on their own row';
  assert not (board -> 1 ->> 'is_me')::boolean, 'the other row is not the caller';
  assert jsonb_array_length(get_siege_leaderboard(1)) = 1, 'the limit is kept';
  raise notice 'siege nights ok (part 2)';
end $$;

-- an account without a profile (a guest) has no place on the board
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000f3","role":"authenticated"}', true);

do $$
begin
  assert not submit_siege_nights(5), 'an account without a profile is refused';
  raise notice 'siege nights ok (part 3)';
end $$;

-- no account at all
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;

do $$
begin
  -- the role without an account may read the board but not call the writer at all
  begin
    perform submit_siege_nights(5);
    assert false, 'a signed-out caller must not be able to submit';
  exception when insufficient_privilege then
    null;
  end;
  assert jsonb_array_length(get_siege_leaderboard(10)) = 2, 'the board can be read without an account';
  raise notice 'siege nights ok (part 4)';
end $$;

rollback;
