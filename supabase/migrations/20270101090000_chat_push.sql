-- Push notifications for private and guild messages: the switch "New messages" of the settings starts to work.
-- per device, like the token itself
ALTER TABLE public.push_tokens ADD COLUMN IF NOT EXISTS chat boolean NOT NULL DEFAULT true;

CREATE OR REPLACE FUNCTION public.set_push_chat(p_token text, p_enabled boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_anonymous_caller() THEN RETURN FALSE; END IF;
  UPDATE public.push_tokens SET chat = coalesce(p_enabled, true), updated_at = now()
   WHERE token = p_token AND profile_id = (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid());
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.set_push_chat(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_push_chat(text, boolean) TO authenticated;

ALTER TABLE public.user_notifications DROP CONSTRAINT IF EXISTS user_notifications_kind_check;
ALTER TABLE public.user_notifications ADD CONSTRAINT user_notifications_kind_check
  CHECK (kind IN ('overtaken', 'streak_risk', 'season_ending', 'invite', 'camp_ready', 'siege_event', 'chat'));

-- One row per recipient, room and five minutes: a lively chat is one buzz, not fifty.
CREATE OR REPLACE FUNCTION public.chat_queue_push()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_room public.chat_rooms%ROWTYPE;
BEGIN
  SELECT * INTO v_room FROM public.chat_rooms WHERE id = NEW.room_id;
  -- private and guild chats only, as asked; add 'group' here to include group chats
  IF v_room.kind NOT IN ('dm', 'guild') THEN RETURN NEW; END IF;
  INSERT INTO public.user_notifications (profile_id, kind, payload, dedupe_key, read_at)
  SELECT p.id, 'chat',
         jsonb_build_object(
           'room', NEW.room_id, 'guild', v_room.kind = 'guild',
           'from', public.chat_name_of(NEW.sender_id),
           'title', (SELECT g.name FROM public.guilds g WHERE g.room_id = NEW.room_id),
           'body', left(NEW.body, 80), 'image', NEW.image_path IS NOT NULL),
         'chat:' || NEW.room_id || ':' || floor(extract(epoch FROM now()) / 300)::text,
         now()  -- read at once: it is not an entry of the in-app "News" window
    FROM public.chat_members m
    JOIN public.profiles p ON p.auth_user_id = m.user_id
   WHERE m.room_id = NEW.room_id AND m.user_id <> NEW.sender_id
     AND NOT EXISTS (SELECT 1 FROM public.chat_blocks b WHERE b.blocker_id = m.user_id AND b.blocked_id = NEW.sender_id)
     AND EXISTS (SELECT 1 FROM public.push_tokens t WHERE t.profile_id = p.id AND t.chat)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- a notification is never worth a lost message
  RAISE WARNING 'chat_queue_push: %', SQLERRM;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.chat_queue_push() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS chat_queue_push ON public.chat_messages;
CREATE TRIGGER chat_queue_push AFTER INSERT ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.chat_queue_push();

-- The row carries the first words of a message: it goes as soon as the push cannot be sent any more, not after 30 days.
SELECT cron.schedule('purge-chat-push', '*/30 * * * *', $$DELETE FROM public.user_notifications WHERE kind = 'chat' AND created_at < now() - interval '1 hour'$$);
