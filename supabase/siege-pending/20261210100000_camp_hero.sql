-- The hero of the camp: a rider who rides along the bank in the full screen view of the village. He is dressed from four
-- slots (mount, cape, outfit, weapon); the first item of a slot is free, the others cost stones. The client has the same
-- table (constants/CampHero.ts); a jest test compares both. Worn items show on the camp of a player in their profile.

ALTER TABLE public.siege_camps
  ADD COLUMN IF NOT EXISTS hero jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS owned_hero text[] NOT NULL DEFAULT '{}';

-- What an item costs in stones: NULL for an unknown slot or item, 0 for the first (free) item of a slot.
CREATE OR REPLACE FUNCTION public.hero_item_cost(p_slot text, p_item text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT t.cost FROM (VALUES
    ('legend', 'none', 0),
    ('legend', 'silver', 0),
    ('legend', 'fire', 120),
    ('legend', 'frost', 120),
    ('legend', 'toxic', 120),
    ('legend', 'void', 140),
    ('legend', 'sun', 160),
    ('mount', 'chestnut', 0),
    ('mount', 'bone', 30),
    ('mount', 'unicorn', 40),
    ('mount', 'wolf', 45),
    ('mount', 'fire', 50),
    ('mount', 'crocodile', 60),
    ('cape', 'red', 0),
    ('cape', 'blue', 10),
    ('cape', 'violet', 10),
    ('cape', 'green', 10),
    ('cape', 'starry', 25),
    ('cape', 'flame', 35),
    ('body', 'human', 0),
    ('body', 'skeleton', 30),
    ('body', 'orc', 30),
    ('body', 'robot', 40),
    ('body', 'demon', 50),
    ('outfit', 'king', 0),
    ('outfit', 'knight', 25),
    ('outfit', 'ranger', 25),
    ('outfit', 'wizard', 35),
    ('outfit', 'pirate', 35),
    ('outfit', 'ninja', 40),
    ('weapon', 'sword', 0),
    ('weapon', 'spear', 15),
    ('weapon', 'bow', 15),
    ('weapon', 'hammer', 25),
    ('weapon', 'staff', 30),
    ('weapon', 'flame', 40)
  ) AS t(slot, item, cost) WHERE t.slot = p_slot AND t.item = p_item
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
    'hero', r.hero,
    'owned_hero', to_jsonb(r.owned_hero),
    'bought_today', CASE WHEN r.buy_day = (now() AT TIME ZONE 'utc')::date THEN r.bought_today ELSE 0 END,
    'buy_limit', public.camp_stone_daily_limit(),
    'stone_price', public.camp_stone_price_for(r.flag)
  )
$$;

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
    'hero', COALESCE(v_camp.hero, '{}'::jsonb),
    'best_nights', COALESCE(v_best, 0)
  );
END;
$$;

-- Buys an item of the hero with stones and puts it on: ok | not_enough | owned | unknown_item | no_camp | unauthenticated.
CREATE OR REPLACE FUNCTION public.camp_buy_hero(p_slot text, p_item text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v public.siege_camps%ROWTYPE;
  v_cost integer := public.hero_item_cost(p_slot, p_item);
  v_key text := p_slot || ':' || p_item;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('status', 'unauthenticated'); END IF;
  IF v_cost IS NULL OR v_cost <= 0 THEN RETURN jsonb_build_object('status', 'unknown_item'); END IF;
  SELECT * INTO v FROM public.siege_camps WHERE user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'no_camp'); END IF;
  IF v_key = ANY (v.owned_hero) THEN RETURN public.camp_json(v) || jsonb_build_object('status', 'owned'); END IF;
  IF v.stones < v_cost THEN RETURN public.camp_json(v) || jsonb_build_object('status', 'not_enough'); END IF;
  UPDATE public.siege_camps
     SET stones = stones - v_cost,
         owned_hero = array_append(owned_hero, v_key),
         hero = jsonb_set(hero, ARRAY[p_slot], to_jsonb(p_item)),
         updated_at = now()
   WHERE user_id = auth.uid()
  RETURNING * INTO v;
  RETURN public.camp_json(v);
END;
$$;

-- Puts on an item the camp owns (the free item of a slot is always owned): ok | not_owned | unknown_item | no_camp | unauthenticated.
CREATE OR REPLACE FUNCTION public.camp_set_hero(p_slot text, p_item text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v public.siege_camps%ROWTYPE;
  v_cost integer := public.hero_item_cost(p_slot, p_item);
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('status', 'unauthenticated'); END IF;
  IF v_cost IS NULL THEN RETURN jsonb_build_object('status', 'unknown_item'); END IF;
  SELECT * INTO v FROM public.siege_camps WHERE user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'no_camp'); END IF;
  IF v_cost > 0 AND NOT ((p_slot || ':' || p_item) = ANY (v.owned_hero)) THEN
    RETURN public.camp_json(v) || jsonb_build_object('status', 'not_owned');
  END IF;
  UPDATE public.siege_camps
     SET hero = jsonb_set(hero, ARRAY[p_slot], to_jsonb(p_item)),
         updated_at = now()
   WHERE user_id = auth.uid()
  RETURNING * INTO v;
  RETURN public.camp_json(v);
END;
$$;

REVOKE ALL ON FUNCTION public.camp_buy_hero(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.camp_set_hero(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.camp_buy_hero(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.camp_set_hero(text, text) TO authenticated;
