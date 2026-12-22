-- Two new reminders for Siege players, delivered like the others (user_notifications -> send-push):
--   * siege_event: a new Siege week has started (Monday), with the week's rule;
--   * camp_ready: the camp has stones for a building and the player has not been back for three days (once a week at most).
-- The week's rule is picked by the count of weeks since Monday 2026-01-05; constants/SiegeEvent.ts counts the same way.

ALTER TABLE public.user_notifications DROP CONSTRAINT IF EXISTS user_notifications_kind_check;
ALTER TABLE public.user_notifications
  ADD CONSTRAINT user_notifications_kind_check CHECK (kind IN ('overtaken', 'streak_risk', 'season_ending', 'invite', 'camp_ready', 'siege_event'));

CREATE OR REPLACE FUNCTION public.siege_event_index(p_day date)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$ SELECT GREATEST(0, floor((p_day - DATE '2026-01-05')::numeric / 7)::integer) $$;

CREATE OR REPLACE FUNCTION public.siege_event_id(p_day date)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$ SELECT (ARRAY['doubleStones', 'fastNights', 'longDays'])[public.siege_event_index(p_day) % 3 + 1] $$;

-- Camps played in the last 30 days hear about the new week. Does nothing unless today is Monday (p_force skips that check).
CREATE OR REPLACE FUNCTION public.generate_siege_event_reminders(p_force boolean DEFAULT false)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'utc')::date;
  v_count integer;
BEGIN
  IF NOT p_force AND extract(isodow FROM v_today) <> 1 THEN RETURN 0; END IF;
  WITH inserted AS (
    INSERT INTO public.user_notifications (profile_id, kind, payload, dedupe_key)
    SELECT p.id, 'siege_event', jsonb_build_object('event', public.siege_event_id(v_today)),
           'siege_event:' || public.siege_event_index(v_today)
      FROM public.siege_camps c
      JOIN public.profiles p ON p.auth_user_id = c.user_id
     WHERE c.imported AND c.updated_at > now() - interval '30 days'
    ON CONFLICT DO NOTHING
    RETURNING 1
  )
  SELECT count(*) INTO v_count FROM inserted;
  RETURN v_count;
END;
$$;

-- Camps that can pay for a building and have been quiet for 3 to 30 days; one reminder a week at most.
CREATE OR REPLACE FUNCTION public.generate_camp_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'utc')::date;
  v_count integer;
BEGIN
  WITH due AS (
    SELECT p.id AS profile_id, c.stones,
           LEAST(
             CASE WHEN c.wall < 6 THEN public.camp_building_cost('wall', c.wall) END,
             CASE WHEN c.tower < 6 THEN public.camp_building_cost('tower', c.tower) END,
             CASE WHEN c.fire < 6 THEN public.camp_building_cost('fire', c.fire) END,
             CASE WHEN c.flag < 6 THEN public.camp_building_cost('flag', c.flag) END
           ) AS cheapest
      FROM public.siege_camps c
      JOIN public.profiles p ON p.auth_user_id = c.user_id
     WHERE c.imported AND c.updated_at < now() - interval '3 days' AND c.updated_at > now() - interval '30 days'
  ), inserted AS (
    INSERT INTO public.user_notifications (profile_id, kind, payload, dedupe_key)
    SELECT profile_id, 'camp_ready', jsonb_build_object('stones', stones, 'cost', cheapest), 'camp_ready:' || to_char(v_today, 'IYYY-IW')
      FROM due
     WHERE cheapest IS NOT NULL AND stones >= cheapest
    ON CONFLICT DO NOTHING
    RETURNING 1
  )
  SELECT count(*) INTO v_count FROM inserted;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_siege_event_reminders(boolean), public.generate_camp_reminders() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule('siege-event-reminders', '0 15 * * 1', 'SELECT public.generate_siege_event_reminders()');
    PERFORM cron.schedule('camp-reminders', '0 16 * * *', 'SELECT public.generate_camp_reminders()');
  END IF;
END
$$;
