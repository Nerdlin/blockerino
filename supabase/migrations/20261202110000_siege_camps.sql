-- The Siege camp in the account: stones, the four buildings and what the camp shows on a profile.
-- Additive only: older app versions never call these functions and keep working.
--   * siege_camps keeps one camp per account (closed table: everything goes through the functions);
--   * camp_get / camp_add_stones / camp_upgrade / camp_buy_stones / camp_import are the camp's whole API;
--   * stones come from nights survived (the client reports them, the server caps them per day), buildings (six levels each) are
--     bought here with the server's own price table, stones can also be bought with coins (150 each, 5 less per banner level,
--     3 a day);
--   * get_player_camp() shows a player's camp to whoever their profile is open to (the same privacy rule as get_public_profile).

CREATE TABLE IF NOT EXISTS public.siege_camps (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  stones integer NOT NULL DEFAULT 0 CHECK (stones >= 0),
  earned integer NOT NULL DEFAULT 0 CHECK (earned >= 0),
  wall smallint NOT NULL DEFAULT 0 CHECK (wall BETWEEN 0 AND 6),
  tower smallint NOT NULL DEFAULT 0 CHECK (tower BETWEEN 0 AND 6),
  fire smallint NOT NULL DEFAULT 0 CHECK (fire BETWEEN 0 AND 6),
  flag smallint NOT NULL DEFAULT 0 CHECK (flag BETWEEN 0 AND 6),
  -- the look of each building (classic is free; the others are bought, see camp_style_cost) and the looks owned as 'building:style'
  wall_style text NOT NULL DEFAULT 'classic',
  tower_style text NOT NULL DEFAULT 'classic',
  fire_style text NOT NULL DEFAULT 'classic',
  flag_style text NOT NULL DEFAULT 'classic',
  owned_styles text[] NOT NULL DEFAULT '{}',
  -- false for a row that only holds stones dropped by chests before the camp itself came to the account (see camp_import)
  imported boolean NOT NULL DEFAULT true,
  earn_day date,
  earned_today integer NOT NULL DEFAULT 0,
  buy_day date,
  bought_today integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.siege_camps ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.siege_camps FROM anon, authenticated;

-- What it costs to build the next level of a building from its current level (0..5); NULL at the top.
-- The client has the same table (constants/Camp.ts); a jest test compares both.
CREATE OR REPLACE FUNCTION public.camp_building_cost(p_building text, p_level integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_building
    WHEN 'wall' THEN (ARRAY[4, 10, 20, 35, 55, 80])[p_level + 1]
    WHEN 'tower' THEN (ARRAY[6, 14, 28, 45, 70, 100])[p_level + 1]
    WHEN 'fire' THEN (ARRAY[5, 12, 24, 40, 62, 90])[p_level + 1]
    WHEN 'flag' THEN (ARRAY[3, 8, 16, 30, 50, 75])[p_level + 1]
    ELSE NULL
  END
$$;

CREATE OR REPLACE FUNCTION public.camp_stone_price() RETURNS integer LANGUAGE sql IMMUTABLE AS $$ SELECT 150 $$;
-- Coins for a stone with a banner of this level: 5 off per level, never below 120. The client shows the same rule.
CREATE OR REPLACE FUNCTION public.camp_stone_price_for(p_flag integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$ SELECT GREATEST(120, public.camp_stone_price() - 5 * LEAST(GREATEST(COALESCE(p_flag, 0), 0), 6)) $$;

CREATE OR REPLACE FUNCTION public.camp_stone_daily_limit() RETURNS integer LANGUAGE sql IMMUTABLE AS $$ SELECT 3 $$;
-- Nights a day can plausibly pay (thirty runs of five nights).
CREATE OR REPLACE FUNCTION public.camp_earn_daily_cap() RETURNS integer LANGUAGE sql IMMUTABLE AS $$ SELECT 150 $$;

-- Looks of a building (one set of art for all six levels): what each costs in stones; classic is free and always owned.
-- The client has the same table (constants/Camp.ts); a jest test compares both.
CREATE OR REPLACE FUNCTION public.camp_style_cost(p_building text, p_style text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_building NOT IN ('wall', 'tower', 'fire', 'flag') THEN NULL
    WHEN p_style = 'classic' THEN 0
    WHEN p_style IN ('ember', 'jade', 'bone', 'royal', 'crystal') THEN CASE p_building WHEN 'wall' THEN 25 WHEN 'tower' THEN 30 WHEN 'fire' THEN 25 ELSE 20 END
    ELSE NULL
  END
$$;

CREATE OR REPLACE FUNCTION public.camp_json(r public.siege_camps)
RETURNS jsonb
LANGUAGE sql
STABLE
AS $$
  SELECT jsonb_build_object(
    'status', 'ok',
    'stones', r.stones,
    'earned', r.earned,
    'levels', jsonb_build_object('wall', r.wall, 'tower', r.tower, 'fire', r.fire, 'flag', r.flag),
    'styles', jsonb_build_object('wall', r.wall_style, 'tower', r.tower_style, 'fire', r.fire_style, 'flag', r.flag_style),
    'owned_styles', to_jsonb(r.owned_styles),
    'bought_today', CASE WHEN r.buy_day = (now() AT TIME ZONE 'utc')::date THEN r.bought_today ELSE 0 END,
    'buy_limit', public.camp_stone_daily_limit(),
    'stone_price', public.camp_stone_price_for(r.flag)
  )
$$;

-- The caller's camp: {status: ok | none | unauthenticated, ...}. "none" means no camp saved yet (the client may import its own).
CREATE OR REPLACE FUNCTION public.camp_get()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v public.siege_camps%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('status', 'unauthenticated'); END IF;
  SELECT * INTO v FROM public.siege_camps WHERE user_id = auth.uid();
  IF NOT FOUND OR NOT v.imported THEN
    RETURN jsonb_build_object('status', 'none', 'buy_limit', public.camp_stone_daily_limit(), 'stone_price', public.camp_stone_price());
  END IF;
  RETURN public.camp_json(v);
END;
$$;

-- A run's stones (one per night survived). At most 100 per call and camp_earn_daily_cap() per UTC day.
CREATE OR REPLACE FUNCTION public.camp_add_stones(p_amount integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'utc')::date;
  v public.siege_camps%ROWTYPE;
  v_used integer;
  v_grant integer;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('status', 'unauthenticated'); END IF;
  IF p_amount IS NULL OR p_amount < 1 OR p_amount > 100 THEN RETURN jsonb_build_object('status', 'bad_amount'); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE auth_user_id = auth.uid()) THEN RETURN jsonb_build_object('status', 'no_profile'); END IF;

  INSERT INTO public.siege_camps (user_id) VALUES (auth.uid()) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO v FROM public.siege_camps WHERE user_id = auth.uid() FOR UPDATE;

  v_used := CASE WHEN v.earn_day = v_today THEN v.earned_today ELSE 0 END;
  v_grant := LEAST(p_amount, GREATEST(public.camp_earn_daily_cap() - v_used, 0));

  UPDATE public.siege_camps
     SET stones = stones + v_grant, earned = earned + v_grant, earn_day = v_today, earned_today = v_used + v_grant, updated_at = now()
   WHERE user_id = auth.uid()
  RETURNING * INTO v;

  RETURN public.camp_json(v) || jsonb_build_object('granted', v_grant);
END;
$$;

-- Builds the next level of a building: ok | max | not_enough | unknown_building | no_camp | unauthenticated.
CREATE OR REPLACE FUNCTION public.camp_upgrade(p_building text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v public.siege_camps%ROWTYPE;
  v_level integer;
  v_cost integer;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('status', 'unauthenticated'); END IF;
  IF p_building IS NULL OR p_building NOT IN ('wall', 'tower', 'fire', 'flag') THEN RETURN jsonb_build_object('status', 'unknown_building'); END IF;

  SELECT * INTO v FROM public.siege_camps WHERE user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'no_camp'); END IF;

  v_level := CASE p_building WHEN 'wall' THEN v.wall WHEN 'tower' THEN v.tower WHEN 'fire' THEN v.fire ELSE v.flag END;
  v_cost := public.camp_building_cost(p_building, v_level);
  IF v_cost IS NULL THEN RETURN public.camp_json(v) || jsonb_build_object('status', 'max'); END IF;
  IF v.stones < v_cost THEN RETURN public.camp_json(v) || jsonb_build_object('status', 'not_enough'); END IF;

  UPDATE public.siege_camps
     SET stones = stones - v_cost,
         wall = wall + (p_building = 'wall')::integer,
         tower = tower + (p_building = 'tower')::integer,
         fire = fire + (p_building = 'fire')::integer,
         flag = flag + (p_building = 'flag')::integer,
         updated_at = now()
   WHERE user_id = auth.uid()
  RETURNING * INTO v;

  RETURN public.camp_json(v);
END;
$$;

-- Stones for coins: camp_stone_price() each, camp_stone_daily_limit() a UTC day.
-- ok | not_enough_coins | daily_limit | bad_count | no_profile | unauthenticated; coins is the balance after the call.
CREATE OR REPLACE FUNCTION public.camp_buy_stones(p_count integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'utc')::date;
  v_profile public.profiles%ROWTYPE;
  v public.siege_camps%ROWTYPE;
  v_bought integer;
  v_price integer;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('status', 'unauthenticated'); END IF;
  IF p_count IS NULL OR p_count < 1 OR p_count > public.camp_stone_daily_limit() THEN RETURN jsonb_build_object('status', 'bad_count'); END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE auth_user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'no_profile'); END IF;

  INSERT INTO public.siege_camps (user_id) VALUES (auth.uid()) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO v FROM public.siege_camps WHERE user_id = auth.uid() FOR UPDATE;

  v_bought := CASE WHEN v.buy_day = v_today THEN v.bought_today ELSE 0 END;
  IF v_bought + p_count > public.camp_stone_daily_limit() THEN
    RETURN public.camp_json(v) || jsonb_build_object('status', 'daily_limit', 'coins', v_profile.coins);
  END IF;

  v_price := p_count * public.camp_stone_price_for(v.flag);
  IF v_profile.coins < v_price THEN
    RETURN public.camp_json(v) || jsonb_build_object('status', 'not_enough_coins', 'coins', v_profile.coins);
  END IF;

  UPDATE public.profiles SET coins = coins - v_price WHERE id = v_profile.id RETURNING coins INTO v_profile.coins;
  UPDATE public.siege_camps
     SET stones = stones + p_count, buy_day = v_today, bought_today = v_bought + p_count, updated_at = now()
   WHERE user_id = auth.uid()
  RETURNING * INTO v;

  RETURN public.camp_json(v) || jsonb_build_object('coins', v_profile.coins);
END;
$$;

-- A camp built before the account existed (offline, or as a guest) moves in once, when the account has none.
-- Everything is clamped: levels to 0..6, earned to 1500, and what was spent on buildings counts against what was earned.
CREATE OR REPLACE FUNCTION public.camp_import(p_stones integer, p_earned integer, p_wall integer, p_tower integer, p_fire integer, p_flag integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v public.siege_camps%ROWTYPE;
  l_wall integer := LEAST(GREATEST(COALESCE(p_wall, 0), 0), 6);
  l_tower integer := LEAST(GREATEST(COALESCE(p_tower, 0), 0), 6);
  l_fire integer := LEAST(GREATEST(COALESCE(p_fire, 0), 0), 6);
  l_flag integer := LEAST(GREATEST(COALESCE(p_flag, 0), 0), 6);
  v_spent integer := 0;
  v_earned integer;
  v_held integer;
  i integer;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('status', 'unauthenticated'); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE auth_user_id = auth.uid()) THEN RETURN jsonb_build_object('status', 'no_profile'); END IF;

  SELECT * INTO v FROM public.siege_camps WHERE user_id = auth.uid();
  IF FOUND AND v.imported THEN RETURN public.camp_json(v) || jsonb_build_object('imported', false); END IF;
  v_held := CASE WHEN FOUND THEN v.stones ELSE NULL END;

  FOR i IN 0 .. l_wall - 1 LOOP v_spent := v_spent + public.camp_building_cost('wall', i); END LOOP;
  FOR i IN 0 .. l_tower - 1 LOOP v_spent := v_spent + public.camp_building_cost('tower', i); END LOOP;
  FOR i IN 0 .. l_fire - 1 LOOP v_spent := v_spent + public.camp_building_cost('fire', i); END LOOP;
  FOR i IN 0 .. l_flag - 1 LOOP v_spent := v_spent + public.camp_building_cost('flag', i); END LOOP;

  v_earned := LEAST(GREATEST(COALESCE(p_earned, 0), v_spent), 1500);

  IF v_held IS NULL THEN
    INSERT INTO public.siege_camps (user_id, stones, earned, wall, tower, fire, flag)
    VALUES (auth.uid(), LEAST(GREATEST(COALESCE(p_stones, 0), 0), GREATEST(v_earned - v_spent, 0)), v_earned, l_wall, l_tower, l_fire, l_flag)
    RETURNING * INTO v;
  ELSE
    -- the row held only chest stones: they stay, the device camp is added to them
    UPDATE public.siege_camps
       SET stones = v_held + LEAST(GREATEST(COALESCE(p_stones, 0), 0), GREATEST(v_earned - v_spent, 0)), earned = v_earned,
           wall = l_wall, tower = l_tower, fire = l_fire, flag = l_flag, imported = true, updated_at = now()
     WHERE user_id = auth.uid()
    RETURNING * INTO v;
  END IF;

  RETURN public.camp_json(v) || jsonb_build_object('imported', true);
END;
$$;

-- Another player's camp: {status: not_found | hidden | ok, name, has_camp, earned, levels, best_nights}.
-- Whoever may open the profile may see the camp (everyone / friends only / nobody, see profile_privacy).
CREATE OR REPLACE FUNCTION public.get_player_camp(p_name text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_name text := lower(btrim(coalesce(p_name, '')));
  v_p public.profiles%ROWTYPE;
  v_uid uuid := auth.uid();
  v_target uuid;
  v_is_friend boolean := false;
  v_visibility text := 'everyone';
  v_visible boolean;
  v_camp public.siege_camps%ROWTYPE;
  v_best integer;
BEGIN
  IF v_name = '' THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
  SELECT * INTO v_p FROM public.profiles WHERE lower(player_name) = v_name ORDER BY updated_at DESC NULLS LAST LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
  v_target := v_p.auth_user_id;
  IF v_target IS NULL THEN RETURN jsonb_build_object('status', 'ok', 'name', v_p.player_name, 'has_camp', false); END IF;

  IF v_uid IS NOT NULL AND v_uid <> v_target THEN
    v_is_friend := EXISTS (
      SELECT 1 FROM public.friends
       WHERE status = 'accepted'
         AND ((user_id_1 = v_uid AND user_id_2 = v_target) OR (user_id_1 = v_target AND user_id_2 = v_uid))
    );
  END IF;
  v_visibility := coalesce((SELECT visibility FROM public.profile_privacy WHERE user_id = v_target), 'everyone');
  -- a signed-out caller has no uid: the comparison is NULL, which must read as false
  v_visible := coalesce(v_uid = v_target, false) OR v_visibility = 'everyone' OR (v_visibility = 'friends' AND v_is_friend);
  IF NOT v_visible THEN RETURN jsonb_build_object('status', 'hidden', 'name', v_p.player_name); END IF;

  SELECT * INTO v_camp FROM public.siege_camps WHERE user_id = v_target;
  SELECT best_nights INTO v_best FROM public.siege_records WHERE user_id = v_target;
  IF NOT FOUND THEN v_best := 0; END IF;

  RETURN jsonb_build_object(
    'status', 'ok',
    'name', v_p.player_name,
    'has_camp', v_camp.user_id IS NOT NULL,
    'earned', COALESCE(v_camp.earned, 0),
    'levels', jsonb_build_object('wall', COALESCE(v_camp.wall, 0), 'tower', COALESCE(v_camp.tower, 0), 'fire', COALESCE(v_camp.fire, 0), 'flag', COALESCE(v_camp.flag, 0)),
    'styles', jsonb_build_object('wall', COALESCE(v_camp.wall_style, 'classic'), 'tower', COALESCE(v_camp.tower_style, 'classic'), 'fire', COALESCE(v_camp.fire_style, 'classic'), 'flag', COALESCE(v_camp.flag_style, 'classic')),
    'best_nights', COALESCE(v_best, 0)
  );
END;
$$;

-- Buys a look of a building with stones and puts it on: ok | not_enough | owned | unknown_style | no_camp | unauthenticated.
CREATE OR REPLACE FUNCTION public.camp_buy_style(p_building text, p_style text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v public.siege_camps%ROWTYPE;
  v_cost integer := public.camp_style_cost(p_building, p_style);
  v_key text := p_building || ':' || p_style;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('status', 'unauthenticated'); END IF;
  IF v_cost IS NULL OR v_cost <= 0 THEN RETURN jsonb_build_object('status', 'unknown_style'); END IF;
  SELECT * INTO v FROM public.siege_camps WHERE user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'no_camp'); END IF;
  IF v_key = ANY (v.owned_styles) THEN RETURN public.camp_json(v) || jsonb_build_object('status', 'owned'); END IF;
  IF v.stones < v_cost THEN RETURN public.camp_json(v) || jsonb_build_object('status', 'not_enough'); END IF;
  UPDATE public.siege_camps
     SET stones = stones - v_cost,
         owned_styles = array_append(owned_styles, v_key),
         wall_style = CASE WHEN p_building = 'wall' THEN p_style ELSE wall_style END,
         tower_style = CASE WHEN p_building = 'tower' THEN p_style ELSE tower_style END,
         fire_style = CASE WHEN p_building = 'fire' THEN p_style ELSE fire_style END,
         flag_style = CASE WHEN p_building = 'flag' THEN p_style ELSE flag_style END,
         updated_at = now()
   WHERE user_id = auth.uid()
  RETURNING * INTO v;
  RETURN public.camp_json(v);
END;
$$;

-- Puts on a look the camp owns (classic is always owned): ok | not_owned | unknown_style | no_camp | unauthenticated.
CREATE OR REPLACE FUNCTION public.camp_set_style(p_building text, p_style text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v public.siege_camps%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('status', 'unauthenticated'); END IF;
  IF public.camp_style_cost(p_building, p_style) IS NULL THEN RETURN jsonb_build_object('status', 'unknown_style'); END IF;
  SELECT * INTO v FROM public.siege_camps WHERE user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'no_camp'); END IF;
  IF p_style <> 'classic' AND NOT ((p_building || ':' || p_style) = ANY (v.owned_styles)) THEN
    RETURN public.camp_json(v) || jsonb_build_object('status', 'not_owned');
  END IF;
  UPDATE public.siege_camps
     SET wall_style = CASE WHEN p_building = 'wall' THEN p_style ELSE wall_style END,
         tower_style = CASE WHEN p_building = 'tower' THEN p_style ELSE tower_style END,
         fire_style = CASE WHEN p_building = 'fire' THEN p_style ELSE fire_style END,
         flag_style = CASE WHEN p_building = 'flag' THEN p_style ELSE flag_style END,
         updated_at = now()
   WHERE user_id = auth.uid()
  RETURNING * INTO v;
  RETURN public.camp_json(v);
END;
$$;

REVOKE ALL ON FUNCTION public.camp_buy_style(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.camp_set_style(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.camp_buy_style(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.camp_set_style(text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.camp_get() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.camp_add_stones(integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.camp_upgrade(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.camp_buy_stones(integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.camp_import(integer, integer, integer, integer, integer, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_player_camp(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.camp_get() TO authenticated;
GRANT EXECUTE ON FUNCTION public.camp_add_stones(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.camp_upgrade(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.camp_buy_stones(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.camp_import(integer, integer, integer, integer, integer, integer) TO authenticated;
-- Guests may open camps of profiles that are open to everyone, like profiles themselves.
GRANT EXECUTE ON FUNCTION public.get_player_camp(text) TO anon, authenticated;
