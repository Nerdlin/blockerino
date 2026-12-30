import fs from "fs";
import path from "path";
import { avatarSource } from "./AvatarUrl";

const runtime = { discord: false };
jest.mock("./DiscordEnvironment", () => ({ isDiscordActivityRuntime: () => runtime.discord }));

describe("the picture of a player", () => {
	const copy = "https://ptcglecvavdvpxadqfqd.supabase.co/storage/v1/object/public/avatars/discord/abc?v=1";
	const saved = (globalThis as { window?: unknown }).window;
	afterEach(() => { runtime.discord = false; (globalThis as { window?: unknown }).window = saved; });
	it("is taken as it is everywhere but in Discord", () => {
		expect(avatarSource(copy)).toEqual({ uri: copy });
	});
	it("goes through the Activity's own address in Discord, pictures of others do not", () => {
		runtime.discord = true;
		(globalThis as { window?: unknown }).window = { location: { origin: "https://1.discordsays.com" } };
		expect(avatarSource(copy).uri).toBe("https://1.discordsays.com/supabase/storage/v1/object/public/avatars/discord/abc?v=1");
		expect(avatarSource("https://cdn.discordapp.com/avatars/1/x.png").uri).toBe("https://cdn.discordapp.com/avatars/1/x.png");
		expect(avatarSource("https://lh3.googleusercontent.com/a/x").uri).toBe("https://lh3.googleusercontent.com/a/x");
	});
});

/** 20261231030000_hide_discord_id.sql closes these columns: a client that asks for one gets an error instead of a row. */
it("no client file asks profiles for a closed column or for all of them", () => {
	const files: string[] = [];
	const walk = (dir: string) => fs.readdirSync(dir, { withFileTypes: true }).forEach((it) => {
		const at = path.join(dir, it.name);
		if (it.isDirectory()) walk(at);
		else if (/\.tsx?$/.test(it.name) && !/\.test\.tsx?$/.test(it.name)) files.push(at);
	});
	["app", "components", "constants", "hooks"].forEach((dir) => walk(path.join(__dirname, "..", dir)));
	let seen = 0;
	for (const file of files) {
		const text = fs.readFileSync(file, "utf8");
		for (const it of text.matchAll(/from\(["']profiles["']\)([\s\S]{0,400})/g)) {
			seen++;
			const query = it[1].split(/from\(["']/)[0].split(";")[0];
			expect([file, /select\(\s*(["'`]\*|\))/.test(query)]).toEqual([file, false]);
			expect([file, /discord_id|email|last_login_at|login_providers/.test(/select\(([^)]*)\)/.exec(query)?.[1] ?? "")]).toEqual([file, false]);
		}
	}
	expect(seen).toBeGreaterThan(20);
});
