create or replace function public.camp_cave_damage() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.camp_power(new) < 16 and new.cave_until is null then
    new.cave_hits := 0;
  elsif old.cave_until is null and old.imported and new.earned > old.earned
      and public.camp_power(old) >= 16
      and (new.earn_day, new.earned_today) is distinct from (old.earn_day, old.earned_today) then
    new.cave_hits := least(12, old.cave_hits + (new.earned - old.earned));
  end if;
  return new;
end;
$$;
create or replace function public.siege_reset_buildings(p_owner uuid, p_event text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner then return false; end if;
  insert into public.siege_crown_losses(owner, event_id) values (p_owner, p_event)
    on conflict do nothing;
  if not found then return true; end if;
  update public.siege_camps set wall = 0, tower = 0, fire = 0, flag = 0,
    districts = '{}'::jsonb, updated_at = now() where user_id = p_owner;
  return true;
end;
$$;
revoke all on function public.siege_reset_buildings(uuid, text) from public, anon;
grant execute on function public.siege_reset_buildings(uuid, text) to authenticated;

-- Older clients can retry outstanding events without clearing wallets.
create or replace function public.siege_lose_crown(p_owner uuid, p_event text)
returns boolean language sql security invoker set search_path = ''
as $$ select public.siege_reset_buildings(p_owner, p_event) $$;

CREATE OR REPLACE FUNCTION public.camp_get()
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v public.siege_camps%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('status', 'unauthenticated'); END IF;
  UPDATE public.siege_camps
     SET cave_until = null, cave_hits = 0, wall = 0, tower = 0, fire = 0, flag = 0, districts = '{}'::jsonb, stones = stones + 60, earned = earned + 60, updated_at = now()
   WHERE user_id = auth.uid() AND cave_until <= now();
  SELECT * INTO v FROM public.siege_camps WHERE user_id = auth.uid();
  IF NOT FOUND OR NOT v.imported THEN
    RETURN jsonb_build_object('status', 'none', 'buy_limit', public.camp_stone_daily_limit(), 'stone_price', public.camp_stone_price());
  END IF;
  RETURN public.camp_json(v);
END;
$$;
