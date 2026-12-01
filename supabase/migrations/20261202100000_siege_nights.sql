-- Siege: the board of the most nights survived.
-- Additive only: older app versions never call these functions and keep working.
--   * siege_records keeps each player's best run (nights survived) and how many runs were sent;
--   * submit_siege_nights() keeps the best, refuses anything past what a run can plausibly reach;
--   * get_siege_leaderboard() lists the best runs: [{player_name, avatar_url, nights, updated_at, is_me}].
-- The table is closed to clients like the other boards: everything goes through the two functions.

CREATE TABLE IF NOT EXISTS public.siege_records (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  best_nights integer NOT NULL CHECK (best_nights > 0),
  runs integer NOT NULL DEFAULT 1 CHECK (runs > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_siege_records_best ON public.siege_records (best_nights DESC, updated_at);

ALTER TABLE public.siege_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.siege_records FROM anon, authenticated;

-- Each night needs at least five moves and the first ten; 200 nights is far past any real run.
CREATE OR REPLACE FUNCTION public.siege_max_plausible_nights()
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$ SELECT 200 $$;

CREATE OR REPLACE FUNCTION public.submit_siege_nights(p_nights integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN FALSE; END IF;
  IF p_nights IS NULL OR p_nights <= 0 OR p_nights > public.siege_max_plausible_nights() THEN RETURN FALSE; END IF;
  -- a guest has no profile and no place on a board
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE auth_user_id = auth.uid()) THEN RETURN FALSE; END IF;

  INSERT INTO public.siege_records (user_id, best_nights)
  VALUES (auth.uid(), p_nights)
  ON CONFLICT (user_id) DO UPDATE
    SET best_nights = GREATEST(siege_records.best_nights, EXCLUDED.best_nights),
        runs = siege_records.runs + 1,
        updated_at = CASE WHEN EXCLUDED.best_nights > siege_records.best_nights THEN now() ELSE siege_records.updated_at END;
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_siege_nights(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_siege_nights(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_siege_leaderboard(p_limit integer DEFAULT 50)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
             'player_name', top.player_name, 'avatar_url', top.avatar_url, 'nights', top.best_nights,
             'updated_at', top.updated_at, 'is_me', top.is_me) ORDER BY top.best_nights DESC, top.updated_at)
      FROM (
        SELECT p.player_name, p.avatar_url, s.best_nights, s.updated_at, s.user_id = auth.uid() AS is_me
          FROM public.siege_records s
          JOIN public.profiles p ON p.auth_user_id = s.user_id
         ORDER BY s.best_nights DESC, s.updated_at
         LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100)
      ) top
  ), '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.get_siege_leaderboard(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_siege_leaderboard(integer) TO anon, authenticated;
