-- Check for 20261204100000_siege_event_push.sql. Everything is rolled back; any failed assert stops the run.
begin;

do $$
begin
  assert siege_event_index(date '2026-01-05') = 0 and siege_event_index(date '2026-01-11') = 0 and siege_event_index(date '2026-01-12') = 1, 'weeks start on Monday';
  assert siege_event_index(date '2025-06-01') = 0, 'nothing before the first Monday';
  assert siege_event_id(date '2026-01-05') = 'doubleStones' and siege_event_id(date '2026-01-12') = 'fastNights'
     and siege_event_id(date '2026-01-19') = 'longDays' and siege_event_id(date '2026-01-26') = 'doubleStones', 'the rules take turns';
end $$;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-0000000000f1', 'rich@example.test'),
  ('a0000000-0000-0000-0000-0000000000f2', 'poor@example.test'),
  ('a0000000-0000-0000-0000-0000000000f3', 'fresh@example.test'),
  ('a0000000-0000-0000-0000-0000000000f4', 'old@example.test'),
  ('a0000000-0000-0000-0000-0000000000f5', 'maxed@example.test');
insert into profiles (id, player_name, auth_user_id, player_id) values
  ('b0000000-0000-0000-0000-0000000000f1', 'RichCamp', 'a0000000-0000-0000-0000-0000000000f1', 'a0000000-0000-0000-0000-0000000000f1'),
  ('b0000000-0000-0000-0000-0000000000f2', 'PoorCamp', 'a0000000-0000-0000-0000-0000000000f2', 'a0000000-0000-0000-0000-0000000000f2'),
  ('b0000000-0000-0000-0000-0000000000f3', 'FreshCamp', 'a0000000-0000-0000-0000-0000000000f3', 'a0000000-0000-0000-0000-0000000000f3'),
  ('b0000000-0000-0000-0000-0000000000f4', 'OldCamp', 'a0000000-0000-0000-0000-0000000000f4', 'a0000000-0000-0000-0000-0000000000f4'),
  ('b0000000-0000-0000-0000-0000000000f5', 'MaxedCamp', 'a0000000-0000-0000-0000-0000000000f5', 'a0000000-0000-0000-0000-0000000000f5');
insert into siege_camps (user_id, stones, wall, tower, fire, flag, updated_at) values
  ('a0000000-0000-0000-0000-0000000000f1', 10, 0, 0, 0, 0, now() - interval '5 days'),
  ('a0000000-0000-0000-0000-0000000000f2', 2, 0, 0, 0, 0, now() - interval '5 days'),
  ('a0000000-0000-0000-0000-0000000000f3', 50, 0, 0, 0, 0, now() - interval '1 day'),
  ('a0000000-0000-0000-0000-0000000000f4', 50, 0, 0, 0, 0, now() - interval '60 days'),
  ('a0000000-0000-0000-0000-0000000000f5', 999, 6, 6, 6, 6, now() - interval '5 days');

do $$
declare n integer;
begin
  n := generate_camp_reminders();
  assert n = 1, 'only the rested camp that can pay (got ' || n || ')';
  assert (select payload ->> 'cost' from user_notifications where kind = 'camp_ready') = '3', 'the cheapest building is the 3-stone banner';
  assert generate_camp_reminders() = 0, 'once a week';

  n := generate_siege_event_reminders(true);
  assert n = 4, 'every camp played in the last 30 days hears about the week (got ' || n || ')';
  assert generate_siege_event_reminders(true) = 0, 'once a week';
  assert (select payload ->> 'event' from user_notifications where kind = 'siege_event' limit 1) = siege_event_id((now() at time zone 'utc')::date), 'with the rule of the week';
  begin
    insert into user_notifications (profile_id, kind) values ('b0000000-0000-0000-0000-0000000000f1', 'bogus');
    assert false, 'unknown kinds stay refused';
  exception when check_violation then
    null;
  end;
  raise notice 'siege event push ok';
end $$;

rollback;
