-- The "Winter Event" (10 December 2026 - 15 January 2027, UTC): finish solo games, collect event stars, claim five steps
-- (coins, keys and, on the 3rd and 5th, chest-only cosmetics).
--   * One star per finished solo game, reported by the client. The server only counts what falls inside the event window,
--     at most 5 a day, so the last step (40 stars) takes at least 8 days and a script cannot empty the event at once.
--     The steps follow how people play: a signed-in player usually finishes 1-2 solo games on a day they play.
--   * winter_event_state(): the window, the star total and the steps with claimed / ready flags.
--   * claim_winter_event(step): pays one step once (coins, keys, items), like claim_monthly_quest.
-- Client: constants/WinterEvent.ts (mirrors the step table; a jest test compares both), components/WinterEventCard.tsx.

CREATE TABLE IF NOT EXISTS public.winter_event_progress (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day date NOT NULL,
  games integer NOT NULL DEFAULT 0 CHECK (games >= 0),
  PRIMARY KEY (user_id, day)
);
ALTER TABLE public.winter_event_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.winter_event_progress FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.winter_event_claims (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  step smallint NOT NULL CHECK (step BETWEEN 1 AND 5),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, step)
);
ALTER TABLE public.winter_event_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.winter_event_claims FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.winter_event_start() RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$ SELECT timestamptz '2026-12-10 00:00:00+00' $$;
CREATE OR REPLACE FUNCTION public.winter_event_end() RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$ SELECT timestamptz '2027-01-16 00:00:00+00' $$;

-- stars needed, coins, keys, items
CREATE OR REPLACE FUNCTION public.winter_event_step(p_i integer)
RETURNS TABLE (stars integer, coins integer, keys integer, items text[])
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT s, c, k, it FROM (VALUES
    (1, 3, 500, 2, ARRAY[]::text[]),
    (2, 8, 1100, 3, ARRAY[]::text[]),
    (3, 15, 1500, 4, ARRAY['background_chest_northern']::text[]),
    (4, 25, 2200, 5, ARRAY[]::text[]),
    (5, 40, 3300, 8, ARRAY['piece_chest_prism']::text[])
  ) AS t(i, s, c, k, it) WHERE i = p_i;
$$;
REVOKE ALL ON FUNCTION public.winter_event_step(integer) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._winter_event_state(p_user uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH totals AS (
    SELECT COALESCE(sum(games), 0)::integer AS stars
      FROM public.winter_event_progress WHERE user_id = p_user
  )
  SELECT jsonb_build_object(
    'status', 'ok',
    'starts_at', public.winter_event_start(),
    'ends_at', public.winter_event_end(),
    'active', now() >= public.winter_event_start() AND now() < public.winter_event_end(),
    'stars', t.stars,
    'steps', (
      SELECT jsonb_agg(jsonb_build_object(
        'i', i, 'stars', s.stars, 'coins', s.coins, 'keys', s.keys, 'items', to_jsonb(s.items),
        'claimed', EXISTS (SELECT 1 FROM public.winter_event_claims c WHERE c.user_id = p_user AND c.step = i),
        'ready', t.stars >= s.stars) ORDER BY i)
      FROM generate_series(1, 5) AS i, LATERAL public.winter_event_step(i) AS s)
  ) FROM totals t;
$$;
REVOKE ALL ON FUNCTION public._winter_event_state(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.winter_event_state()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('status', 'unauthenticated'); END IF;
  RETURN public._winter_event_state(auth.uid());
END;
$$;
REVOKE ALL ON FUNCTION public.winter_event_state() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.winter_event_state() TO authenticated;

CREATE OR REPLACE FUNCTION public.winter_event_report(p_games integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  c_games_per_day CONSTANT integer := 5;
  v_today date := (now() AT TIME ZONE 'utc')::date;
  v_games integer := LEAST(GREATEST(COALESCE(p_games, 0), 0), 5);
  v_have integer;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('status', 'unauthenticated'); END IF;
  IF public.is_anonymous_caller() THEN RETURN jsonb_build_object('status', 'guest'); END IF;
  IF now() < public.winter_event_start() OR now() >= public.winter_event_end() THEN
    RETURN public._winter_event_state(auth.uid()) || jsonb_build_object('status', 'inactive');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE auth_user_id = auth.uid()) THEN
    RETURN jsonb_build_object('status', 'no_profile');
  END IF;

  INSERT INTO public.winter_event_progress (user_id, day) VALUES (auth.uid(), v_today) ON CONFLICT DO NOTHING;
  SELECT games INTO v_have
    FROM public.winter_event_progress WHERE user_id = auth.uid() AND day = v_today FOR UPDATE;
  UPDATE public.winter_event_progress
     SET games = games + LEAST(v_games, GREATEST(c_games_per_day - v_have, 0))
   WHERE user_id = auth.uid() AND day = v_today;
  RETURN public._winter_event_state(auth.uid());
END;
$$;
REVOKE ALL ON FUNCTION public.winter_event_report(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.winter_event_report(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.claim_winter_event(p_step integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_profile public.profiles%ROWTYPE;
  v_step record;
  v_stars integer;
  v_inserted integer;
  v_wallet integer;
  v_item text;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('status', 'unauthenticated'); END IF;
  IF public.is_anonymous_caller() THEN RETURN jsonb_build_object('status', 'guest'); END IF;
  IF p_step IS NULL OR p_step NOT IN (1, 2, 3, 4, 5) THEN RETURN jsonb_build_object('status', 'bad_step'); END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE auth_user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'no_profile'); END IF;

  SELECT * INTO v_step FROM public.winter_event_step(p_step);
  SELECT COALESCE(sum(games), 0) INTO v_stars FROM public.winter_event_progress WHERE user_id = auth.uid();
  IF v_stars < v_step.stars THEN
    RETURN public._winter_event_state(auth.uid()) || jsonb_build_object('status', 'locked');
  END IF;

  INSERT INTO public.winter_event_claims (user_id, step) VALUES (auth.uid(), p_step) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted = 0 THEN RETURN public._winter_event_state(auth.uid()) || jsonb_build_object('status', 'already'); END IF;

  UPDATE public.profiles SET coins = coins + v_step.coins WHERE id = v_profile.id RETURNING coins INTO v_wallet;
  PERFORM public._grant_keys(v_profile.id, v_step.keys);
  FOREACH v_item IN ARRAY v_step.items LOOP
    UPDATE public.profiles
       SET owned_item_ids = array_append(COALESCE(owned_item_ids, '{}'), v_item)
     WHERE id = v_profile.id AND NOT (v_item = ANY (COALESCE(owned_item_ids, '{}')));
  END LOOP;

  RETURN public._winter_event_state(auth.uid()) || jsonb_build_object(
    'status', 'ok', 'step', p_step, 'coins', v_step.coins, 'keys', v_step.keys,
    'items', to_jsonb(v_step.items), 'wallet', v_wallet);
END;
$$;
REVOKE ALL ON FUNCTION public.claim_winter_event(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_winter_event(integer) TO authenticated;
