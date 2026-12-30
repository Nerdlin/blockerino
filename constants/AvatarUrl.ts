import { isDiscordActivityRuntime } from "./DiscordEnvironment";

const STORAGE = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/avatars\//;

/**
 * The address to draw a player's picture from. Inside a Discord Activity a page may load pictures only from Discord itself and
 * through the Activity's own address, so a picture in our storage goes by /supabase there, as every other request does.
 */
export function avatarSource(url: string): { uri: string } {
	if (!STORAGE.test(url) || !isDiscordActivityRuntime()) return { uri: url };
	return { uri: `${window.location.origin}/supabase${url.slice(url.indexOf("/storage/"))}` };
}
