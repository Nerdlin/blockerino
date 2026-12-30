// Copies the Discord, Google and Telegram pictures of players to our own storage. The address of a Discord picture holds the
// Discord id, and a profile is read by everyone; the other two cannot be shown inside a Discord Activity. Called by pg_cron
// (migrations 20261231030000 and 20261231050000) with the header x-cron-secret while there is something to copy; nobody else
// can start it.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const BATCH = 40;
const AT_ONCE = 8;
const MAX_BYTES = 300 * 1024;
const TYPES = ["image/png", "image/jpeg", "image/webp"];
// the database builds these addresses itself; checked again before our server goes out
const SOURCES = [
	/^https:\/\/cdn\.discordapp\.com\/avatars\/\d{15,22}\/\w{8,64}\.png\?size=128$/,
	/^https:\/\/lh3\.googleusercontent\.com\/a\/[\w-]{20,200}=s128-c$/,
	/^https:\/\/t\.me\/i\/userpic\/320\/[\w-]{16,100}\.(svg|jpg)$/,
];
// Telegram answers with a redirect to its own file server; no other redirect is followed
const TELEGRAM_FILE = /^https:\/\/cdn\d*\.telesco\.pe\/file\/[\w-]+\.(jpg|png|webp)$/;

interface Row {
	profile_id: string;
	source: string;
	gone: boolean;
}

/** The picture, "missing" when Discord has none any more, null when it is worth another try. */
async function fetchPicture(source: string): Promise<{ body: ArrayBuffer; type: string } | "missing" | null> {
	if (!SOURCES.some((it) => it.test(source))) return "missing";
	const ask = (url: string) => fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8000) });
	let answer = await ask(source);
	if (answer.status >= 300 && answer.status < 400) {
		const next = answer.headers.get("location") ?? "";
		if (!source.startsWith("https://t.me/") || !TELEGRAM_FILE.test(next)) return "missing";
		answer = await ask(next);
	}
	if (answer.status === 404 || answer.status === 403 || answer.status === 410) return "missing";
	if (!answer.ok) return null;
	const type = (answer.headers.get("content-type") ?? "").split(";")[0].trim();
	const body = await answer.arrayBuffer();
	return TYPES.includes(type) && body.byteLength > 0 && body.byteLength <= MAX_BYTES ? { body, type } : "missing";
}

Deno.serve(async (req) => {
	const secret = Deno.env.get("CRON_SECRET");
	if (!secret || req.headers.get("x-cron-secret") !== secret) return new Response("forbidden", { status: 403 });

	const url = Deno.env.get("SUPABASE_URL")!;
	const supabase = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
	const files = supabase.storage.from("avatars");

	const { data, error } = await supabase.rpc("pending_discord_avatars", { p_limit: BATCH });
	if (error) return json({ error: error.message }, 500);
	const rows = (data ?? []) as Row[];
	const done = { copied: 0, removed: 0, missing: 0, failed: 0 };

	const one = async (row: Row) => {
		// a folder no player owns: storage rules let players write only to the folder with their own id
		const path = `discord/${row.profile_id}`;
		if (row.gone) {
			const { error: removeError } = await files.remove([path]);
			if (removeError) { done.failed++; return; }
			await supabase.from("discord_avatars").delete().eq("profile_id", row.profile_id).eq("gone", true);
			done.removed++;
			return;
		}
		let copy: string | null = null;
		let missing = false;
		try {
			const picture = await fetchPicture(row.source);
			if (picture === "missing") missing = true;
			else if (picture) {
				const { error: uploadError } = await files.upload(path, picture.body, { contentType: picture.type, cacheControl: "31536000", upsert: true });
				if (!uploadError) copy = `${url}/storage/v1/object/public/avatars/${path}?v=${Date.now()}`;
			}
		} catch {
			// a timeout or a broken line: another try next minute
		}
		const { error: finishError } = await supabase.rpc("finish_discord_avatar", { p_profile: row.profile_id, p_source: row.source, p_url: copy, p_missing: missing });
		if (finishError || (!copy && !missing)) done.failed++;
		else if (missing) done.missing++;
		else done.copied++;
	};
	for (let i = 0; i < rows.length; i += AT_ONCE) await Promise.all(rows.slice(i, i + AT_ONCE).map(one));
	// never the ids or the addresses: this goes to the logs
	return json(done);
});

function json(body: unknown, status = 200) {
	return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
