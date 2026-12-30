-- Check for 20261231050000_copy_google_pictures.sql. Everything is rolled back; any failed assert stops the run.
begin;
insert into auth.users (id, email) values ('a0000000-0000-0000-0000-0000000000e1', 'g@example.test');
insert into profiles (id, player_name, auth_user_id, avatar_url) values
  ('b0000000-0000-0000-0000-0000000000e1', 'GoogleOne', 'a0000000-0000-0000-0000-0000000000e1', 'https://lh3.googleusercontent.com/a/ACg8ocAAAAAAAAAAAAAAAAAAAA_-x=s96-c');
do $$
declare
  one uuid := 'b0000000-0000-0000-0000-0000000000e1';
  own text := 'https://lh3.googleusercontent.com/a/ACg8ocAAAAAAAAAAAAAAAAAAAA_-x=s96-c';
  src text := 'https://lh3.googleusercontent.com/a/ACg8ocAAAAAAAAAAAAAAAAAAAA_-x=s128-c';
  copy text := 'https://x.supabase.co/storage/v1/object/public/avatars/discord/g?v=1';
begin
  assert (select avatar_url from profiles where id = one) = own, 'a Google picture stays until the copy is ready';
  assert (select count(*) from pending_discord_avatars(100) p where p.profile_id = one and p.source = src) = 1, 'and waits to be copied';
  perform finish_discord_avatar(one, src, null, true);
  assert (select avatar_url from profiles where id = one) = own, 'without a copy the picture is left as it was';
  update discord_avatars set attempts = 0 where profile_id = one;
  perform finish_discord_avatar(one, src, copy);
  assert (select avatar_url from profiles where id = one) = copy, 'the copy is shown';
  update profiles set avatar_url = own where id = one;
  assert (select avatar_url from profiles where id = one) = copy, 'the next sign-in brings the same copy';
  update profiles set avatar_url = null where id = one;
  assert (select avatar_url from profiles where id = one) is null and not (select wanted from discord_avatars where profile_id = one), 'a removed picture is removed';
  update profiles set avatar_url = 'https://cdn.discordapp.com/avatars/123456789012345678/abcdef123456.png' where id = one;
  assert (select avatar_url from profiles where id = one) is null, 'a Discord address still never shows';
  update profiles set avatar_url = 'https://example.test/me.jpg' where id = one;
  assert (select avatar_url from profiles where id = one) = 'https://example.test/me.jpg', 'any other picture is left alone';
  assert outside_picture_source('https://lh3.googleusercontent.com.evil.test/a/ACg8ocAAAAAAAAAAAAAAAAAAAA') is null;
  assert outside_picture_source('https://lh3.googleusercontent.com/a/../../x') is null;
  assert outside_picture_source('https://t.me/i/userpic/320/NMSCfbURs1QsMN6c1B362JZprS.svg') = 'https://t.me/i/userpic/320/NMSCfbURs1QsMN6c1B362JZprS.svg';
  assert outside_picture_source(null) is null;
end $$;
rollback;
