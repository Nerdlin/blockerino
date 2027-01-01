-- Row level security already refuses these writes: no policy allows them. The right itself goes too, so that one wrong policy
-- or one table without row level security would not open them. Everything here is written by functions of the server only.
REVOKE INSERT, UPDATE, DELETE ON public.app_config, public.chess_com_claims, public.more_game_match_history, public.more_game_ratings,
  public.player_name_changes, public.season_leaderboard FROM anon, authenticated;
REVOKE DELETE ON public.profiles FROM anon, authenticated;
REVOKE UPDATE, DELETE ON public.match_history FROM anon, authenticated;
-- a stranger without an account writes only to the rooms of matches
REVOKE INSERT, UPDATE, DELETE ON public.profiles, public.friends, public.match_history FROM anon;

-- Small helpers without a fixed search path (they read no tables, the advisor asks for it all the same).
DO $$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.prokind = 'f'
    AND p.proowner = current_user::regrole AND NOT coalesce(array_to_string(p.proconfig, ','), '') LIKE '%search_path%'
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path TO ''public''', f);
  END LOOP;
END $$;
