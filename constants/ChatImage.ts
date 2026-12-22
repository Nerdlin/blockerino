import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { getAccountSession } from "./AccountSession";
import { supabase } from "./Supabase";

// Pictures in chats. They live in a private bucket as '<sender>/<room>/<file>.jpg' and open through short-lived signed
// links, which the server gives only to somebody who can read the message.

const BUCKET = "chat-images";
/** Longest side of a stored picture: enough to read a phone screenshot. */
export const CHAT_IMAGE_SIDE = 1280;
/** The bucket refuses anything larger. */
export const CHAT_IMAGE_MAX_BYTES = 1048576;
const LINK_SECONDS = 3600;

export interface ChatPicture { uri: string; width: number; height: number }

/** The size a picture is shrunk to; a small one keeps its own. */
export function fitWithin(width: number, height: number, side: number = CHAT_IMAGE_SIDE): { width: number; height: number } {
	const longest = Math.max(width, height);
	if (longest <= side || longest <= 0) return { width, height };
	const scale = side / longest;
	return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function chatImagePath(user: string, room: string, now: number = Date.now(), random: number = Math.random()): string {
	return `${user}/${room}/${now}-${random.toString(36).slice(2, 8).padEnd(6, "0")}.jpg`;
}

/** The system photo picker (no storage permission is needed). null: the player closed it. */
export async function pickChatPicture(): Promise<ChatPicture | null> {
	const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
	const asset = picked.canceled ? null : picked.assets?.[0];
	return asset ? { uri: asset.uri, width: asset.width, height: asset.height } : null;
}

async function encode(picture: ChatPicture, side: number, compress: number): Promise<ArrayBuffer> {
	// A pasted picture has no known size: the first pass reads it.
	const size = picture.width > 0 && picture.height > 0 ? picture : await ImageManipulator.manipulateAsync(picture.uri, []);
	const target = fitWithin(size.width, size.height, side);
	const actions: ImageManipulator.Action[] = target.width === size.width ? [] : [{ resize: target }];
	const shrunk = await ImageManipulator.manipulateAsync(picture.uri, actions, { compress, format: ImageManipulator.SaveFormat.JPEG });
	return (await fetch(shrunk.uri)).arrayBuffer();
}

/** Shrinks and stores the picture; the path to send with the message, or null when it did not work. Re-encoding also drops EXIF (place, device). */
export async function uploadChatPicture(room: string, picture: ChatPicture): Promise<string | null> {
	try {
		const { data: { session } } = await getAccountSession();
		if (!session?.user) return null;
		let body = await encode(picture, CHAT_IMAGE_SIDE, 0.75);
		if (body.byteLength > CHAT_IMAGE_MAX_BYTES) body = await encode(picture, 960, 0.5);
		if (body.byteLength > CHAT_IMAGE_MAX_BYTES) return null;
		const path = chatImagePath(session.user.id, room);
		const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: "image/jpeg", upsert: false });
		return error ? null : path;
	} catch {
		return null;
	}
}

/** Best effort: a file whose message is gone cannot be opened by others anyway. */
export async function removeChatPicture(path: string): Promise<void> {
	try { await supabase.storage.from(BUCKET).remove([path]); } catch { /* ignored on purpose */ }
}

/** Every chat picture of the player, before the account is deleted. */
export async function removeAllChatPictures(user: string): Promise<void> {
	try {
		const { data: rooms } = await supabase.storage.from(BUCKET).list(user, { limit: 1000 });
		for (const room of rooms ?? []) {
			const { data: files } = await supabase.storage.from(BUCKET).list(`${user}/${room.name}`, { limit: 1000 });
			const paths = (files ?? []).map((file) => `${user}/${room.name}/${file.name}`);
			if (paths.length > 0) await supabase.storage.from(BUCKET).remove(paths);
		}
	} catch { /* ignored on purpose */ }
}

const links = new Map<string, { url: string; until: number }>();

/** A link that opens the picture for an hour; reused while it is fresh. */
export async function chatPictureUrl(path: string): Promise<string | null> {
	const known = links.get(path);
	if (known && known.until > Date.now()) return known.url;
	try {
		const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, LINK_SECONDS);
		if (error || !data?.signedUrl) return null;
		links.set(path, { url: data.signedUrl, until: Date.now() + (LINK_SECONDS - 300) * 1000 });
		return data.signedUrl;
	} catch {
		return null;
	}
}
