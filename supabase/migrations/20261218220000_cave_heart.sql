-- Applied separately after crown loss. No direct player writes to the camp table.
alter table public.siege_camps
  add column districts jsonb not null default '{}'::jsonb,
  add column cave_hits integer not null default 0 check (cave_hits between 0 and 12),
  add column cave_until timestamptz;

create function public.camp_power(r public.siege_camps) returns integer
language sql immutable set search_path = '' as $$
  select r.wall + r.tower + r.fire + r.flag + coalesce((r.districts->>'mill')::integer,0)
    + coalesce((r.districts->>'forge')::integer,0) + coalesce((r.districts->>'range')::integer,0)
$$;

create function public.camp_build_district(p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v public.siege_camps%rowtype;
  lv integer;
  price integer;
begin
  if p_id is null or p_id not in ('mill','forge','range') then return null; end if;
  select * into v from public.siege_camps where user_id = auth.uid() and imported for update;
  if not found or v.cave_until <= now() then return null; end if;
  lv := coalesce((v.districts->>p_id)::integer,0);
  price := (array[5,15,35])[lv+1];
  if price is null or v.stones < price then return null; end if;
  update public.siege_camps set stones = stones - price, updated_at = now(),
    districts = jsonb_set(districts, array[p_id], to_jsonb(lv + 1))
    where user_id = auth.uid() returning * into v;
  return public.camp_json(v);
end;
$$;
revoke all on function public.camp_build_district(text) from public, anon;
grant execute on function public.camp_build_district(text) to authenticated;

create function public.camp_cave_damage() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.earned = 0 and new.stones = 0 and new.wall + new.tower + new.fire + new.flag = 0 then
    new.districts := '{}'::jsonb;
  end if;
  if public.camp_power(new) < 16 then
    new.cave_hits := 0;
    new.cave_until := null;
  elsif old.cave_until is null and old.imported and new.earned > old.earned
      and public.camp_power(old) >= 16
      and (new.earn_day, new.earned_today) is distinct from (old.earn_day, old.earned_today) then
    new.cave_hits := least(12, old.cave_hits + (new.earned - old.earned));
  end if;
  return new;
end;
$$;
create trigger camp_cave_damage before update on public.siege_camps
for each row execute function public.camp_cave_damage();

create function public.camp_break_heart() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.siege_camps%rowtype;
begin
  update public.siege_camps set cave_until = now() + interval '168 hours', updated_at = now()
    where user_id = auth.uid() and imported and cave_hits = 12 and cave_until is null
      and public.camp_power(siege_camps) >= 16 returning * into v;
  if not found then return jsonb_build_object('status', 'unavailable'); end if;
  return public.camp_json(v);
end;
$$;
revoke all on function public.camp_break_heart() from public, anon;
grant execute on function public.camp_break_heart() to authenticated;

CREATE OR REPLACE FUNCTION public.camp_json(r public.siege_camps)
RETURNS jsonb
LANGUAGE sql
STABLE
AS $$
  SELECT jsonb_build_object(
    'status', 'ok',
    'districts', r.districts,
    'cave_hits', r.cave_hits,
    'cave_until', floor(extract(epoch from r.cave_until) * 1000),
    'stones', r.stones,
    'earned', r.earned,
    'levels', jsonb_build_object('wall', r.wall, 'tower', r.tower, 'fire', r.fire, 'flag', r.flag),
    'styles', jsonb_build_object('wall', r.wall_style, 'tower', r.tower_style, 'fire', r.fire_style, 'flag', r.flag_style),
    'owned_styles', to_jsonb(r.owned_styles),
    'hero', r.hero,
    'owned_hero', to_jsonb(r.owned_hero),
    'bought_today', CASE WHEN r.buy_day = (now() AT TIME ZONE 'utc')::date THEN r.bought_today ELSE 0 END,
    'buy_limit', public.camp_stone_daily_limit(),
    'stone_price', public.camp_stone_price_for(r.flag)
  )
$$;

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
     SET wall = 0, tower = 0, fire = 0, flag = 0, districts = '{}'::jsonb, stones = stones + 60, earned = earned + 60, updated_at = now()
   WHERE user_id = auth.uid() AND cave_until <= now();
  SELECT * INTO v FROM public.siege_camps WHERE user_id = auth.uid();
  IF NOT FOUND OR NOT v.imported THEN
    RETURN jsonb_build_object('status', 'none', 'buy_limit', public.camp_stone_daily_limit(), 'stone_price', public.camp_stone_price());
  END IF;
  RETURN public.camp_json(v);
END;
$$;
