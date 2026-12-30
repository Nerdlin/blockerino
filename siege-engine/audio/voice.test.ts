import type { SiegeFx } from "../fx";
import { createDirector } from "./director";
import { Context, Source, type Node } from "./fakeContext";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
const made: { release: () => void }[] = [];
function setup() {
	const handlers: Record<string, () => void> = {}, doc = { visibilityState: "visible", addEventListener: (type: string, f: () => void) => { handlers[type] = f; } };
	const audio = createDirector({ Context: Context as unknown as new () => AudioContext, doc, win: {}, activated: () => true, random: () => .5 }), owner = {};
	audio.start(owner);
	made.push({ release: () => audio.release(owner) });
	const ctx = Context.made[Context.made.length - 1];
	const tapes = () => ctx.nodes.filter((n: Node): n is Source => n instanceof Source && !!n.buffer && typeof (n.buffer as { getChannelData?: unknown }).getChannelData !== "function");
	return { audio, ctx, doc, handlers, tapes };
}
beforeEach(() => { jest.useFakeTimers(); Context.made = []; });
afterEach(() => { made.splice(0).forEach(m => m.release()); jest.runOnlyPendingTimers(); jest.useRealTimers(); });

describe("voices without words", () => {
	const cry = (who: Extract<SiegeFx, { t: "shout" }>["who"], x = 0): SiegeFx => ({ t: "shout", x, who });
	it("each kind rests after it has called out, and does not silence the others", () => {
		const { audio, ctx } = setup(), count = () => audio.stats.heard.shout ?? 0;
		for (let i = 0; i < 20; i++) { audio.hear(cry("archers")); ctx.currentTime += .2; }
		expect(count()).toBe(1);
		audio.hear(cry("alarm"));
		expect(count()).toBe(2);
		ctx.currentTime += 8;
		audio.hear(cry("archers"));
		expect(count()).toBe(3);
	});
	it("builders are heard when something stands, but not at every stone", () => {
		const { audio, ctx } = setup();
		for (let i = 0; i < 6; i++) { audio.hear({ t: "built", x: 0 }); ctx.currentTime += .6; }
		expect(audio.stats.heard.shout).toBe(1);
		expect(audio.stats.heard.built).toBeGreaterThan(3);
	});
	it("an alarm carries over the island, an archer far away does not", () => {
		const { audio } = setup();
		audio.hear(cry("archers", 200));
		expect(audio.stats.heard.shout).toBeUndefined();
		audio.hear(cry("alarm", 200));
		expect(audio.stats.heard.shout).toBe(1);
	});
	it("wordless villager greet, chatter, and craft sounds play and respect cooldowns", () => {
		const { audio, ctx } = setup();
		audio.hear(cry("greet"));
		audio.hear(cry("greet"));
		expect(audio.stats.heard.shout).toBe(1);
		audio.hear(cry("chatter"));
		expect(audio.stats.heard.shout).toBe(2);
		ctx.currentTime += 4;
		audio.hear(cry("greet"));
		expect(audio.stats.heard.shout).toBe(3);
		audio.hear({ t: "craft", x: 0, kind: "anvil" });
		ctx.currentTime += 1.2;
		audio.hear({ t: "craft", x: 0, kind: "scythe" });
		ctx.currentTime += 1.2;
		audio.hear({ t: "craft", x: 0, kind: "bow" });
		expect(audio.stats.heard.craft).toBe(3);
	});
});
