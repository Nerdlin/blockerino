-- Two repairs of the camp's server (the Siege is not released: nobody calls the old signatures yet).
--   * camp_add_stones takes a request id: an answer lost on the way is asked for again and never paid twice;
--   * camp_import moves in the whole camp of a guest: the districts and the looks too, not only the four buildings.

create table if not exists public.siege_stone_grants (
  owner uuid not null references auth.users(id) on delete cascade,
  request_id text not null check (length(request_id) between 8 and 80),
  granted integer not null,
  created_at timestamptz not null default now(),
  primary key (owner, request_id)
);
alter table public.siege_stone_grants enable row level security;
revoke all on public.siege_stone_grants from public, anon, authenticated;

drop function if exists public.camp_add_stones(integer);
create or replace function public.camp_add_stones(p_amount integer, p_request text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'utc')::date;
  v public.siege_camps%rowtype;
  v_used integer;
  v_grant integer;
begin
  if auth.uid() is null then return jsonb_build_object('status', 'unauthenticated'); end if;
  if p_amount is null or p_amount < 1 or p_amount > 100 then return jsonb_build_object('status', 'bad_amount'); end if;
  if p_request is null or length(p_request) not between 8 and 80 then return jsonb_build_object('status', 'bad_request'); end if;
  if not exists (select 1 from public.profiles where auth_user_id = auth.uid()) then return jsonb_build_object('status', 'no_profile'); end if;

  insert into public.siege_camps (user_id) values (auth.uid()) on conflict (user_id) do nothing;
  -- the lock also puts two copies of one request in a line
  select * into v from public.siege_camps where user_id = auth.uid() for update;

  select granted into v_grant from public.siege_stone_grants where owner = auth.uid() and request_id = p_request;
  if found then return public.camp_json(v) || jsonb_build_object('granted', v_grant, 'repeated', true); end if;

  v_used := case when v.earn_day = v_today then v.earned_today else 0 end;
  v_grant := least(p_amount, greatest(public.camp_earn_daily_cap() - v_used, 0));
  insert into public.siege_stone_grants (owner, request_id, granted) values (auth.uid(), p_request, v_grant);
  -- a device repeats a request at its next start; nothing waits for months
  delete from public.siege_stone_grants where owner = auth.uid() and created_at < now() - interval '90 days';

  update public.siege_camps
     set stones = stones + v_grant, earned = earned + v_grant, earn_day = v_today, earned_today = v_used + v_grant, updated_at = now()
   where user_id = auth.uid()
  returning * into v;
  return public.camp_json(v) || jsonb_build_object('granted', v_grant);
end;
$$;
revoke all on function public.camp_add_stones(integer, text) from public, anon;
grant execute on function public.camp_add_stones(integer, text) to authenticated;

