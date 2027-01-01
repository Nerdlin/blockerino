-- Check for 20270101100000_admin_deletes_messages.sql. Everything is rolled back; any failed assert stops the run.
begin;
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-0000000000f1', 'admin@example.test'), ('a0000000-0000-0000-0000-0000000000f2', 'one@example.test'), ('a0000000-0000-0000-0000-0000000000f3', 'two@example.test');
insert into profiles (id, player_name, auth_user_id) values
  ('b0000000-0000-0000-0000-0000000000f1', 'DelAdmin', 'a0000000-0000-0000-0000-0000000000f1'), ('b0000000-0000-0000-0000-0000000000f2', 'DelOne', 'a0000000-0000-0000-0000-0000000000f2'), ('b0000000-0000-0000-0000-0000000000f3', 'DelTwo', 'a0000000-0000-0000-0000-0000000000f3');
insert into admins (user_id) values ('a0000000-0000-0000-0000-0000000000f1');
insert into chat_rooms (id, kind, name) values ('c0000000-0000-0000-0000-0000000000f1', 'group', 'With the admin'), ('c0000000-0000-0000-0000-0000000000f2', 'group', 'Without');
insert into chat_members (room_id, user_id) values
  ('c0000000-0000-0000-0000-0000000000f1', 'a0000000-0000-0000-0000-0000000000f1'), ('c0000000-0000-0000-0000-0000000000f1', 'a0000000-0000-0000-0000-0000000000f2'),
  ('c0000000-0000-0000-0000-0000000000f2', 'a0000000-0000-0000-0000-0000000000f2'), ('c0000000-0000-0000-0000-0000000000f2', 'a0000000-0000-0000-0000-0000000000f3');
create temp table said (what text primary key, id bigint) on commit drop;
grant select on said to authenticated;
with g as (insert into chat_messages (room_id, sender_id, body) select id, 'a0000000-0000-0000-0000-0000000000f2', 'global' from chat_rooms where key = 'global:ru' returning id) insert into said select 'global', id from g;
with g as (insert into chat_messages (room_id, sender_id, body, image_path) values ('c0000000-0000-0000-0000-0000000000f1', 'a0000000-0000-0000-0000-0000000000f2', 'group', 'x/y/z.jpg') returning id) insert into said select 'group', id from g;
with g as (insert into chat_messages (room_id, sender_id, body) values ('c0000000-0000-0000-0000-0000000000f2', 'a0000000-0000-0000-0000-0000000000f2', 'closed') returning id) insert into said select 'closed', id from g;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000f3","role":"authenticated"}', true);
do $$ begin
  assert not chat_delete_message((select id from said where what = 'global')), 'a player does not delete what others said';
  assert not chat_delete_message((select id from said where what = 'closed')), 'not even in a room of their own';
  assert not chat_admin_image('x/y/z.jpg');
end $$;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000f1","role":"authenticated"}', true);
do $$ begin
  assert not chat_admin_image('x/y/z.jpg'), 'the picture of a message that stands is not for the administrator to remove';
  assert chat_delete_message((select id from said where what = 'global')), 'the administrator does in the global chat';
  assert chat_delete_message((select id from said where what = 'group')), 'and in a group they are in';
  assert not chat_delete_message((select id from said where what = 'closed')), 'but not in a conversation of others';
  assert not chat_delete_message((select id from said where what = 'global')), 'and only once';
  assert chat_admin_image('x/y/z.jpg'), 'now the file may go as well';
end $$;
reset role;
do $$ begin
  assert (select count(*) from chat_messages m join said s on s.id = m.id where m.deleted_at is not null) = 2;
  assert (select count(*) from admin_log where action = 'chat_delete' and target_profile_id = 'b0000000-0000-0000-0000-0000000000f2') = 2, 'both are in the log';
  assert not exists (select 1 from admin_log where action = 'chat_delete' and (details::text like '%global"%body%' or details ? 'body')), 'without the words';
end $$;
rollback;
