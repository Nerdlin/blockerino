-- Admin panel: give (or take) Siege camp stones. Same shape as admin_adjust_coins: logged, one row per call.
-- A player with no camp row yet gets one that only holds the stones (imported = false, like chest stones).
CREATE OR REPLACE FUNCTION public.admin_adjust_stones(p_profile_id uuid, p_delta integer, p_reason text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid;
  v_before integer;
  v_after integer;
BEGIN
  PERFORM public.admin_require();
  IF p_delta IS NULL OR p_delta = 0 OR abs(p_delta) > 100000 THEN RAISE EXCEPTION 'Bad amount'; END IF;
  SELECT auth_user_id INTO v_user FROM public.profiles WHERE id = p_profile_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'No such player'; END IF;
  IF v_user IS NULL THEN RAISE EXCEPTION 'This player has no account, so no camp'; END IF;

  INSERT INTO public.siege_camps (user_id, imported) VALUES (v_user, false) ON CONFLICT (user_id) DO NOTHING;
  SELECT stones INTO v_before FROM public.siege_camps WHERE user_id = v_user FOR UPDATE;
  v_after := greatest(0, v_before + p_delta);
  UPDATE public.siege_camps SET stones = v_after, updated_at = now() WHERE user_id = v_user;
  PERFORM public.admin_write_log('adjust_stones', p_profile_id, jsonb_build_object('before', v_before, 'after', v_after, 'reason', p_reason));
  RETURN jsonb_build_object('stones', v_after);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_adjust_stones(uuid, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_adjust_stones(uuid, integer, text) TO authenticated;
