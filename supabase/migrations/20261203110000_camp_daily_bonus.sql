-- The banner of the Siege camp adds coins to the daily reward: 5 for every level (0..30). Only claim_daily_reward changes
-- (the live definition plus that one line); the preview of the next reward does not include it.
CREATE OR REPLACE FUNCTION public.camp_daily_bonus(p_user uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$ SELECT COALESCE((SELECT 5 * flag FROM public.siege_camps WHERE user_id = p_user AND imported), 0) $$;
REVOKE ALL ON FUNCTION public.camp_daily_bonus(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_daily_reward()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_today date := (now() AT TIME ZONE 'utc')::date;
  v_season text := public.current_season_key();
  v_profile public.profiles%ROWTYPE;
  v_streak integer;
  v_reward integer;
  v_size text;
  v_owned text[];
  v_item text;
  v_chest jsonb := NULL;
  v_chest_coins integer := 0;
  v_used integer;
  v_grant integer;
  v_freezes integer;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('status', 'unauthenticated'); END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE auth_user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'no_profile'); END IF;

  v_owned := COALESCE(v_profile.owned_item_ids, '{}');

  IF v_profile.streak_last_day = v_today AND v_profile.streak_season IS NOT DISTINCT FROM v_season THEN
    RETURN jsonb_build_object(
      'status', 'already', 'streak', v_profile.streak_count, 'best', v_profile.streak_best,
      'coins', v_profile.coins, 'next_reward', public.streak_reward_coins(v_profile.streak_count + 1),
      'next_chest', public.streak_chest(v_profile.streak_count + 1), 'chest', NULL,
      'owned_item_ids', to_jsonb(v_owned),
      'freezes_used', 0, 'freezes_left', v_profile.streak_freezes, 'freeze_granted', false
    );
  END IF;

  v_streak := public._streak_next_day(v_profile, v_today);
  v_used := public._streak_freezes_used(v_profile, v_today);
  v_reward := public.streak_reward_coins(v_streak) + public.camp_daily_bonus(auth.uid());
  v_size := public.streak_chest(v_streak);
  v_grant := CASE WHEN v_streak IN (14, 28) THEN 1 ELSE 0 END;
  v_freezes := LEAST(public.streak_freeze_cap(), v_profile.streak_freezes - v_used + v_grant);

  IF v_size IS NOT NULL THEN
    v_chest := public.open_chest(v_size, v_owned);
    v_item := v_chest ->> 'item_id';
    v_chest_coins := COALESCE((v_chest ->> 'coins')::integer, 0);
  END IF;

  IF v_item IS NOT NULL THEN
    v_owned := array_append(v_owned, v_item);
  END IF;

  UPDATE public.profiles
     SET coins = coins + v_reward + v_chest_coins,
         owned_item_ids = v_owned,
         streak_count = v_streak,
         streak_best = GREATEST(streak_best, v_streak),
         streak_last_day = v_today,
         streak_season = v_season,
         streak_freezes = v_freezes
   WHERE id = v_profile.id
  RETURNING coins, streak_best INTO v_profile.coins, v_profile.streak_best;

  RETURN jsonb_build_object(
    'status', 'claimed', 'streak', v_streak, 'reward', v_reward, 'best', v_profile.streak_best,
    'coins', v_profile.coins, 'next_reward', public.streak_reward_coins(v_streak + 1),
    'next_chest', public.streak_chest(v_streak + 1), 'chest', v_chest,
    'owned_item_ids', to_jsonb(v_owned),
    'freezes_used', v_used, 'freezes_left', v_freezes,
    'freeze_granted', v_grant = 1 AND v_profile.streak_freezes - v_used < public.streak_freeze_cap()
  );
END;
$function$
;
