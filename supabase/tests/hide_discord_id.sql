-- Check for 20261231030000_hide_discord_id.sql. Everything is rolled back; any failed assert stops the run.
begin;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-0000000000d1', 'one@example.test'),
  ('a0000000-0000-0000-0000-0000000000d2', 'two@example.test');

-- the sign-in function (service role) creates a profile with a Discord picture
insert into profiles (id, player_name, auth_user_id, player_id, avatar_url, discord_id) values
  ('b0000000-0000-0000-0000-0000000000d1', 'HideOne', 'a0000000-0000-0000-0000-0000000000d1', 'a0000000-0000-0000-0000-0000000000d1', 'https://cdn.discordapp.com/avatars/123456789012345678/a_0123456789abcdef.png?size=128', '123456789012345678'),
  ('b0000000-0000-0000-0000-0000000000d2', 'HideTwo', 'a0000000-0000-0000-0000-0000000000d2', 'a0000000-0000-0000-0000-0000000000d2', 'https://example.test/own.png', null);

do $$
declare
  one uuid := 'b0000000-0000-0000-0000-0000000000d1';
  two uuid := 'b0000000-0000-0000-0000-0000000000d2';
  src text := 'https://cdn.discordapp.com/avatars/123456789012345678/a_0123456789abcdef.png?size=128';
  src2 text := 'https://cdn.discordapp.com/avatars/123456789012345678/b1234567890.png?size=128';
  copy text := 'https://x.supabase.co/storage/v1/object/public/avatars/discord/one?v=1';
begin
  assert (select avatar_url from profiles where id = one) is null, 'a new profile never shows the Discord address';
  assert (select avatar_url from profiles where id = two) = 'https://example.test/own.png', 'other pictures are left alone';
  assert (select count(*) from pending_discord_avatars(100) p where p.profile_id = one and p.source = src and not p.gone) = 1, 'the picture waits to be copied';

  perform finish_discord_avatar(one, src, copy);
  assert (select avatar_url from profiles where id = one) = copy, 'the copy is shown';
  assert not exists (select 1 from pending_discord_avatars(100) p where p.profile_id = one), 'and it is copied once';

  -- the next sign-in writes the same Discord address again
  update profiles set avatar_url = src where id = one;
  assert (select avatar_url from profiles where id = one) = copy, 'the same picture is the same copy';
  -- a new picture in Discord: the old one stays until the copy is ready
  update profiles set avatar_url = src2 where id = one;
  assert (select avatar_url from profiles where id = one) = copy, 'the old picture stays meanwhile';
  assert (select count(*) from pending_discord_avatars(100) p where p.profile_id = one and p.source = src2) = 1, 'the new one waits';
  perform finish_discord_avatar(one, src, 'https://x.supabase.co/late');
  assert (select avatar_url from profiles where id = one) = copy, 'a late answer about the old picture changes nothing';

  -- the player chooses a photo before the copy is ready
  update profiles set avatar_url = 'https://example.test/photo.jpg' where id = one;
  assert not exists (select 1 from pending_discord_avatars(100) p where p.profile_id = one), 'nothing to copy then';
  perform finish_discord_avatar(one, src2, copy);
  assert (select avatar_url from profiles where id = one) = 'https://example.test/photo.jpg', 'a chosen photo is not replaced';

  -- Discord has no such picture
  update profiles set avatar_url = src where id = two;
  assert (select avatar_url from profiles where id = two) = 'https://example.test/own.png';
  perform finish_discord_avatar(two, src, null, true);
  assert not exists (select 1 from pending_discord_avatars(100) p where p.profile_id = two), 'a missing picture is not asked for again';
  -- broken lines: five tries
  update profiles set avatar_url = src2 where id = two;
  for i in 1..5 loop perform finish_discord_avatar(two, src2, null); end loop;
  assert not exists (select 1 from pending_discord_avatars(100) p where p.profile_id = two), 'five tries and no more';

  -- odd addresses on Discord's hosts hide too and send our server nowhere
  update profiles set avatar_url = 'https://cdn.discordapp.com/guilds/1/users/123456789012345678/avatars/x.png' where id = two;
  assert (select avatar_url from profiles where id = two) = 'https://example.test/own.png', 'an unknown Discord address is refused';
  assert discord_picture_source('https://cdn.discordapp.com.evil.test/avatars/123456789012345678/abcdefgh12.png') is null;
  assert discord_picture_source('https://cdn.discordapp.com/avatars/123456789012345678/../../x.png') is null;
  assert not is_discord_picture('https://notdiscordapp.com/a.png') and not is_discord_picture(null);
end $$;

-- a stranger and a signed-in player
do $$
declare r text; c text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    foreach c in array array['discord_id', 'email', 'last_login_at', 'login_providers'] loop
      assert not has_column_privilege(r, 'public.profiles', c, 'SELECT'), r || ' must not read ' || c;
    end loop;
    foreach c in array array['id', 'player_name', 'player_id', 'auth_user_id', 'avatar_url', 'coins', 'elo', 'owned_item_ids', 'equipped', 'updated_at', 'created_at'] loop
      assert has_column_privilege(r, 'public.profiles', c, 'SELECT'), r || ' reads ' || c;
    end loop;
    assert not has_table_privilege(r, 'public.discord_avatars', 'SELECT'), 'the sources are private';
    assert not has_function_privilege(r, 'public.pending_discord_avatars(integer)', 'EXECUTE');
    assert not has_function_privilege(r, 'public.finish_discord_avatar(uuid,text,text,boolean)', 'EXECUTE');
    assert not has_function_privilege(r, 'public.remember_discord_picture(uuid,text)', 'EXECUTE');
  end loop;
end $$;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
do $$
declare v_url text;
begin
  -- the client's own statement: an update that returns the row
  update profiles set avatar_url = 'https://cdn.discordapp.com/avatars/123456789012345678/newpicture99.png' where auth_user_id = 'a0000000-0000-0000-0000-0000000000d1' returning avatar_url into v_url;
  assert v_url = 'https://example.test/photo.jpg', 'a player may set it and gets no Discord address back';
  perform discord_id from profiles limit 1;
  assert false, 'the id must not be readable';
exception when insufficient_privilege then null;
end $$;
do $$ begin perform player_name, avatar_url from season_leaderboard limit 1; end $$;
reset role;

-- a deleted account takes its copy along
do $$
begin
  perform finish_discord_avatar('b0000000-0000-0000-0000-0000000000d1', source, 'https://x.supabase.co/c') from discord_avatars where profile_id = 'b0000000-0000-0000-0000-0000000000d1';
  update profiles set avatar_url = 'https://cdn.discordapp.com/avatars/123456789012345678/newpicture99.png' where id = 'b0000000-0000-0000-0000-0000000000d1';
  perform finish_discord_avatar('b0000000-0000-0000-0000-0000000000d1', source, 'https://x.supabase.co/c') from discord_avatars where profile_id = 'b0000000-0000-0000-0000-0000000000d1';
  delete from profiles where id in ('b0000000-0000-0000-0000-0000000000d1', 'b0000000-0000-0000-0000-0000000000d2');
  assert (select count(*) from pending_discord_avatars(100) p where p.profile_id = 'b0000000-0000-0000-0000-0000000000d1' and p.gone and p.source = '') = 1, 'the file is to be removed, the id is forgotten';
  assert not exists (select 1 from discord_avatars where profile_id = 'b0000000-0000-0000-0000-0000000000d2'), 'no copy, no trace';
end $$;

rollback;
