-- report_chess_match told a player "pending" (waiting for the other side) when the game was in fact not rated
-- because the same two players already had 10 rated games that day. It now returns the real status "capped";
-- the client shows "unrated: 10 rated games with this player today" (constants/chess/ChessRatingsApi.ts).
-- Older clients read an unknown status as "unrated", which is also true. Only the two status lines changed.

CREATE OR REPLACE FUNCTION public.report_chess_match(p_room_code text, p_time_class text, p_my_color text, p_opponent_name text, p_result text, p_plies integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_me public.profiles%ROWTYPE;
  v_opponent public.profiles%ROWTYPE;
  v_other public.chess_match_reports%ROWTYPE;
  v_match public.chess_matches%ROWTYPE;
  v_white uuid;
  v_black uuid;
  v_my_lost boolean;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('status', 'unauthenticated'); END IF;
  IF p_time_class NOT IN ('bullet', 'blitz', 'rapid') OR p_my_color NOT IN ('w', 'b') OR p_result NOT IN ('1-0', '0-1', '1/2-1/2') THEN
    RETURN jsonb_build_object('status', 'bad_request');
  END IF;
  IF p_room_code IS NULL OR length(p_room_code) NOT BETWEEN 4 AND 40 THEN RETURN jsonb_build_object('status', 'bad_request'); END IF;
  -- an unfinished or aborted game is not rated: at least two moves each
  IF p_plies IS NULL OR p_plies < 4 THEN RETURN jsonb_build_object('status', 'too_short'); END IF;

  SELECT * INTO v_me FROM public.profiles WHERE auth_user_id = auth.uid();
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'no_profile'); END IF;
  SELECT * INTO v_opponent FROM public.profiles
    WHERE public.more_game_player_key(player_name) = public.more_game_player_key(p_opponent_name) AND auth_user_id IS NOT NULL AND id <> v_me.id
    LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'opponent_unknown'); END IF;

  v_white := CASE WHEN p_my_color = 'w' THEN v_me.id ELSE v_opponent.id END;
  v_black := CASE WHEN p_my_color = 'w' THEN v_opponent.id ELSE v_me.id END;

  SELECT * INTO v_match FROM public.chess_matches WHERE room_code = p_room_code;
  IF FOUND THEN
    IF v_match.white_id <> v_me.id AND v_match.black_id <> v_me.id THEN RETURN jsonb_build_object('status', 'not_your_match'); END IF;
    RETURN jsonb_build_object('status', v_match.status, 'white_id', v_match.white_id,
                              'before', CASE WHEN v_match.white_id = v_me.id THEN v_match.white_before ELSE v_match.black_before END,
                              'after', CASE WHEN v_match.white_id = v_me.id THEN v_match.white_after ELSE v_match.black_after END);
  END IF;

  INSERT INTO public.chess_match_reports (room_code, reporter_id, opponent_id, time_class, reporter_color, result, plies)
  VALUES (p_room_code, v_me.id, v_opponent.id, p_time_class, p_my_color, p_result, p_plies)
  ON CONFLICT (room_code, reporter_id) DO NOTHING;

  SELECT * INTO v_other FROM public.chess_match_reports WHERE room_code = p_room_code AND reporter_id = v_opponent.id;

  IF FOUND THEN
    -- both reported: same colours reversed and same result, or a dispute
    IF v_other.result = p_result AND v_other.reporter_color <> p_my_color AND v_other.time_class = p_time_class THEN
      PERFORM public.chess_apply_match(p_room_code, p_time_class, v_white, v_black, p_result);
    ELSE
      INSERT INTO public.chess_matches (room_code, time_class, white_id, black_id, result, status)
      VALUES (p_room_code, p_time_class, v_white, v_black, p_result, 'disputed')
      ON CONFLICT (room_code) DO NOTHING;
    END IF;
  ELSE
    -- a loss on one's own word is applied at once, but only for a game the server saw both players sit down to
    v_my_lost := (p_my_color = 'w' AND p_result = '0-1') OR (p_my_color = 'b' AND p_result = '1-0');
    IF v_my_lost AND public.chess_both_seated(p_room_code, v_me.id, v_opponent.id) THEN
      PERFORM public.chess_apply_match(p_room_code, p_time_class, v_white, v_black, p_result);
    END IF;
  END IF;

  SELECT * INTO v_match FROM public.chess_matches WHERE room_code = p_room_code;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'pending'); END IF;
  RETURN jsonb_build_object('status', v_match.status,
    'before', CASE WHEN v_match.white_id = v_me.id THEN v_match.white_before ELSE v_match.black_before END,
    'after', CASE WHEN v_match.white_id = v_me.id THEN v_match.white_after ELSE v_match.black_after END);
END;
$function$;
