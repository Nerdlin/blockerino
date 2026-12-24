# DRAFT, not applied: push notifications for private and guild messages

Status 2026-12-24: the app already has the switch (Settings, "New messages"), shows nothing twice while it is open and opens
the right chat on a tap. Nothing is sent until the three parts below are applied. Until then `set_push_chat` does not exist
and the app ignores the error.

**Do not put the SQL into `supabase/migrations/` until the owner says so: a migration file on `main` lands on production by
itself.**

## 1. SQL (becomes a migration)

```sql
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
END;
$$;
REVOKE ALL ON FUNCTION public.chat_queue_push() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS chat_queue_push ON public.chat_messages;
CREATE TRIGGER chat_queue_push AFTER INSERT ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.chat_queue_push();
```

The unique index on `(profile_id, dedupe_key)` is partial (`WHERE dedupe_key IS NOT NULL`); a bare `ON CONFLICT DO NOTHING`
works with it (naming the columns would not).

## 2. supabase/functions/send-push/messages.ts

Add `"chat"` to `NotificationKind`, and before the `overtaken` branch:

```ts
	if (kind === "chat") {
		const from = str(payload.from, lang === "ru" ? "Игрок" : "A player");
		const guild = typeof payload.title === "string" && payload.title ? str(payload.title, "") : "";
		const text = typeof payload.body === "string" && payload.body ? payload.body : payload.image === true ? "📷" : "";
		return { title: guild ? `${from} · ${guild}` : from, body: text || (lang === "ru" ? "Новое сообщение" : "New message") };
	}
```

## 3. supabase/functions/send-push/index.ts

```diff
-	.select("token, profile_id, language")
+	.select("token, profile_id, language, chat")
```
`TokenRow` gets `chat: boolean`. Inside the token loop, first line:
```ts
			if (notification.kind === "chat" && !token.chat) continue;
```
Stale chat pushes are worthless sooner than the rest:
```diff
-		const maxAge = notification.kind === "invite" ? INVITE_MAX_AGE_MS : MAX_AGE_MS;
+		const maxAge = notification.kind === "invite" ? INVITE_MAX_AGE_MS : notification.kind === "chat" ? 30 * 60 * 1000 : MAX_AGE_MS;
```
and the app needs to know which room to open:
```diff
-				data: { notificationId: notification.id, kind: notification.kind },
+				data: { notificationId: notification.id, kind: notification.kind, room: notification.payload?.room, guild: notification.payload?.guild },
```

## How to apply (only on the owner's word)

1. Dry run the SQL against production inside `BEGIN; ... ROLLBACK;` (`supabase db query --linked -f draft.sql`).
2. Save it as `supabase/migrations/<timestamp>_chat_push.sql` with a timestamp newer than the last applied one.
3. Deploy `send-push` with the two changes, then let the migration reach `main`.
4. Check on two phones: message, one push, tap opens the chat; switch off, no push; blocked sender, no push.

Note: the push text carries the first 80 characters of the message to Expo and Google. If that is not wanted, send only
the name.
