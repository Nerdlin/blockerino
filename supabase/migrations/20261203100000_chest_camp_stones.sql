-- Chests give camp stones too: a small chest 1, a big one 3, always, on top of the prize (bought or opened with a key).
-- Only _open_paid_chest changes (the live definition, 20261116120000_chest_keys_gifts.sql, plus the stones); open_chest is untouched.
-- Stones from chests are not "earned" (they do not age the camp or count against the daily earn cap).
CREATE OR REPLACE FUNCTION public.chest_stones(p_size text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$ SELECT CASE p_size WHEN 'small' THEN 1 WHEN 'big' THEN 3 ELSE 0 END $$;

CREATE OR REPLACE FUNCTION public._open_paid_chest(p_profile public.profiles, p_size text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_state public.player_chest_state%ROWTYPE := public._chest_state(p_profile.id);
  v_owned text[] := COALESCE(p_profile.owned_item_ids, '{}');
  v_chest jsonb;
  v_item text;
  v_coins integer;
  v_pity boolean := v_state.pity >= 9;
  v_stones integer := public.chest_stones(p_size);
BEGIN
  v_chest := public.open_chest(p_size, v_owned, CASE WHEN v_pity THEN 0.999 ELSE NULL END);
  v_item := v_chest ->> 'item_id';
  IF v_item IS NOT NULL THEN v_owned := array_append(v_owned, v_item); END IF;

  UPDATE public.profiles
     SET coins = coins + COALESCE((v_chest ->> 'coins')::integer, 0),
         owned_item_ids = v_owned
   WHERE id = p_profile.id
  RETURNING coins INTO v_coins;

  -- a profile without an account (no auth user) has no camp to put them in
  IF v_stones > 0 AND p_profile.auth_user_id IS NOT NULL THEN
    INSERT INTO public.siege_camps (user_id, stones, imported) VALUES (p_profile.auth_user_id, v_stones, false)
    ON CONFLICT (user_id) DO UPDATE SET stones = public.siege_camps.stones + EXCLUDED.stones, updated_at = now();
    v_chest := v_chest || jsonb_build_object('stones', v_stones);
  END IF;

  UPDATE public.player_chest_state
     SET pity = CASE WHEN v_chest ->> 'rarity' = 'legendary' THEN 0 ELSE pity + 1 END, updated_at = now()
   WHERE profile_id = p_profile.id
  RETURNING * INTO v_state;

  RETURN jsonb_build_object('status', 'ok', 'chest', v_chest || jsonb_build_object('pity', v_pity), 'coins', v_coins,
    'owned_item_ids', to_jsonb(v_owned), 'lucky', public.chest_lucky_now(), 'state', public._chest_state_json(v_state));
END;
$$;
REVOKE ALL ON FUNCTION public._open_paid_chest(public.profiles, text) FROM PUBLIC, anon, authenticated;
