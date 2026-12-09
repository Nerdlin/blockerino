-- Invite a friend: every signed-in player has a short code (and a link /?ref=CODE built from it).
-- A new player enters it once; the server gives both of them a key (a free small chest).
--   * my_referral(): the caller's code (made on first call), how many friends joined, how many are rewarded, the cap.
--   * redeem_referral(code): the caller is the invitee. Rules: a real account (not a guest), not their own code,
--     once per account, only within 7 days of the account being created. The inviter is rewarded for at most 10 friends.
-- Client: constants/Referral.ts, components/ReferralCard.tsx. Nothing here is readable from the client directly.

CREATE TABLE IF NOT EXISTS public.referral_codes (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.referral_codes FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.referrals (
  invitee uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  inviter uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  inviter_rewarded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT referrals_not_self CHECK (invitee <> inviter)
);
CREATE INDEX IF NOT EXISTS idx_referrals_inviter ON public.referrals (inviter);
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.referrals FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.my_referral()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  c_cap CONSTANT integer := 10;
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  v_try integer := 0;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_real_account_id(auth.uid()::text) THEN
    RETURN jsonb_build_object('status', 'no_account');
  END IF;
  SELECT code INTO v_code FROM public.referral_codes WHERE user_id = auth.uid();
  WHILE v_code IS NULL AND v_try < 8 LOOP
    v_try := v_try + 1;
    v_code := '';
    FOR i IN 1..6 LOOP
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::integer, 1);
    END LOOP;
    BEGIN
      INSERT INTO public.referral_codes (user_id, code) VALUES (auth.uid(), v_code);
    EXCEPTION WHEN unique_violation THEN
      SELECT code INTO v_code FROM public.referral_codes WHERE user_id = auth.uid();
    END;
  END LOOP;
  IF v_code IS NULL THEN RETURN jsonb_build_object('status', 'failed'); END IF;
  RETURN jsonb_build_object(
    'status', 'ok',
    'code', v_code,
    'joined', (SELECT count(*) FROM public.referrals WHERE inviter = auth.uid()),
    'rewarded', (SELECT count(*) FROM public.referrals WHERE inviter = auth.uid() AND inviter_rewarded),
    'cap', c_cap,
    'redeemed', EXISTS (SELECT 1 FROM public.referrals WHERE invitee = auth.uid()));
END;
$$;
REVOKE ALL ON FUNCTION public.my_referral() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_referral() TO authenticated;

CREATE OR REPLACE FUNCTION public.redeem_referral(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  c_cap CONSTANT integer := 10;
  v_inviter uuid;
  v_profile public.profiles%ROWTYPE;
  v_inviter_profile uuid;
  v_rewarded integer;
  v_pay_inviter boolean;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_real_account_id(auth.uid()::text) THEN
    RETURN jsonb_build_object('status', 'no_account');
  END IF;
  IF p_code IS NULL OR upper(trim(p_code)) !~ '^[A-Z0-9]{6}$' THEN
    RETURN jsonb_build_object('status', 'bad_code');
  END IF;
  IF EXISTS (SELECT 1 FROM public.referrals WHERE invitee = auth.uid()) THEN
    RETURN jsonb_build_object('status', 'already');
  END IF;
  SELECT user_id INTO v_inviter FROM public.referral_codes WHERE code = upper(trim(p_code));
  IF v_inviter IS NULL THEN RETURN jsonb_build_object('status', 'bad_code'); END IF;
  IF v_inviter = auth.uid() THEN RETURN jsonb_build_object('status', 'own_code'); END IF;
  IF NOT public.is_real_account_id(v_inviter::text) THEN RETURN jsonb_build_object('status', 'bad_code'); END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE auth_user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'no_account'); END IF;
  IF v_profile.created_at < now() - interval '7 days' THEN
    RETURN jsonb_build_object('status', 'too_old');
  END IF;
  SELECT id INTO v_inviter_profile FROM public.profiles WHERE auth_user_id = v_inviter;

  -- serialise the inviter's invitations so that the cap cannot be passed by parallel calls
  PERFORM pg_advisory_xact_lock(hashtext('referral:' || v_inviter::text));
  SELECT count(*) INTO v_rewarded FROM public.referrals WHERE inviter = v_inviter AND inviter_rewarded;
  v_pay_inviter := v_rewarded < c_cap AND v_inviter_profile IS NOT NULL;

  INSERT INTO public.referrals (invitee, inviter, inviter_rewarded) VALUES (auth.uid(), v_inviter, v_pay_inviter);
  PERFORM public._grant_keys(v_profile.id, 1);
  IF v_pay_inviter THEN PERFORM public._grant_keys(v_inviter_profile, 1); END IF;

  RETURN jsonb_build_object('status', 'ok', 'keys', 1);
END;
$$;
REVOKE ALL ON FUNCTION public.redeem_referral(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_referral(text) TO authenticated;
