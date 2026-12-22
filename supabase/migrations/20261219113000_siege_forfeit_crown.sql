create or replace function public.siege_forfeit_crown(p_owner uuid, p_event text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner then return false; end if;
  insert into public.siege_crown_losses(owner, event_id) values (p_owner, p_event)
    on conflict do nothing;
  if not found then return true; end if;
  -- Same lock order as camp_buy_stones. Leave cave_until and all purchased looks intact.
  update public.profiles set coins = 0, updated_at = now() where auth_user_id = p_owner;
  update public.siege_camps set stones = 0, earned = 0, wall = 0, tower = 0, fire = 0, flag = 0,
    districts = '{}'::jsonb, updated_at = now() where user_id = p_owner;
  return true;
end;
$$;
revoke all on function public.siege_forfeit_crown(uuid, text) from public, anon;
grant execute on function public.siege_forfeit_crown(uuid, text) to authenticated;

