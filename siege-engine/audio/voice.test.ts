import type { SiegeFx } from "../fx";
import { createDirector } from "./director";
import { Context, Gain, Source, type Node } from "./fakeContext";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
// three bytes are three seconds of the fake tape
jest.mock("./voice", () => ({ voiceBank: (language: string) => (language === "ru" ? { blood: "QUJD", breach: "QUI=", winter: "QUJDRA==" } : { blood: "QQ==" }) }));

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
const settle = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
beforeEach(() => { jest.useFakeTimers(); Context.made = []; });
afterEach(() => { made.splice(0).forEach(m => m.release()); jest.runOnlyPendingTimers(); jest.useRealTimers(); });

describe("the herald", () => {
	it("says nothing until he is given a language, and nothing once he is switched off", async () => {
		const { audio, ctx, tapes } = setup();
		audio.hear({ t: "say", line: "blood" });
		await settle();
		expect(tapes()).toHaveLength(0);
		audio.setVoice("ru");
		audio.hear({ t: "say", line: "blood" });
		await settle();
		expect(tapes().map(s => (s.buffer as { duration: number }).duration)).toEqual([3]);
		// switched off in the middle of a line he is cut short
		audio.setVoice(null);
		expect(tapes()[0].stopped).toBeDefined();
		ctx.currentTime += 200;
		audio.hear({ t: "say", line: "blood" });
		await settle();
		expect(tapes()).toHaveLength(1);
	});

	it("speaks the language of the app, and has no word for what is not in it", async () => {
		const { audio, tapes } = setup();
		audio.setVoice("en");
		audio.hear({ t: "say", line: "breach" });
		audio.hear({ t: "say", line: "blood" });
		await settle();
		expect(tapes().map(s => (s.buffer as { duration: number }).duration)).toEqual([1]);
	});

	it("is cut short by a weightier line and not by a lighter one, and the band makes room for him", async () => {
		const { audio, ctx, tapes } = setup();
		audio.setVoice("ru");
		audio.hear({ t: "say", line: "winter" });
		await settle();
		ctx.currentTime += 1;
		audio.hear({ t: "say", line: "breach" });
		await settle();
		expect(tapes()).toHaveLength(2);
		expect(tapes()[0].stopped).toBeDefined();
		audio.hear({ t: "say", line: "blood" });
		await settle();
		expect(tapes()).toHaveLength(2);
		const lowered = ctx.nodes.filter((n): n is Gain => n instanceof Gain && n.gain.events.some(([kind, value]) => kind === "target" && Math.abs(value - .95 * .42) < 1e-6));
		expect(lowered).toHaveLength(1);
	});

	it("is silent at volume 0, and behind another app: nothing is begun there and nothing is made up for", async () => {
		const { audio, ctx, doc, handlers, tapes } = setup();
		audio.setVoice("ru");
		audio.setVolume(0);
		audio.hear({ t: "say", line: "blood" });
		await settle();
		audio.setVolume(.7);
		doc.visibilityState = "hidden";
		handlers.visibilitychange();
		expect(ctx.state).toBe("suspended");
		audio.hear({ t: "say", line: "blood" });
		audio.hear({ t: "shout", x: 0, who: "alarm" });
		await settle();
		doc.visibilityState = "visible";
		handlers.visibilitychange();
		await settle();
		expect(tapes()).toHaveLength(0);
		audio.hear({ t: "say", line: "blood" });
		await settle();
		expect(tapes()).toHaveLength(1);
	});
});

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
});
