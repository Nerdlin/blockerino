-- An administrator may take down any message of a room they are in: the global chats, their guild, their own groups and
-- private chats. Rooms of others stay closed to them, as to everybody: those are reached through a complaint
-- (admin_chat_resolve). What is taken down from others is written to admin_log.
CREATE OR REPLACE FUNCTION public.chat_delete_message(p_message bigint) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_me uuid := auth.uid();
  v_msg public.chat_messages%ROWTYPE;
  v_ok boolean := false;
  v_admin boolean := false;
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
    IF NOT v_ok AND public.is_admin() AND public.chat_can_read(v_msg.room_id) THEN
      v_ok := true;
      v_admin := true;
    END IF;
  END IF;
  IF v_ok THEN
    UPDATE public.chat_messages SET deleted_at = now() WHERE id = p_message;
  END IF;
  IF v_admin THEN
    -- who and where, not what: the log is no copy of the chat
    PERFORM public.admin_write_log('chat_delete', (SELECT id FROM public.profiles WHERE auth_user_id = v_msg.sender_id ORDER BY updated_at DESC NULLS LAST LIMIT 1),
      jsonb_build_object('message', p_message, 'room', (SELECT kind FROM public.chat_rooms WHERE id = v_msg.room_id), 'image', v_msg.image_path IS NOT NULL));
  END IF;
  RETURN v_ok;
END;
$$;
REVOKE ALL ON FUNCTION public.chat_delete_message(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.chat_delete_message(bigint) TO authenticated;

-- The picture of a message that is gone: an administrator may remove its file too.
CREATE OR REPLACE FUNCTION public.chat_admin_image(p_path text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.is_admin() AND (
    EXISTS (SELECT 1 FROM public.chat_reports WHERE image_path = p_path)
    OR EXISTS (SELECT 1 FROM public.chat_messages WHERE image_path = p_path AND deleted_at IS NOT NULL)
  );
$$;
