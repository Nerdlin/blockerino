import { readFileSync } from "node:fs";
import { join } from "node:path";

const BASE = "https://game.test/";
const JS = BASE + "_expo/static/js/web/";

/** Runs public/service-worker.js against a small network of its own and returns what ends up in the cache. */
async function cacheAfter(message: object, network: Record<string, string>): Promise<string[]> {
	const stored = new Map<string, string>();
	const cache = {
		match: async (url: string) => (stored.has(url) ? { text: async () => stored.get(url)! } : undefined),
		add: async (url: string) => {
			if (!(url in network)) throw new Error("404");
			stored.set(url, network[url]);
		},
	};
	const handlers: Record<string, (event: any) => void> = {};
	const self = { addEventListener: (name: string, handler: (event: any) => void) => { handlers[name] = handler; } };
	const source = readFileSync(join(__dirname, "..", "public", "service-worker.js"), "utf8");
	new Function("self", "caches", source)(self, { open: async () => cache });
	let done: Promise<unknown> = Promise.resolve();
	handlers.message({ data: message, waitUntil: (work: Promise<unknown>) => { done = work; } });
	await done;
	return [...stored.keys()].sort();
}

describe("service worker: the first visit", () => {
	const network = {
		[JS + "entry-1.js"]: 'load("/_expo/static/js/web/Chess-2.js"); load("/_expo/static/js/web/gone-9.js")',
		[JS + "Chess-2.js"]: 'load("/_expo/static/js/web/stockfish-3.js"); load("/_expo/static/js/web/entry-1.js")',
		[JS + "stockfish-3.js"]: "engine",
		[BASE + "font.ttf"]: "/_expo/static/js/web/not-a-script.js",
	};
	const urls = [JS + "entry-1.js", BASE + "font.ttf"];

	it("keeps the screens the player has not opened yet, and the files those screens name", async () => {
		expect(await cacheAfter({ type: "cache-urls", urls }, network)).toEqual([JS + "Chess-2.js", JS + "entry-1.js", JS + "stockfish-3.js", BASE + "font.ttf"].sort());
	});

	it("keeps only what was loaded when the player saves data", async () => {
		expect(await cacheAfter({ type: "cache-urls", urls, everything: false }, network)).toEqual([JS + "entry-1.js", BASE + "font.ttf"].sort());
	});

	it("leaves out the screens this build never opens", async () => {
		expect(await cacheAfter({ type: "cache-urls", urls, skip: ["stockfish-"] }, network)).toEqual([JS + "Chess-2.js", JS + "entry-1.js", BASE + "font.ttf"].sort());
	});

	it("ignores messages of another kind", async () => {
		expect(await cacheAfter({ type: "other", urls }, network)).toEqual([]);
	});
});
