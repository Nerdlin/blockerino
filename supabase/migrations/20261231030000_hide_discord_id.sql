-- The Discord id of a player was readable by anyone with the public key: in profiles.discord_id and inside the address of
-- the Discord picture (cdn.discordapp.com/avatars/<id>/...). The column is closed here; the picture is copied to our own
-- storage by the Edge Function copy-discord-avatars and the profile keeps only our address.
-- Release order: the web and OTA first (constants/AvatarUrl.ts shows our storage inside Discord), then the function, then this.

-- 1. The columns a client may read. A column added to profiles later has to be granted here on purpose.
REVOKE SELECT ON public.profiles FROM anon, authenticated;
GRANT SELECT (
  id, player_name, player_id, auth_user_id, avatar_url, coins, coins_gain_day, coins_gained_today, elo, previous_elo, elo_reset_at,
  owned_item_ids, equipped, created_at, updated_at, highscore_classic, highscore_chaos, highscore_time_attack, highscore_daily,
  highscore_move_limit, highscore_rescue, highscore_combo_trial, streak_count, streak_best, streak_last_day, streak_season, streak_freezes
) ON public.profiles TO anon, authenticated;

-- 2. Where a Discord picture came from. No foreign key: the row outlives a deleted profile until its file is removed.
CREATE TABLE public.discord_avatars (
  profile_id uuid PRIMARY KEY,
  source text NOT NULL,
  -- false once the player has chosen another picture
  wanted boolean NOT NULL DEFAULT true,
  copied_url text,
  attempts integer NOT NULL DEFAULT 0,
  -- the profile is deleted: the file goes too
  gone boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.discord_avatars ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.discord_avatars FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.discord_avatars TO service_role;

CREATE FUNCTION public.is_discord_picture(p_url text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT coalesce(p_url ~* '^https?://([a-z0-9-]+\.)*discordapp\.(com|net)(/|$)', false);
$$;

-- The address the function may fetch: rebuilt from its parts, so that a profile cannot send our server anywhere else.
CREATE FUNCTION public.discord_picture_source(p_url text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT 'https://cdn.discordapp.com/avatars/' || m[1] || '/' || m[2] || '.png?size=128'
  FROM regexp_match(p_url, '^https://(?:cdn\.discordapp\.com|media\.discordapp\.net)/avatars/([0-9]{15,22})/([A-Za-z0-9_]{8,64})\.(?:png|jpe?g|webp|gif)(?:\?|$)') AS m
  WHERE m IS NOT NULL;
$$;

CREATE FUNCTION public.remember_discord_picture(p_profile uuid, p_source text) RETURNS text
LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$
  INSERT INTO public.discord_avatars AS d (profile_id, source) VALUES (p_profile, p_source)
  ON CONFLICT (profile_id) DO UPDATE SET
    source = EXCLUDED.source,
    wanted = true,
    copied_url = CASE WHEN d.source = EXCLUDED.source THEN d.copied_url END,
    -- a picture that failed is tried again a day later
    attempts = CASE WHEN d.source = EXCLUDED.source AND d.updated_at > now() - interval '1 day' THEN d.attempts ELSE 0 END,
    updated_at = CASE WHEN d.source = EXCLUDED.source AND d.updated_at > now() - interval '1 day' THEN d.updated_at ELSE now() END
  RETURNING copied_url;
$$;

CREATE FUNCTION public.profiles_hide_discord_picture() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_source text;
  v_old text := CASE WHEN public.is_discord_picture(OLD.avatar_url) THEN NULL ELSE OLD.avatar_url END;
BEGIN
  IF NEW.avatar_url IS NOT DISTINCT FROM OLD.avatar_url THEN RETURN NEW; END IF;
  IF NOT public.is_discord_picture(NEW.avatar_url) THEN
    UPDATE public.discord_avatars SET wanted = false
      WHERE profile_id = NEW.id AND wanted AND copied_url IS DISTINCT FROM NEW.avatar_url;
    RETURN NEW;
  END IF;
  v_source := public.discord_picture_source(NEW.avatar_url);
  -- until the copy is there the player keeps the picture they had
  NEW.avatar_url := v_old;
  IF v_source IS NOT NULL THEN
    NEW.avatar_url := coalesce(public.remember_discord_picture(NEW.id, v_source), v_old);
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_profiles_hide_discord_picture BEFORE UPDATE OF avatar_url ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_hide_discord_picture();

CREATE FUNCTION public.profiles_hide_discord_picture_after_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_source text := public.discord_picture_source(NEW.avatar_url);
BEGIN
  UPDATE public.profiles SET avatar_url = NULL WHERE id = NEW.id;
  IF v_source IS NOT NULL THEN PERFORM public.remember_discord_picture(NEW.id, v_source); END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_profiles_hide_discord_picture_insert AFTER INSERT ON public.profiles
  FOR EACH ROW WHEN (public.is_discord_picture(NEW.avatar_url)) EXECUTE FUNCTION public.profiles_hide_discord_picture_after_insert();

CREATE FUNCTION public.profiles_drop_discord_picture() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  DELETE FROM public.discord_avatars WHERE profile_id = OLD.id AND copied_url IS NULL;
  UPDATE public.discord_avatars SET gone = true, wanted = false, source = '', attempts = 0 WHERE profile_id = OLD.id;
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_profiles_drop_discord_picture AFTER DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_drop_discord_picture();

-- 3. The two calls of the Edge Function.
CREATE FUNCTION public.pending_discord_avatars(p_limit integer DEFAULT 40)
RETURNS TABLE (profile_id uuid, source text, gone boolean)
LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT d.profile_id, d.source, d.gone FROM public.discord_avatars d
  WHERE d.gone OR (d.wanted AND d.copied_url IS NULL AND d.attempts < 5)
  ORDER BY d.attempts, d.updated_at LIMIT least(greatest(p_limit, 1), 100);
$$;

-- p_url: the copy; NULL when it failed; p_missing: Discord has no such picture any more, so it is not asked for again
CREATE FUNCTION public.finish_discord_avatar(p_profile uuid, p_source text, p_url text, p_missing boolean DEFAULT false) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_row public.discord_avatars%ROWTYPE;
BEGIN
  UPDATE public.discord_avatars SET
    copied_url = p_url,
    attempts = CASE WHEN p_url IS NOT NULL THEN 0 WHEN p_missing THEN 5 ELSE attempts + 1 END
  WHERE profile_id = p_profile AND source = p_source AND NOT gone
  RETURNING * INTO v_row;
  IF NOT FOUND OR NOT v_row.wanted THEN RETURN; END IF;
  IF p_url IS NOT NULL THEN
    UPDATE public.profiles SET avatar_url = p_url WHERE id = p_profile;
  ELSIF v_row.attempts >= 5 THEN
    -- no copy will come: the address with the id must not stay
    UPDATE public.profiles SET avatar_url = NULL WHERE id = p_profile AND public.is_discord_picture(avatar_url);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.remember_discord_picture(uuid, text), public.pending_discord_avatars(integer),
  public.finish_discord_avatar(uuid, text, text, boolean), public.profiles_hide_discord_picture(),
  public.profiles_hide_discord_picture_after_insert(), public.profiles_drop_discord_picture() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pending_discord_avatars(integer), public.finish_discord_avatar(uuid, text, text, boolean) TO service_role;

-- 4. The pictures there are. They stay where they are until each copy is ready, so nobody is left without a face.
INSERT INTO public.discord_avatars (profile_id, source)
SELECT id, public.discord_picture_source(avatar_url) FROM public.profiles WHERE public.discord_picture_source(avatar_url) IS NOT NULL;
UPDATE public.profiles SET avatar_url = NULL
WHERE public.is_discord_picture(avatar_url) AND public.discord_picture_source(avatar_url) IS NULL;

-- 5. Every minute, and only when there is something to copy or to remove.
SELECT cron.schedule('copy-discord-avatars', '* * * * *', $cron$
  select net.http_post(
    url := 'https://ptcglecvavdvpxadqfqd.supabase.co/functions/v1/copy-discord-avatars',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'send_push_secret')),
    body := '{}'::jsonb
  ) where exists (select 1 from public.pending_discord_avatars(1));
$cron$);