-- The device says what it has, the server checks it: levels stay in their range, a look must exist, a worn look must be
-- owned, and everything together (buildings, districts, looks, stones) is worth at most 1500 stones, as before.
drop function if exists public.camp_import(integer, integer, integer, integer, integer, integer);
create or replace function public.camp_import(
  p_stones integer, p_earned integer, p_wall integer, p_tower integer, p_fire integer, p_flag integer,
  p_districts jsonb default null, p_styles jsonb default null, p_owned_styles text[] default null,
  p_hero jsonb default null, p_owned_hero text[] default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c_cap constant integer := 1500;
  v public.siege_camps%rowtype;
  l_wall integer := least(greatest(coalesce(p_wall, 0), 0), 6);
  l_tower integer := least(greatest(coalesce(p_tower, 0), 0), 6);
  l_fire integer := least(greatest(coalesce(p_fire, 0), 0), 6);
  l_flag integer := least(greatest(coalesce(p_flag, 0), 0), 6);
  v_districts jsonb := '{}'::jsonb;
  v_styles text[];
  v_items text[];
  v_hero jsonb;
  v_worn jsonb := '{}'::jsonb;
  v_built integer;
  v_looks integer := 0;
  v_earned integer;
  v_level integer;
  v_cost integer;
  k text;
  w text;
begin
  if auth.uid() is null then return jsonb_build_object('status', 'unauthenticated'); end if;
  if not exists (select 1 from public.profiles where auth_user_id = auth.uid()) then return jsonb_build_object('status', 'no_profile'); end if;

  insert into public.siege_camps (user_id, imported) values (auth.uid(), false) on conflict (user_id) do nothing;
  select * into v from public.siege_camps where user_id = auth.uid() for update;
  if v.imported then return public.camp_json(v) || jsonb_build_object('imported', false); end if;

  select coalesce(sum(public.camp_building_cost(b.id, n)), 0) into v_built
    from (values ('wall', l_wall), ('tower', l_tower), ('fire', l_fire), ('flag', l_flag)) as b(id, lv),
         lateral generate_series(0, b.lv - 1) as n;

  foreach k in array array['mill', 'forge', 'range'] loop
    if jsonb_typeof(p_districts -> k) = 'number' then
      v_level := floor(least(greatest((p_districts ->> k)::numeric, 0), 3))::integer;
      if v_level > 0 then
        v_districts := v_districts || jsonb_build_object(k, v_level);
        v_built := v_built + (array[5, 20, 55])[v_level];
      end if;
    end if;
  end loop;

  v_styles := v.owned_styles;
  foreach k in array coalesce(p_owned_styles[1:100], '{}') loop
    v_cost := public.camp_style_cost(split_part(k, ':', 1), split_part(k, ':', 2));
    if v_cost > 0 and k = split_part(k, ':', 1) || ':' || split_part(k, ':', 2) and not (k = any (v_styles))
       and v_built + v_looks + v_cost <= c_cap then
      v_styles := v_styles || k;
      v_looks := v_looks + v_cost;
    end if;
  end loop;

  v_items := v.owned_hero;
  foreach k in array coalesce(p_owned_hero[1:100], '{}') loop
    v_cost := public.hero_item_cost(split_part(k, ':', 1), split_part(k, ':', 2));
    if v_cost > 0 and k = split_part(k, ':', 1) || ':' || split_part(k, ':', 2) and not (k = any (v_items))
       and v_built + v_looks + v_cost <= c_cap then
      v_items := v_items || k;
      v_looks := v_looks + v_cost;
    end if;
  end loop;

  foreach k in array array['wall', 'tower', 'fire', 'flag'] loop
    w := p_styles ->> k;
    v_worn := v_worn || jsonb_build_object(k, case when w is not null and (k || ':' || w) = any (v_styles) then w else 'classic' end);
  end loop;

  v_hero := v.hero;
  foreach k in array array['legend', 'mount', 'cape', 'body', 'outfit', 'weapon'] loop
    w := p_hero ->> k;
    v_cost := public.hero_item_cost(k, w);
    if v_cost = 0 or (v_cost > 0 and (k || ':' || w) = any (v_items)) then
      v_hero := v_hero || jsonb_build_object(k, w);
    end if;
  end loop;

  -- `earned` starts again after a lost crown while the looks stay, so the looks are not counted against it
  v_earned := least(greatest(coalesce(p_earned, 0), v_built), c_cap);
  update public.siege_camps
     set stones = v.stones + greatest(least(coalesce(p_stones, 0), v_earned - v_built, c_cap - v_built - v_looks), 0),
         earned = v_earned,
         wall = l_wall, tower = l_tower, fire = l_fire, flag = l_flag, districts = v_districts,
         owned_styles = v_styles, wall_style = v_worn ->> 'wall', tower_style = v_worn ->> 'tower',
         fire_style = v_worn ->> 'fire', flag_style = v_worn ->> 'flag',
         owned_hero = v_items, hero = v_hero, imported = true, updated_at = now()
   where user_id = auth.uid()
  returning * into v;
  return public.camp_json(v) || jsonb_build_object('imported', true);
end;
$$;
revoke all on function public.camp_import(integer, integer, integer, integer, integer, integer, jsonb, jsonb, text[], jsonb, text[]) from public, anon;
grant execute on function public.camp_import(integer, integer, integer, integer, integer, integer, jsonb, jsonb, text[], jsonb, text[]) to authenticated;
