-- Messenger: a global chat per language, guilds (create, join, roles, own chat), private chats with friends and group chats.
--
-- Everything goes through SECURITY DEFINER functions; the tables are closed to clients except chat_messages, which has a
-- SELECT policy so Supabase Realtime can tell members of a room that a message arrived (the app then loads the new rows
-- through chat_history). Guests (anonymous accounts) cannot use any of it: the functions are not granted to `anon`, so the
-- guard_anonymous_request pre-request hook refuses them.
--
-- Safety (Google Play rules for user content): nobody writes before accepting the chat rules (chat_terms), any message,
-- player or guild can be reported (chat_reports), a player can be blocked (chat_blocks), and an administrator goes through
-- the complaints in the admin panel (section 8).

-- 1. Rooms -----------------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chat_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('global', 'guild', 'dm', 'group')),
  -- 'global:ru', 'global:en', 'dm:<smaller id>:<larger id>', 'guild:<guild id>'; groups have none.
  key text UNIQUE,
  name text,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_message_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.chat_members (
  room_id uuid NOT NULL REFERENCES public.chat_rooms (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_read_id bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (room_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_chat_members_user ON public.chat_members (user_id);

CREATE TABLE IF NOT EXISTS public.chat_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id uuid NOT NULL REFERENCES public.chat_rooms (id) ON DELETE CASCADE,
  -- Deleting an account deletes what it wrote.
  sender_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) <= 500),
  -- A picture: its path in the private bucket 'chat-images', '<sender>/<room>/<file>.jpg'.
  image_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CHECK (body <> '' OR image_path IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_chat_messages_room ON public.chat_messages (room_id, id DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_chat_messages_image ON public.chat_messages (image_path) WHERE image_path IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_chat_messages_sender ON public.chat_messages (sender_id, created_at DESC);

-- Complaints. The text and the picture's path are copied, so a complaint outlives the message (its author may delete it).
CREATE TABLE IF NOT EXISTS public.chat_reports (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('message', 'user', 'guild')),
  message_id bigint REFERENCES public.chat_messages (id) ON DELETE SET NULL,
  -- The author of the message, or the reported player.
  target_id uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  guild_id uuid,
  body text,
  image_path text,
  reporter_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  reason text NOT NULL DEFAULT 'other',
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  resolution text CHECK (resolution IN ('dismissed', 'action'))
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_chat_reports_message ON public.chat_reports (message_id, reporter_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_chat_reports_user ON public.chat_reports (target_id, reporter_id) WHERE kind = 'user' AND resolved_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_chat_reports_guild ON public.chat_reports (guild_id, reporter_id) WHERE kind = 'guild' AND resolved_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_chat_reports_target ON public.chat_reports (target_id);
CREATE INDEX IF NOT EXISTS idx_chat_reports_reporter ON public.chat_reports (reporter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_reports_image ON public.chat_reports (image_path) WHERE image_path IS NOT NULL;

-- A muted player can read but not write; set by an administrator.
CREATE TABLE IF NOT EXISTS public.chat_mutes (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  until timestamptz NOT NULL,
  reason text
);

-- Who hides whom. The blocker no longer sees the other's messages; the two stop being friends and cannot become friends
-- again (so no private chat, no groups, no game invitations) until the block is lifted.
CREATE TABLE IF NOT EXISTS public.chat_blocks (
  blocker_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX IF NOT EXISTS idx_chat_blocks_blocked ON public.chat_blocks (blocked_id);

-- Which version of the chat rules a player accepted, and when.
CREATE TABLE IF NOT EXISTS public.chat_terms (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  version integer NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Guilds ----------------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.guilds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  tag text NOT NULL,
  emblem text NOT NULL DEFAULT 'shield',
  description text NOT NULL DEFAULT '',
  join_mode text NOT NULL DEFAULT 'open' CHECK (join_mode IN ('open', 'request', 'closed')),
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  room_id uuid REFERENCES public.chat_rooms (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_guilds_name ON public.guilds (lower(name));
CREATE UNIQUE INDEX IF NOT EXISTS uq_guilds_tag ON public.guilds (lower(tag));

-- One guild per player (the primary key).
CREATE TABLE IF NOT EXISTS public.guild_members (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  guild_id uuid NOT NULL REFERENCES public.guilds (id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('leader', 'elder', 'member')),
  joined_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_guild_members_guild ON public.guild_members (guild_id);

CREATE TABLE IF NOT EXISTS public.guild_requests (
  guild_id uuid NOT NULL REFERENCES public.guilds (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (guild_id, user_id)
);

ALTER TABLE public.chat_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_mutes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guilds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guild_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guild_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.chat_rooms, public.chat_members, public.chat_messages, public.chat_reports, public.chat_mutes,
  public.chat_blocks, public.chat_terms, public.guilds, public.guild_members, public.guild_requests FROM anon, authenticated;

INSERT INTO public.chat_rooms (kind, key, name) VALUES ('global', 'global:ru', 'ru'), ('global', 'global:en', 'en')
ON CONFLICT (key) DO NOTHING;

ALTER TABLE public.chat_reports DROP CONSTRAINT IF EXISTS chat_reports_guild_id_fkey;
ALTER TABLE public.chat_reports ADD CONSTRAINT chat_reports_guild_id_fkey FOREIGN KEY (guild_id) REFERENCES public.guilds (id) ON DELETE CASCADE;

-- 3. Helpers ---------------------------------------------------------------------------------------------------------
-- The version of the chat rules in force. Raise it (with CHAT_TERMS_VERSION in constants/Chat.ts) to ask everybody again.
CREATE OR REPLACE FUNCTION public.chat_terms_version() RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$ SELECT 1 $$;

CREATE OR REPLACE FUNCTION public.chat_terms_ok()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$ SELECT EXISTS (SELECT 1 FROM public.chat_terms WHERE user_id = auth.uid() AND version >= public.chat_terms_version()) $$;

CREATE OR REPLACE FUNCTION public.chat_accept_terms(p_version integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_anonymous_caller() OR p_version IS DISTINCT FROM public.chat_terms_version() THEN RETURN false; END IF;
  INSERT INTO public.chat_terms (user_id, version) VALUES (auth.uid(), p_version)
  ON CONFLICT (user_id) DO UPDATE SET version = EXCLUDED.version, accepted_at = now() WHERE chat_terms.version < EXCLUDED.version;
  RETURN true;
END;
$$;

-- Why the caller may not write anything others will see: 'terms', 'muted' or NULL.
CREATE OR REPLACE FUNCTION public.chat_write_stop()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT CASE
    WHEN NOT public.chat_terms_ok() THEN 'terms'
    WHEN EXISTS (SELECT 1 FROM public.chat_mutes WHERE user_id = auth.uid() AND until > now()) THEN 'muted'
  END;
$$;
REVOKE ALL ON FUNCTION public.chat_write_stop() FROM PUBLIC, anon, authenticated;

-- The caller has blocked this player.
CREATE OR REPLACE FUNCTION public.chat_hides(p_user uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$ SELECT EXISTS (SELECT 1 FROM public.chat_blocks WHERE blocker_id = auth.uid() AND blocked_id = p_user) $$;
REVOKE ALL ON FUNCTION public.chat_hides(uuid) FROM PUBLIC, anon, authenticated;

-- Who may read a room: anybody signed in (not a guest) in a global room, otherwise its members.
CREATE OR REPLACE FUNCTION public.chat_can_read(p_room uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT auth.uid() IS NOT NULL
    AND NOT public.is_anonymous_caller()
    AND EXISTS (
      SELECT 1 FROM public.chat_rooms r
      WHERE r.id = p_room
        AND (r.kind = 'global' OR EXISTS (SELECT 1 FROM public.chat_members m WHERE m.room_id = r.id AND m.user_id = auth.uid()))
    );
$$;
REVOKE ALL ON FUNCTION public.chat_can_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.chat_can_read(uuid) TO authenticated;

DROP POLICY IF EXISTS "Members read messages" ON public.chat_messages;
CREATE POLICY "Members read messages" ON public.chat_messages FOR SELECT TO authenticated
  USING (deleted_at IS NULL AND public.chat_can_read(room_id));
GRANT SELECT ON public.chat_messages TO authenticated;

-- Realtime tells a room's members that a row arrived; the policy above decides who is told.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
    AND NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_messages')
  THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
  END IF;
END $$;

-- Pictures. The bucket is private: a file opens only through a signed link, and only for somebody who can see its message.
-- The app re-encodes every picture to a JPEG of at most 1280 px, so 1 MB is a hard cap, not a usual size.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('chat-images', 'chat-images', false, 1048576, ARRAY['image/jpeg'])
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Pictures go to guild, group and private chats of the sender, not to the global rooms (strangers, no moderator on duty).
-- At most 60 files a day per player.
CREATE OR REPLACE FUNCTION public.chat_can_add_image(p_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT auth.uid() IS NOT NULL
    AND NOT public.is_anonymous_caller()
    AND p_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-z-]{8,60}\.jpg$'
    AND split_part(p_path, '/', 1) = auth.uid()::text
    AND public.chat_write_stop() IS NULL
    AND EXISTS (
      SELECT 1 FROM public.chat_members m JOIN public.chat_rooms r ON r.id = m.room_id
      WHERE m.user_id = auth.uid() AND r.kind <> 'global' AND r.id::text = split_part(p_path, '/', 2)
    )
    AND (SELECT count(*) FROM storage.objects o
         WHERE o.bucket_id = 'chat-images' AND o.name LIKE auth.uid()::text || '/%' AND o.created_at > now() - interval '1 day') < 60;
$$;
REVOKE ALL ON FUNCTION public.chat_can_add_image(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.chat_can_add_image(text) TO authenticated;

-- A picture somebody complained about: administrators look at it and may remove it.
CREATE OR REPLACE FUNCTION public.chat_admin_image(p_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$ SELECT public.is_admin() AND EXISTS (SELECT 1 FROM public.chat_reports WHERE image_path = p_path) $$;
REVOKE ALL ON FUNCTION public.chat_admin_image(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.chat_admin_image(text) TO authenticated;

-- One's own files, and pictures of messages one can read; a deleted message or a deleted account closes the picture.
CREATE OR REPLACE FUNCTION public.chat_can_see_image(p_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT split_part(p_path, '/', 1) = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM public.chat_messages m
      WHERE m.image_path = p_path AND m.deleted_at IS NULL AND public.chat_can_read(m.room_id)
    )
    OR public.chat_admin_image(p_path);
$$;
REVOKE ALL ON FUNCTION public.chat_can_see_image(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.chat_can_see_image(text) TO authenticated;

DROP POLICY IF EXISTS chat_images_select ON storage.objects;
DROP POLICY IF EXISTS chat_images_insert ON storage.objects;
DROP POLICY IF EXISTS chat_images_delete ON storage.objects;
CREATE POLICY chat_images_select ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'chat-images' AND public.chat_can_see_image(name));
CREATE POLICY chat_images_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'chat-images' AND public.chat_can_add_image(name));
CREATE POLICY chat_images_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'chat-images' AND (split_part(name, '/', 1) = auth.uid()::text OR public.chat_admin_image(name)));

-- Two accounts are friends when a row in either direction is accepted.
CREATE OR REPLACE FUNCTION public.chat_are_friends(p_a uuid, p_b uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.friends f
    WHERE f.status = 'accepted'
      AND ((f.user_id_1 = p_a AND f.user_id_2 = p_b) OR (f.user_id_1 = p_b AND f.user_id_2 = p_a))
  );
$$;
REVOKE ALL ON FUNCTION public.chat_are_friends(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- The caller's profile name for a member row; guests and players without a profile have none.
CREATE OR REPLACE FUNCTION public.chat_name_of(p_user uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$ SELECT player_name FROM public.profiles WHERE auth_user_id = p_user ORDER BY updated_at DESC NULLS LAST LIMIT 1 $$;
REVOKE ALL ON FUNCTION public.chat_name_of(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.chat_avatar_of(p_user uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$ SELECT avatar_url FROM public.profiles WHERE auth_user_id = p_user ORDER BY updated_at DESC NULLS LAST LIMIT 1 $$;
REVOKE ALL ON FUNCTION public.chat_avatar_of(uuid) FROM PUBLIC, anon, authenticated;

-- 4. Messages --------------------------------------------------------------------------------------------------------
-- Returns {status: ok | empty | slow | terms | muted | links | not_friends | no_images | no_room | no_account, id}.
-- p_image is the path of a picture the caller has just uploaded for this room; the text may then be empty.
CREATE OR REPLACE FUNCTION public.chat_send(p_room uuid, p_body text, p_image text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_room public.chat_rooms%ROWTYPE;
  v_body text;
  v_gap interval;
  v_other uuid;
  v_id bigint;
  v_stop text := public.chat_write_stop();
BEGIN
  IF v_me IS NULL OR public.is_anonymous_caller() OR public.chat_name_of(v_me) IS NULL THEN
    RETURN jsonb_build_object('status', 'no_account');
  END IF;
  SELECT * INTO v_room FROM public.chat_rooms WHERE id = p_room;
  IF NOT FOUND OR NOT public.chat_can_read(p_room) THEN
    RETURN jsonb_build_object('status', 'no_room');
  END IF;
  IF v_stop IS NOT NULL THEN
    RETURN jsonb_build_object('status', v_stop);
  END IF;

  -- A private chat works while the two are friends; whoever removed it from their list gets it back with this message.
  IF v_room.kind = 'dm' THEN
    SELECT u INTO v_other FROM unnest(ARRAY[split_part(v_room.key, ':', 2)::uuid, split_part(v_room.key, ':', 3)::uuid]) u WHERE u <> v_me;
    IF v_other IS NULL OR NOT public.chat_are_friends(v_me, v_other) THEN
      RETURN jsonb_build_object('status', 'not_friends');
    END IF;
  END IF;

  -- Control characters out, runs of whitespace into one space, at most 500 characters.
  v_body := left(btrim(regexp_replace(regexp_replace(coalesce(p_body, ''), '[[:cntrl:]]', ' ', 'g'), '\s+', ' ', 'g')), 500);
  IF v_body = '' AND p_image IS NULL THEN
    RETURN jsonb_build_object('status', 'empty');
  END IF;
  IF p_image IS NOT NULL AND (
    v_room.kind = 'global'
    OR p_image NOT LIKE v_me::text || '/' || p_room::text || '/%'
    OR NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'chat-images' AND name = p_image)
    OR EXISTS (SELECT 1 FROM public.chat_messages WHERE image_path = p_image)
  ) THEN
    RETURN jsonb_build_object('status', 'no_images');
  END IF;
  -- No links in public rooms (spam); friends and groups may share them.
  IF v_room.kind IN ('global', 'guild') AND v_body ~* '(https?://|www\.|[a-z0-9-]+\.(com|ru|net|org|io|me|gg|xyz|ly|tk)(/|\s|$))' THEN
    RETURN jsonb_build_object('status', 'links');
  END IF;

  v_gap := CASE WHEN v_room.kind = 'global' THEN interval '3 seconds' ELSE interval '1 second' END;
  IF EXISTS (SELECT 1 FROM public.chat_messages WHERE sender_id = v_me AND created_at > now() - v_gap) THEN
    RETURN jsonb_build_object('status', 'slow');
  END IF;
  -- Ten messages a minute is plenty for a conversation and stops a flood.
  IF (SELECT count(*) FROM public.chat_messages WHERE sender_id = v_me AND created_at > now() - interval '1 minute') >= 10 THEN
    RETURN jsonb_build_object('status', 'slow');
  END IF;

  IF v_other IS NOT NULL THEN
    INSERT INTO public.chat_members (room_id, user_id, last_read_id)
    VALUES (p_room, v_other, coalesce((SELECT max(id) FROM public.chat_messages WHERE room_id = p_room), 0))
    ON CONFLICT DO NOTHING;
  END IF;
  INSERT INTO public.chat_messages (room_id, sender_id, body, image_path) VALUES (p_room, v_me, v_body, p_image) RETURNING id INTO v_id;
  UPDATE public.chat_rooms SET last_message_at = now() WHERE id = p_room;
  UPDATE public.chat_members SET last_read_id = v_id WHERE room_id = p_room AND user_id = v_me;
  RETURN jsonb_build_object('status', 'ok', 'id', v_id);
END;
$$;

-- Messages of a room, oldest first: the newest `p_limit`, those before `p_before` (scrolling up) or those after `p_after`.
CREATE OR REPLACE FUNCTION public.chat_history(p_room uuid, p_before bigint DEFAULT NULL, p_after bigint DEFAULT NULL, p_limit integer DEFAULT 40)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_limit integer := least(greatest(coalesce(p_limit, 40), 1), 100);
BEGIN
  IF NOT public.chat_can_read(p_room) THEN
    RETURN '[]'::jsonb;
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', m.id,
      'sender', m.sender_id,
      'name', coalesce(public.chat_name_of(m.sender_id), '?'),
      'avatar', public.chat_avatar_of(m.sender_id),
      'body', m.body,
      'image', m.image_path,
      'at', m.created_at,
      'mine', m.sender_id = auth.uid()
    ) ORDER BY m.id)
    FROM (
      SELECT * FROM public.chat_messages
      WHERE room_id = p_room AND deleted_at IS NULL AND NOT public.chat_hides(sender_id)
        AND (p_after IS NULL OR id > p_after)
        AND (p_before IS NULL OR id < p_before)
      ORDER BY CASE WHEN p_after IS NULL THEN id END DESC, CASE WHEN p_after IS NOT NULL THEN id END ASC
      LIMIT v_limit
    ) m
  ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.chat_mark_read(p_room uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  UPDATE public.chat_members
  SET last_read_id = coalesce((SELECT max(id) FROM public.chat_messages WHERE room_id = p_room), 0)
  WHERE room_id = p_room AND user_id = auth.uid();
$$;

-- Own message, or any message in the guild chat of a guild one leads or is an elder of.
CREATE OR REPLACE FUNCTION public.chat_delete_message(p_message bigint)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_msg public.chat_messages%ROWTYPE;
  v_ok boolean := false;
BEGIN
  IF v_me IS NULL OR public.is_anonymous_caller() THEN RETURN false; END IF;
  SELECT * INTO v_msg FROM public.chat_messages WHERE id = p_message AND deleted_at IS NULL;
  IF NOT FOUND THEN RETURN false; END IF;
  IF v_msg.sender_id = v_me THEN
    v_ok := true;
  ELSE
    v_ok := EXISTS (
      SELECT 1 FROM public.guilds g
      JOIN public.guild_members gm ON gm.guild_id = g.id AND gm.user_id = v_me AND gm.role IN ('leader', 'elder')
      WHERE g.room_id = v_msg.room_id
    );
  END IF;
  IF v_ok THEN
    UPDATE public.chat_messages SET deleted_at = now() WHERE id = p_message;
  END IF;
  RETURN v_ok;
END;
$$;

-- Complaints: a message one can read, another player, a guild (its name or description). At most 30 a day per player.
CREATE OR REPLACE FUNCTION public.chat_can_report()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT auth.uid() IS NOT NULL AND NOT public.is_anonymous_caller()
    AND (SELECT count(*) FROM public.chat_reports WHERE reporter_id = auth.uid() AND created_at > now() - interval '1 day') < 30;
$$;
REVOKE ALL ON FUNCTION public.chat_can_report() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.chat_report_reason(p_reason text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$ SELECT CASE WHEN p_reason IN ('spam', 'abuse', 'sexual', 'other') THEN p_reason ELSE 'other' END $$;
REVOKE ALL ON FUNCTION public.chat_report_reason(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.chat_report(p_message bigint, p_reason text DEFAULT 'other')
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_msg public.chat_messages%ROWTYPE;
BEGIN
  SELECT * INTO v_msg FROM public.chat_messages WHERE id = p_message;
  IF NOT FOUND OR v_msg.sender_id = auth.uid() OR NOT public.chat_can_read(v_msg.room_id) OR NOT public.chat_can_report() THEN RETURN false; END IF;
  INSERT INTO public.chat_reports (kind, message_id, target_id, body, image_path, reporter_id, reason)
  VALUES ('message', p_message, v_msg.sender_id, v_msg.body, v_msg.image_path, auth.uid(), public.chat_report_reason(p_reason))
  ON CONFLICT DO NOTHING;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.chat_report_user(p_user uuid, p_reason text DEFAULT 'other')
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF p_user = auth.uid() OR public.chat_name_of(p_user) IS NULL OR NOT public.chat_can_report() THEN RETURN false; END IF;
  INSERT INTO public.chat_reports (kind, target_id, reporter_id, reason)
  VALUES ('user', p_user, auth.uid(), public.chat_report_reason(p_reason))
  ON CONFLICT DO NOTHING;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.chat_report_guild(p_guild uuid, p_reason text DEFAULT 'other')
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_guild public.guilds%ROWTYPE;
BEGIN
  SELECT * INTO v_guild FROM public.guilds WHERE id = p_guild;
  IF NOT FOUND OR NOT public.chat_can_report() THEN RETURN false; END IF;
  INSERT INTO public.chat_reports (kind, guild_id, body, reporter_id, reason)
  VALUES ('guild', p_guild, v_guild.name || ' [' || v_guild.tag || '] ' || v_guild.description, auth.uid(), public.chat_report_reason(p_reason))
  ON CONFLICT DO NOTHING;
  RETURN true;
END;
$$;

-- Blocking ends the friendship (and a request on its way); lifting the block does not bring it back.
CREATE OR REPLACE FUNCTION public.chat_block_user(p_user uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_me uuid := auth.uid();
BEGIN
  IF v_me IS NULL OR public.is_anonymous_caller() OR p_user IS NULL OR p_user = v_me THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user) THEN RETURN false; END IF;
  IF (SELECT count(*) FROM public.chat_blocks WHERE blocker_id = v_me) >= 500 THEN RETURN false; END IF;
  INSERT INTO public.chat_blocks (blocker_id, blocked_id) VALUES (v_me, p_user) ON CONFLICT DO NOTHING;
  DELETE FROM public.friends WHERE (user_id_1 = v_me AND user_id_2 = p_user) OR (user_id_1 = p_user AND user_id_2 = v_me);
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.chat_unblock_user(p_user uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH d AS (DELETE FROM public.chat_blocks WHERE blocker_id = auth.uid() AND blocked_id = p_user RETURNING 1)
  SELECT EXISTS (SELECT 1 FROM d);
$$;

CREATE OR REPLACE FUNCTION public.chat_blocked_list()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('user', b.blocked_id, 'name', coalesce(public.chat_name_of(b.blocked_id), '?'), 'avatar', public.chat_avatar_of(b.blocked_id)) ORDER BY b.created_at DESC), '[]'::jsonb)
  FROM public.chat_blocks b WHERE b.blocker_id = auth.uid();
$$;

-- No friend request in either direction while one of the two blocks the other.
CREATE OR REPLACE FUNCTION public.friends_block_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.chat_blocks
    WHERE (blocker_id = NEW.user_id_1 AND blocked_id = NEW.user_id_2) OR (blocker_id = NEW.user_id_2 AND blocked_id = NEW.user_id_1)
  ) THEN
    RAISE EXCEPTION 'This player cannot be added' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.friends_block_guard() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_friends_block_guard ON public.friends;
CREATE TRIGGER trg_friends_block_guard BEFORE INSERT ON public.friends FOR EACH ROW EXECUTE FUNCTION public.friends_block_guard();

-- 5. Rooms of the caller ---------------------------------------------------------------------------------------------
-- The two global rooms plus every guild, private and group chat the caller is in, newest activity first; a private chat
-- with a blocked player is left out.
CREATE OR REPLACE FUNCTION public.chat_rooms_list()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_me uuid := auth.uid();
BEGIN
  IF v_me IS NULL OR public.is_anonymous_caller() THEN RETURN '[]'::jsonb; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(row_json ORDER BY sort_at DESC)
    FROM (
      SELECT
        r.last_message_at AS sort_at,
        jsonb_build_object(
          'id', r.id,
          'kind', r.kind,
          'key', r.key,
          'name', CASE
            WHEN r.kind = 'dm' THEN coalesce((SELECT public.chat_name_of(o.user_id) FROM public.chat_members o WHERE o.room_id = r.id AND o.user_id <> v_me LIMIT 1), '?')
            WHEN r.kind = 'guild' THEN (SELECT g.name FROM public.guilds g WHERE g.room_id = r.id)
            ELSE r.name END,
          'other', CASE WHEN r.kind = 'dm' THEN (SELECT o.user_id FROM public.chat_members o WHERE o.room_id = r.id AND o.user_id <> v_me LIMIT 1) END,
          'avatar', CASE WHEN r.kind = 'dm' THEN (SELECT public.chat_avatar_of(o.user_id) FROM public.chat_members o WHERE o.room_id = r.id AND o.user_id <> v_me LIMIT 1) END,
          'members', CASE WHEN r.kind IN ('group', 'guild') THEN (SELECT count(*) FROM public.chat_members c WHERE c.room_id = r.id) END,
          'last_body', (SELECT m.body FROM public.chat_messages m WHERE m.room_id = r.id AND m.deleted_at IS NULL AND NOT public.chat_hides(m.sender_id) ORDER BY m.id DESC LIMIT 1),
          'last_image', coalesce((SELECT m.image_path IS NOT NULL FROM public.chat_messages m WHERE m.room_id = r.id AND m.deleted_at IS NULL AND NOT public.chat_hides(m.sender_id) ORDER BY m.id DESC LIMIT 1), false),
          'last_at', (SELECT m.created_at FROM public.chat_messages m WHERE m.room_id = r.id AND m.deleted_at IS NULL AND NOT public.chat_hides(m.sender_id) ORDER BY m.id DESC LIMIT 1),
          'unread', CASE WHEN mem.user_id IS NULL THEN 0 ELSE
            (SELECT count(*) FROM public.chat_messages m WHERE m.room_id = r.id AND m.deleted_at IS NULL AND m.id > mem.last_read_id AND m.sender_id <> v_me AND NOT public.chat_hides(m.sender_id)) END
        ) AS row_json
      FROM public.chat_rooms r
      LEFT JOIN public.chat_members mem ON mem.room_id = r.id AND mem.user_id = v_me
      WHERE r.kind = 'global' OR (mem.user_id IS NOT NULL AND NOT (r.kind = 'dm' AND EXISTS (
        SELECT 1 FROM public.chat_members o WHERE o.room_id = r.id AND o.user_id <> v_me AND public.chat_hides(o.user_id))))
    ) q
  ), '[]'::jsonb);
END;
$$;

-- Total of unread messages, for the dot on the main menu.
CREATE OR REPLACE FUNCTION public.chat_unread_total()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT coalesce(count(*), 0)::integer
  FROM public.chat_members mem
  JOIN public.chat_messages m ON m.room_id = mem.room_id AND m.id > mem.last_read_id AND m.deleted_at IS NULL AND m.sender_id <> mem.user_id
    AND NOT public.chat_hides(m.sender_id)
  WHERE mem.user_id = auth.uid() AND NOT public.is_anonymous_caller();
$$;

CREATE OR REPLACE FUNCTION public.chat_global_room(p_language text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$ SELECT id FROM public.chat_rooms WHERE key = CASE WHEN p_language = 'ru' THEN 'global:ru' ELSE 'global:en' END $$;

-- 6. Friends and groups ----------------------------------------------------------------------------------------------
-- Opens (or creates) the private chat with a friend. {status: ok | not_friends | no_account, room}.
CREATE OR REPLACE FUNCTION public.chat_open_dm(p_user uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_key text;
  v_room uuid;
BEGIN
  IF v_me IS NULL OR public.is_anonymous_caller() OR public.chat_name_of(v_me) IS NULL OR p_user IS NULL OR p_user = v_me THEN
    RETURN jsonb_build_object('status', 'no_account');
  END IF;
  IF public.chat_name_of(p_user) IS NULL THEN
    RETURN jsonb_build_object('status', 'no_account');
  END IF;
  IF NOT public.chat_are_friends(v_me, p_user) THEN
    RETURN jsonb_build_object('status', 'not_friends');
  END IF;
  v_key := 'dm:' || least(v_me::text, p_user::text) || ':' || greatest(v_me::text, p_user::text);
  SELECT id INTO v_room FROM public.chat_rooms WHERE key = v_key;
  IF v_room IS NULL THEN
    INSERT INTO public.chat_rooms (kind, key, created_by) VALUES ('dm', v_key, v_me)
    ON CONFLICT (key) DO UPDATE SET key = EXCLUDED.key RETURNING id INTO v_room;
  END IF;
  -- Whoever left the chat comes back to it, with the old messages.
  INSERT INTO public.chat_members (room_id, user_id, last_read_id)
  VALUES (v_room, v_me, coalesce((SELECT max(id) FROM public.chat_messages WHERE room_id = v_room), 0))
  ON CONFLICT DO NOTHING;
  INSERT INTO public.chat_members (room_id, user_id, last_read_id)
  VALUES (v_room, p_user, coalesce((SELECT max(id) FROM public.chat_messages WHERE room_id = v_room), 0))
  ON CONFLICT DO NOTHING;
  RETURN jsonb_build_object('status', 'ok', 'room', v_room);
END;
$$;

-- A group chat of the caller and 1..19 of their friends. {status: ok | terms | muted | bad_name | not_friends | too_many | limit | no_account, room}.
CREATE OR REPLACE FUNCTION public.chat_create_group(p_name text, p_members uuid[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  c_max CONSTANT integer := 20;
  c_per_player CONSTANT integer := 10;
  v_me uuid := auth.uid();
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_members uuid[];
  v_other uuid;
  v_room uuid;
BEGIN
  IF v_me IS NULL OR public.is_anonymous_caller() OR public.chat_name_of(v_me) IS NULL THEN
    RETURN jsonb_build_object('status', 'no_account');
  END IF;
  IF public.chat_write_stop() IS NOT NULL THEN RETURN jsonb_build_object('status', public.chat_write_stop()); END IF;
  IF char_length(v_name) < 1 OR char_length(v_name) > 30 OR v_name ~ '[[:cntrl:]]' THEN
    RETURN jsonb_build_object('status', 'bad_name');
  END IF;
  SELECT coalesce(array_agg(DISTINCT u), '{}') INTO v_members FROM unnest(coalesce(p_members, '{}')) u WHERE u <> v_me;
  IF coalesce(array_length(v_members, 1), 0) < 1 THEN
    RETURN jsonb_build_object('status', 'not_friends');
  END IF;
  IF array_length(v_members, 1) + 1 > c_max THEN
    RETURN jsonb_build_object('status', 'too_many');
  END IF;
  IF (SELECT count(*) FROM public.chat_rooms r WHERE r.kind = 'group' AND r.created_by = v_me) >= c_per_player THEN
    RETURN jsonb_build_object('status', 'limit');
  END IF;
  FOREACH v_other IN ARRAY v_members LOOP
    IF NOT public.chat_are_friends(v_me, v_other) OR public.chat_name_of(v_other) IS NULL THEN
      RETURN jsonb_build_object('status', 'not_friends');
    END IF;
  END LOOP;

  INSERT INTO public.chat_rooms (kind, name, created_by) VALUES ('group', v_name, v_me) RETURNING id INTO v_room;
  INSERT INTO public.chat_members (room_id, user_id, role) VALUES (v_room, v_me, 'owner');
  INSERT INTO public.chat_members (room_id, user_id) SELECT v_room, u FROM unnest(v_members) u;
  RETURN jsonb_build_object('status', 'ok', 'room', v_room);
END;
$$;

-- Any member of a group adds one of their friends. {status: ok | not_friends | full | no_room | no_account}.
CREATE OR REPLACE FUNCTION public.chat_group_add(p_room uuid, p_user uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  c_max CONSTANT integer := 20;
  v_me uuid := auth.uid();
BEGIN
  IF v_me IS NULL OR public.is_anonymous_caller() THEN RETURN jsonb_build_object('status', 'no_account'); END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.chat_rooms r JOIN public.chat_members m ON m.room_id = r.id AND m.user_id = v_me
    WHERE r.id = p_room AND r.kind = 'group'
  ) THEN
    RETURN jsonb_build_object('status', 'no_room');
  END IF;
  IF NOT public.chat_are_friends(v_me, p_user) OR public.chat_name_of(p_user) IS NULL THEN
    RETURN jsonb_build_object('status', 'not_friends');
  END IF;
  IF (SELECT count(*) FROM public.chat_members WHERE room_id = p_room) >= c_max THEN
    RETURN jsonb_build_object('status', 'full');
  END IF;
  INSERT INTO public.chat_members (room_id, user_id, last_read_id)
  VALUES (p_room, p_user, coalesce((SELECT max(id) FROM public.chat_messages WHERE room_id = p_room), 0))
  ON CONFLICT DO NOTHING;
  RETURN jsonb_build_object('status', 'ok');
END;
$$;

CREATE OR REPLACE FUNCTION public.chat_room_members(p_room uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.chat_can_read(p_room) THEN RETURN '[]'::jsonb; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object('user', m.user_id, 'name', coalesce(public.chat_name_of(m.user_id), '?'), 'avatar', public.chat_avatar_of(m.user_id), 'role', m.role) ORDER BY m.joined_at)
    FROM public.chat_members m WHERE m.room_id = p_room
  ), '[]'::jsonb);
END;
$$;

-- Leaves a private or group chat (a guild chat is left by leaving the guild). An empty group is removed.
CREATE OR REPLACE FUNCTION public.chat_leave_room(p_room uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_me uuid := auth.uid();
BEGIN
  IF v_me IS NULL OR public.is_anonymous_caller() THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.chat_rooms WHERE id = p_room AND kind IN ('dm', 'group')) THEN RETURN false; END IF;
  DELETE FROM public.chat_members WHERE room_id = p_room AND user_id = v_me;
  IF NOT FOUND THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.chat_members WHERE room_id = p_room) THEN
    DELETE FROM public.chat_rooms WHERE id = p_room;
  ELSIF NOT EXISTS (SELECT 1 FROM public.chat_members WHERE room_id = p_room AND role = 'owner') THEN
    UPDATE public.chat_members SET role = 'owner'
    WHERE (room_id, user_id) = (SELECT room_id, user_id FROM public.chat_members WHERE room_id = p_room ORDER BY joined_at LIMIT 1);
  END IF;
  RETURN true;
END;
$$;

-- 7. Guilds ----------------------------------------------------------------------------------------------------------
-- A guild is a shortcut for "the same people, one chat": 30 players, a leader, elders, a chat of its own.
CREATE OR REPLACE FUNCTION public.guild_json(p_guild uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT jsonb_build_object(
    'id', g.id, 'name', g.name, 'tag', g.tag, 'emblem', g.emblem, 'description', g.description, 'join_mode', g.join_mode,
    'members', (SELECT count(*) FROM public.guild_members gm WHERE gm.guild_id = g.id), 'max', 30,
    'room', g.room_id
  )
  FROM public.guilds g WHERE g.id = p_guild;
$$;
REVOKE ALL ON FUNCTION public.guild_json(uuid) FROM PUBLIC, anon, authenticated;

-- {status: ok | terms | muted | in_guild | bad_name | bad_tag | name_taken | tag_taken | no_coins | no_account, guild, coins}. Costs 500 coins.
CREATE OR REPLACE FUNCTION public.guild_create(p_name text, p_tag text, p_emblem text DEFAULT 'shield', p_description text DEFAULT '', p_join_mode text DEFAULT 'open')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  c_price CONSTANT integer := 500;
  v_me uuid := auth.uid();
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_tag text := upper(btrim(coalesce(p_tag, '')));
  v_desc text := left(btrim(regexp_replace(coalesce(p_description, ''), '[[:cntrl:]]', ' ', 'g')), 120);
  v_emblem text := CASE WHEN p_emblem = ANY (ARRAY['shield', 'sword', 'crown', 'dragon', 'skull', 'star', 'flame', 'wolf']) THEN p_emblem ELSE 'shield' END;
  v_mode text := CASE WHEN p_join_mode IN ('open', 'request', 'closed') THEN p_join_mode ELSE 'open' END;
  v_profile public.profiles%ROWTYPE;
  v_room uuid;
  v_guild uuid;
BEGIN
  IF v_me IS NULL OR public.is_anonymous_caller() THEN RETURN jsonb_build_object('status', 'no_account'); END IF;
  IF public.chat_write_stop() IS NOT NULL THEN RETURN jsonb_build_object('status', public.chat_write_stop()); END IF;
  SELECT * INTO v_profile FROM public.profiles WHERE auth_user_id = v_me ORDER BY updated_at DESC NULLS LAST LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'no_account'); END IF;
  IF EXISTS (SELECT 1 FROM public.guild_members WHERE user_id = v_me) THEN RETURN jsonb_build_object('status', 'in_guild'); END IF;
  IF v_name !~ '^[A-Za-zА-Яа-яЁё0-9 _-]{3,20}$' THEN RETURN jsonb_build_object('status', 'bad_name'); END IF;
  IF v_tag !~ '^[A-Z0-9]{2,4}$' THEN RETURN jsonb_build_object('status', 'bad_tag'); END IF;
  IF EXISTS (SELECT 1 FROM public.guilds WHERE lower(name) = lower(v_name)) THEN RETURN jsonb_build_object('status', 'name_taken'); END IF;
  IF EXISTS (SELECT 1 FROM public.guilds WHERE lower(tag) = lower(v_tag)) THEN RETURN jsonb_build_object('status', 'tag_taken'); END IF;
  IF v_profile.coins < c_price THEN RETURN jsonb_build_object('status', 'no_coins', 'coins', v_profile.coins); END IF;

  UPDATE public.profiles SET coins = coins - c_price WHERE id = v_profile.id RETURNING coins INTO v_profile.coins;
  INSERT INTO public.chat_rooms (kind, name, created_by) VALUES ('guild', v_name, v_me) RETURNING id INTO v_room;
  INSERT INTO public.guilds (name, tag, emblem, description, join_mode, created_by, room_id)
  VALUES (v_name, v_tag, v_emblem, v_desc, v_mode, v_me, v_room) RETURNING id INTO v_guild;
  UPDATE public.chat_rooms SET key = 'guild:' || v_guild WHERE id = v_room;
  INSERT INTO public.guild_members (user_id, guild_id, role) VALUES (v_me, v_guild, 'leader');
  INSERT INTO public.chat_members (room_id, user_id, role) VALUES (v_room, v_me, 'owner');
  RETURN jsonb_build_object('status', 'ok', 'guild', public.guild_json(v_guild), 'coins', v_profile.coins);
END;
$$;

CREATE OR REPLACE FUNCTION public.guild_search(p_query text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_q text := btrim(coalesce(p_query, ''));
BEGIN
  IF auth.uid() IS NULL OR public.is_anonymous_caller() THEN RETURN '[]'::jsonb; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(public.guild_json(id) || jsonb_build_object('pending', EXISTS (
      SELECT 1 FROM public.guild_requests gr WHERE gr.guild_id = s.id AND gr.user_id = auth.uid())) ORDER BY n DESC, created_at)
    FROM (
      SELECT g.id, g.created_at, (SELECT count(*) FROM public.guild_members gm WHERE gm.guild_id = g.id) AS n
      FROM public.guilds g
      WHERE v_q = '' OR g.name ILIKE '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%' OR g.tag ILIKE v_q
      ORDER BY n DESC, g.created_at
      LIMIT 30
    ) s
  ), '[]'::jsonb);
END;
$$;

-- A guild with its members; without an id, the caller's own. Requests are shown to leader and elders only.
CREATE OR REPLACE FUNCTION public.guild_get(p_guild uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_guild uuid := p_guild;
  v_role text;
  v_pending boolean := false;
BEGIN
  IF v_me IS NULL OR public.is_anonymous_caller() THEN RETURN NULL; END IF;
  SELECT role INTO v_role FROM public.guild_members WHERE user_id = v_me;
  IF v_guild IS NULL THEN
    SELECT guild_id INTO v_guild FROM public.guild_members WHERE user_id = v_me;
  END IF;
  IF v_guild IS NULL OR NOT EXISTS (SELECT 1 FROM public.guilds WHERE id = v_guild) THEN RETURN NULL; END IF;
  IF v_role IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.guild_members WHERE user_id = v_me AND guild_id = v_guild) THEN
    v_role := NULL;
  END IF;
  v_pending := EXISTS (SELECT 1 FROM public.guild_requests WHERE guild_id = v_guild AND user_id = v_me);
  RETURN jsonb_build_object(
    'guild', public.guild_json(v_guild),
    'my_role', v_role,
    'pending', v_pending,
    'members', coalesce((
      SELECT jsonb_agg(jsonb_build_object('user', gm.user_id, 'name', coalesce(public.chat_name_of(gm.user_id), '?'), 'avatar', public.chat_avatar_of(gm.user_id), 'role', gm.role)
        ORDER BY CASE gm.role WHEN 'leader' THEN 0 WHEN 'elder' THEN 1 ELSE 2 END, gm.joined_at)
      FROM public.guild_members gm WHERE gm.guild_id = v_guild
    ), '[]'::jsonb),
    'requests', CASE WHEN v_role IN ('leader', 'elder') THEN coalesce((
      SELECT jsonb_agg(jsonb_build_object('user', r.user_id, 'name', coalesce(public.chat_name_of(r.user_id), '?'), 'avatar', public.chat_avatar_of(r.user_id)) ORDER BY r.created_at)
      FROM public.guild_requests r WHERE r.guild_id = v_guild
    ), '[]'::jsonb) ELSE '[]'::jsonb END
  );
END;
$$;

-- Puts a player into a guild and its chat. Caller checks the rules.
CREATE OR REPLACE FUNCTION public.guild_add_member(p_guild uuid, p_user uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_room uuid;
BEGIN
  SELECT room_id INTO v_room FROM public.guilds WHERE id = p_guild;
  INSERT INTO public.guild_members (user_id, guild_id, role) VALUES (p_user, p_guild, 'member');
  DELETE FROM public.guild_requests WHERE user_id = p_user;
  IF v_room IS NOT NULL THEN
    INSERT INTO public.chat_members (room_id, user_id, last_read_id)
    VALUES (v_room, p_user, coalesce((SELECT max(id) FROM public.chat_messages WHERE room_id = v_room), 0))
    ON CONFLICT DO NOTHING;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.guild_add_member(uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.guild_remove_member(p_user uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_guild uuid;
  v_room uuid;
BEGIN
  SELECT gm.guild_id, g.room_id INTO v_guild, v_room FROM public.guild_members gm JOIN public.guilds g ON g.id = gm.guild_id WHERE gm.user_id = p_user;
  IF v_guild IS NULL THEN RETURN; END IF;
  DELETE FROM public.guild_members WHERE user_id = p_user;
  IF v_room IS NOT NULL THEN
    DELETE FROM public.chat_members WHERE room_id = v_room AND user_id = p_user;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.guild_remove_member(uuid) FROM PUBLIC, anon, authenticated;

-- {status: ok | requested | closed | full | in_guild | no_guild | no_account}.
CREATE OR REPLACE FUNCTION public.guild_join(p_guild uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  c_max CONSTANT integer := 30;
  v_me uuid := auth.uid();
  v_guild public.guilds%ROWTYPE;
BEGIN
  IF v_me IS NULL OR public.is_anonymous_caller() OR public.chat_name_of(v_me) IS NULL THEN RETURN jsonb_build_object('status', 'no_account'); END IF;
  SELECT * INTO v_guild FROM public.guilds WHERE id = p_guild FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'no_guild'); END IF;
  IF EXISTS (SELECT 1 FROM public.guild_members WHERE user_id = v_me) THEN RETURN jsonb_build_object('status', 'in_guild'); END IF;
  IF v_guild.join_mode = 'closed' THEN RETURN jsonb_build_object('status', 'closed'); END IF;
  IF (SELECT count(*) FROM public.guild_members WHERE guild_id = p_guild) >= c_max THEN RETURN jsonb_build_object('status', 'full'); END IF;
  IF v_guild.join_mode = 'request' THEN
    IF (SELECT count(*) FROM public.guild_requests WHERE user_id = v_me) >= 5 THEN RETURN jsonb_build_object('status', 'closed'); END IF;
    INSERT INTO public.guild_requests (guild_id, user_id) VALUES (p_guild, v_me) ON CONFLICT DO NOTHING;
    RETURN jsonb_build_object('status', 'requested');
  END IF;
  PERFORM public.guild_add_member(p_guild, v_me);
  RETURN jsonb_build_object('status', 'ok');
END;
$$;

CREATE OR REPLACE FUNCTION public.guild_cancel_request(p_guild uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH d AS (DELETE FROM public.guild_requests WHERE guild_id = p_guild AND user_id = auth.uid() RETURNING 1)
  SELECT EXISTS (SELECT 1 FROM d);
$$;

-- When a leader goes (leaves, or deletes the account) the guild passes to the longest-serving elder, else member; the last
-- one out closes it. A trigger, so an account deletion cannot leave a guild without a leader.
CREATE OR REPLACE FUNCTION public.guild_succession()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_heir uuid;
  v_room uuid;
BEGIN
  SELECT room_id INTO v_room FROM public.guilds WHERE id = OLD.guild_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT user_id INTO v_heir FROM public.guild_members WHERE guild_id = OLD.guild_id
  ORDER BY CASE role WHEN 'leader' THEN 0 WHEN 'elder' THEN 1 ELSE 2 END, joined_at LIMIT 1;
  IF v_heir IS NULL THEN
    DELETE FROM public.guilds WHERE id = OLD.guild_id;
    DELETE FROM public.chat_rooms WHERE id = v_room;
  ELSIF OLD.role = 'leader' THEN
    UPDATE public.guild_members SET role = 'leader' WHERE user_id = v_heir;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.guild_succession() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guild_succession ON public.guild_members;
CREATE TRIGGER guild_succession AFTER DELETE ON public.guild_members FOR EACH ROW EXECUTE FUNCTION public.guild_succession();

CREATE OR REPLACE FUNCTION public.guild_leave()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_me uuid := auth.uid();
BEGIN
  IF v_me IS NULL OR public.is_anonymous_caller() THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.guild_members WHERE user_id = v_me) THEN RETURN false; END IF;
  PERFORM public.guild_remove_member(v_me);
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.guild_resolve_request(p_user uuid, p_accept boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  c_max CONSTANT integer := 30;
  v_me uuid := auth.uid();
  v_guild uuid;
  v_role text;
BEGIN
  IF v_me IS NULL OR public.is_anonymous_caller() THEN RETURN jsonb_build_object('status', 'no_account'); END IF;
  SELECT guild_id, role INTO v_guild, v_role FROM public.guild_members WHERE user_id = v_me;
  IF v_role IS NULL OR v_role NOT IN ('leader', 'elder') THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.guild_requests WHERE guild_id = v_guild AND user_id = p_user) THEN
    RETURN jsonb_build_object('status', 'no_request');
  END IF;
  IF NOT p_accept THEN
    DELETE FROM public.guild_requests WHERE guild_id = v_guild AND user_id = p_user;
    RETURN jsonb_build_object('status', 'ok');
  END IF;
  IF EXISTS (SELECT 1 FROM public.guild_members WHERE user_id = p_user) THEN
    DELETE FROM public.guild_requests WHERE user_id = p_user;
    RETURN jsonb_build_object('status', 'in_guild');
  END IF;
  IF (SELECT count(*) FROM public.guild_members WHERE guild_id = v_guild) >= c_max THEN RETURN jsonb_build_object('status', 'full'); END IF;
  PERFORM public.guild_add_member(v_guild, p_user);
  RETURN jsonb_build_object('status', 'ok');
END;
$$;

-- Leader only: 'elder' or 'member', or 'leader' to hand the guild over (the old leader becomes an elder).
CREATE OR REPLACE FUNCTION public.guild_set_role(p_user uuid, p_role text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_guild uuid;
BEGIN
  IF v_me IS NULL OR public.is_anonymous_caller() OR p_user = v_me OR p_role NOT IN ('leader', 'elder', 'member') THEN RETURN false; END IF;
  SELECT guild_id INTO v_guild FROM public.guild_members WHERE user_id = v_me AND role = 'leader';
  IF v_guild IS NULL OR NOT EXISTS (SELECT 1 FROM public.guild_members WHERE user_id = p_user AND guild_id = v_guild) THEN RETURN false; END IF;
  UPDATE public.guild_members SET role = p_role WHERE user_id = p_user;
  IF p_role = 'leader' THEN
    UPDATE public.guild_members SET role = 'elder' WHERE user_id = v_me;
  END IF;
  RETURN true;
END;
$$;

-- Leader removes anybody, an elder removes a plain member.
CREATE OR REPLACE FUNCTION public.guild_kick(p_user uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_guild uuid;
  v_role text;
  v_target_role text;
BEGIN
  IF v_me IS NULL OR public.is_anonymous_caller() OR p_user = v_me THEN RETURN false; END IF;
  SELECT guild_id, role INTO v_guild, v_role FROM public.guild_members WHERE user_id = v_me;
  SELECT role INTO v_target_role FROM public.guild_members WHERE user_id = p_user AND guild_id = v_guild;
  IF v_role IS NULL OR v_target_role IS NULL THEN RETURN false; END IF;
  IF NOT (v_role = 'leader' OR (v_role = 'elder' AND v_target_role = 'member')) THEN RETURN false; END IF;
  PERFORM public.guild_remove_member(p_user);
  RETURN true;
END;
$$;

-- Leader only: the description, who may join and the emblem.
CREATE OR REPLACE FUNCTION public.guild_update(p_description text, p_join_mode text, p_emblem text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_guild uuid;
BEGIN
  IF auth.uid() IS NULL OR public.is_anonymous_caller() OR public.chat_write_stop() IS NOT NULL THEN RETURN false; END IF;
  SELECT guild_id INTO v_guild FROM public.guild_members WHERE user_id = auth.uid() AND role = 'leader';
  IF v_guild IS NULL THEN RETURN false; END IF;
  UPDATE public.guilds SET
    description = left(btrim(regexp_replace(coalesce(p_description, ''), '[[:cntrl:]]', ' ', 'g')), 120),
    join_mode = CASE WHEN p_join_mode IN ('open', 'request', 'closed') THEN p_join_mode ELSE join_mode END,
    emblem = CASE WHEN p_emblem = ANY (ARRAY['shield', 'sword', 'crown', 'dragon', 'skull', 'star', 'flame', 'wolf']) THEN p_emblem ELSE emblem END
  WHERE id = v_guild;
  RETURN true;
END;
$$;

-- 8. Moderation ------------------------------------------------------------------------------------------------------
-- Open complaints, one entry per message / player / guild with the number of players who complained, and who is muted now.
-- Private chats stay private: an administrator sees only the message somebody complained about. For a complaint about a
-- player there are their latest messages from the global chat.
CREATE OR REPLACE FUNCTION public.admin_chat_reports()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM public.admin_require();
  RETURN jsonb_build_object(
    'open', (SELECT count(DISTINCT (kind, coalesce(message_id::text, guild_id::text, target_id::text))) FROM public.chat_reports WHERE resolved_at IS NULL),
    'reports', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', g.id,
        'kind', g.kind,
        'reasons', g.reasons,
        'reporters', g.reporters,
        'first_at', g.first_at,
        'user', g.target_id,
        'name', public.chat_name_of(g.target_id),
        'body', g.body,
        'image', g.image_path,
        'room', (SELECT r.kind FROM public.chat_messages m JOIN public.chat_rooms r ON r.id = m.room_id WHERE m.id = g.message_id),
        'gone', g.kind = 'message' AND NOT EXISTS (SELECT 1 FROM public.chat_messages m WHERE m.id = g.message_id AND m.deleted_at IS NULL),
        'muted_until', (SELECT mu.until FROM public.chat_mutes mu WHERE mu.user_id = g.target_id AND mu.until > now()),
        'past', (SELECT count(*) FROM public.chat_reports p WHERE p.target_id = g.target_id AND p.resolution = 'action'),
        'recent', CASE WHEN g.kind = 'user' THEN (
          SELECT jsonb_agg(x.body ORDER BY x.id DESC) FROM (
            SELECT m.id, m.body FROM public.chat_messages m JOIN public.chat_rooms r ON r.id = m.room_id AND r.kind = 'global'
            WHERE m.sender_id = g.target_id AND m.deleted_at IS NULL ORDER BY m.id DESC LIMIT 5) x) END
      ) ORDER BY g.reporters DESC, g.first_at)
      FROM (
        SELECT min(id) AS id, kind, message_id, target_id, guild_id, min(body) AS body, min(image_path) AS image_path,
          array_agg(DISTINCT reason) AS reasons, count(DISTINCT reporter_id) AS reporters, min(created_at) AS first_at
        FROM public.chat_reports WHERE resolved_at IS NULL
        GROUP BY kind, message_id, target_id, guild_id
        ORDER BY count(DISTINCT reporter_id) DESC, min(created_at)
        LIMIT 50
      ) g
    ), '[]'::jsonb),
    'muted', coalesce((
      SELECT jsonb_agg(jsonb_build_object('user', user_id, 'name', coalesce(public.chat_name_of(user_id), '?'), 'until', until) ORDER BY until)
      FROM public.chat_mutes WHERE until > now()
    ), '[]'::jsonb)
  );
END;
$$;

-- Closes every open complaint about the same thing. p_delete removes the message (for a guild: resets its name, tag and
-- description), p_mute_hours > 0 forbids the author to write. Neither: the complaint is dismissed.
-- {status: ok | gone, image}: the picture's path when its file should be removed from the storage too.
CREATE OR REPLACE FUNCTION public.admin_chat_resolve(p_report bigint, p_delete boolean DEFAULT false, p_mute_hours integer DEFAULT 0)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_r public.chat_reports%ROWTYPE;
  v_hours integer := least(greatest(coalesce(p_mute_hours, 0), 0), 87600);
  v_delete boolean := coalesce(p_delete, false);
  v_tag text;
BEGIN
  PERFORM public.admin_require();
  SELECT * INTO v_r FROM public.chat_reports WHERE id = p_report AND resolved_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'gone'); END IF;
  v_delete := v_delete AND v_r.kind IN ('message', 'guild');
  IF v_r.target_id IS NULL THEN v_hours := 0; END IF;

  IF v_delete AND v_r.kind = 'message' THEN
    UPDATE public.chat_messages SET deleted_at = coalesce(deleted_at, now()) WHERE id = v_r.message_id;
  ELSIF v_delete THEN
    LOOP
      v_tag := upper(substr(md5(gen_random_uuid()::text), 1, 4));
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.guilds WHERE lower(tag) = lower(v_tag) OR lower(name) = lower('Guild ' || v_tag));
    END LOOP;
    UPDATE public.guilds SET name = 'Guild ' || v_tag, tag = v_tag, description = '' WHERE id = v_r.guild_id;
  END IF;
  IF v_hours > 0 THEN
    INSERT INTO public.chat_mutes (user_id, until, reason) VALUES (v_r.target_id, now() + make_interval(hours => v_hours), v_r.reason)
    ON CONFLICT (user_id) DO UPDATE SET until = greatest(chat_mutes.until, EXCLUDED.until), reason = EXCLUDED.reason;
  END IF;

  UPDATE public.chat_reports SET resolved_at = now(), resolved_by = auth.uid(),
    resolution = CASE WHEN v_delete OR v_hours > 0 THEN 'action' ELSE 'dismissed' END
  WHERE resolved_at IS NULL AND kind = v_r.kind AND target_id IS NOT DISTINCT FROM v_r.target_id
    AND message_id IS NOT DISTINCT FROM v_r.message_id AND guild_id IS NOT DISTINCT FROM v_r.guild_id;
  PERFORM public.admin_write_log('chat_report', (SELECT id FROM public.profiles WHERE auth_user_id = v_r.target_id ORDER BY updated_at DESC NULLS LAST LIMIT 1),
    jsonb_build_object('kind', v_r.kind, 'delete', v_delete, 'mute_hours', v_hours));
  RETURN jsonb_build_object('status', 'ok', 'image', CASE WHEN v_delete THEN v_r.image_path END);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_chat_unmute(p_user uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM public.admin_require();
  DELETE FROM public.chat_mutes WHERE user_id = p_user;
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM public.admin_write_log('chat_unmute', (SELECT id FROM public.profiles WHERE auth_user_id = p_user ORDER BY updated_at DESC NULLS LAST LIMIT 1), '{}'::jsonb);
  RETURN true;
END;
$$;

-- What the privacy policy promises: a deleted message is erased within 30 days, the global chat keeps 90 days, a closed
-- complaint 180 days.
SELECT cron.schedule('purge-chat', '50 3 * * *', $cron$
  DELETE FROM public.chat_messages WHERE deleted_at < now() - interval '29 days';
  DELETE FROM public.chat_messages m USING public.chat_rooms r WHERE r.id = m.room_id AND r.kind = 'global' AND m.created_at < now() - interval '90 days';
  DELETE FROM public.chat_reports WHERE resolved_at < now() - interval '180 days'
$cron$);

-- 9. Grants ----------------------------------------------------------------------------------------------------------
DO $$
DECLARE
  f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'chat_send(uuid, text, text)',
    'chat_history(uuid, bigint, bigint, integer)',
    'chat_mark_read(uuid)',
    'chat_delete_message(bigint)',
    'chat_report(bigint, text)',
    'chat_report_user(uuid, text)',
    'chat_report_guild(uuid, text)',
    'chat_terms_version()',
    'chat_terms_ok()',
    'chat_accept_terms(integer)',
    'chat_block_user(uuid)',
    'chat_unblock_user(uuid)',
    'chat_blocked_list()',
    'admin_chat_reports()',
    'admin_chat_resolve(bigint, boolean, integer)',
    'admin_chat_unmute(uuid)',
    'chat_rooms_list()',
    'chat_unread_total()',
    'chat_global_room(text)',
    'chat_open_dm(uuid)',
    'chat_create_group(text, uuid[])',
    'chat_group_add(uuid, uuid)',
    'chat_room_members(uuid)',
    'chat_leave_room(uuid)',
    'guild_create(text, text, text, text, text)',
    'guild_search(text)',
    'guild_get(uuid)',
    'guild_join(uuid)',
    'guild_cancel_request(uuid)',
    'guild_leave()',
    'guild_resolve_request(uuid, boolean)',
    'guild_set_role(uuid, text)',
    'guild_kick(uuid)',
    'guild_update(text, text, text)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
