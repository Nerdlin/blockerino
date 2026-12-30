-- Pictures of Google and Telegram accounts are copied to our storage as well: inside a Discord Activity a page may not load them
-- from their own hosts, so a letter was shown there. The table and the function are those of 20261231030000_hide_discord_id.sql.
-- Unlike a Discord address these hold no id of the player: they stay in the profile until the copy is ready, or for good
-- when there is none.

-- The address our server may fetch, rebuilt from its parts; NULL for any other.
CREATE FUNCTION public.outside_picture_source(p_url text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT coalesce(
    public.discord_picture_source(p_url),
    (SELECT 'https://lh3.googleusercontent.com/' || m[1] || '=s128-c'
      FROM regexp_match(p_url, '^https://lh[3-6]\.googleusercontent\.com/(a/[A-Za-z0-9_-]{20,200})(?:=[a-z0-9-]{1,20})?$') AS m WHERE m IS NOT NULL),
    (SELECT 'https://t.me/i/userpic/320/' || m[1]
      FROM regexp_match(p_url, '^https://t\.me/i/userpic/[0-9]{2,3}/([A-Za-z0-9_-]{16,100}\.(?:svg|jpg))$') AS m WHERE m IS NOT NULL)
  );
$$;

CREATE OR REPLACE FUNCTION public.profiles_hide_discord_picture() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_source text;
  v_meanwhile text;
BEGIN
  IF NEW.avatar_url IS NOT DISTINCT FROM OLD.avatar_url THEN RETURN NEW; END IF;
  v_source := public.outside_picture_source(NEW.avatar_url);
  IF public.is_discord_picture(NEW.avatar_url) THEN
    -- until the copy is there the player keeps the picture they had
    v_meanwhile := CASE WHEN public.is_discord_picture(OLD.avatar_url) THEN NULL ELSE OLD.avatar_url END;
  ELSE
    v_meanwhile := NEW.avatar_url;
  END IF;
  IF v_source IS NOT NULL THEN
    NEW.avatar_url := coalesce(public.remember_discord_picture(NEW.id, v_source), v_meanwhile);
  ELSE
    IF NOT public.is_discord_picture(NEW.avatar_url) THEN
      UPDATE public.discord_avatars SET wanted = false
        WHERE profile_id = NEW.id AND wanted AND copied_url IS DISTINCT FROM NEW.avatar_url;
    END IF;
    NEW.avatar_url := v_meanwhile;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.profiles_hide_discord_picture_after_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_source text := public.outside_picture_source(NEW.avatar_url);
BEGIN
  IF public.is_discord_picture(NEW.avatar_url) THEN UPDATE public.profiles SET avatar_url = NULL WHERE id = NEW.id; END IF;
  IF v_source IS NOT NULL THEN PERFORM public.remember_discord_picture(NEW.id, v_source); END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER trg_profiles_hide_discord_picture_insert ON public.profiles;
CREATE TRIGGER trg_profiles_hide_discord_picture_insert AFTER INSERT ON public.profiles
  FOR EACH ROW WHEN (NEW.avatar_url IS NOT NULL) EXECUTE FUNCTION public.profiles_hide_discord_picture_after_insert();

INSERT INTO public.discord_avatars (profile_id, source)
SELECT id, public.outside_picture_source(avatar_url) FROM public.profiles
WHERE NOT public.is_discord_picture(avatar_url) AND public.outside_picture_source(avatar_url) IS NOT NULL
ON CONFLICT (profile_id) DO UPDATE SET source = EXCLUDED.source, wanted = true, copied_url = NULL, attempts = 0, updated_at = now();
