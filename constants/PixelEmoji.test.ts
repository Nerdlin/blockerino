import { EMOJI_COLORS, EMOJI_GRID, PIXEL_EMOJI_IDS, isBigEmoji, pixelEmoji, splitEmoji } from "./PixelEmoji";
import { CROWD_REACTIONS } from "./CrowdReactions";

jest.mock("./Supabase", () => ({ supabase: {} }));
jest.mock("./AccountSession", () => ({ getAccountSession: jest.fn() }));
import { CHAT_EMOJI, GUILD_EMBLEMS } from "./Chat";

describe("pixel emoji", () => {
	it("are 12x12 and use only the palette", () => {
		for (const id of PIXEL_EMOJI_IDS) {
			const rows = pixelEmoji(id)!;
			expect({ id, sizes: rows.map((row) => row.length) }).toEqual({ id, sizes: Array(EMOJI_GRID).fill(EMOJI_GRID) });
			for (const cell of rows.join("")) expect(cell === "." || cell in EMOJI_COLORS).toBe(true);
		}
	});
	it("cover the picker, the spectators' reactions and the guild emblems", () => {
		for (const emoji of [...CHAT_EMOJI, ...CROWD_REACTIONS.map((r) => r.emoji), ...GUILD_EMBLEMS.map((e) => e.emoji), "📷"]) {
			expect({ emoji, drawn: !!pixelEmoji(emoji) }).toEqual({ emoji, drawn: true });
		}
	});
	it("split a message, leaving unknown and joined emoji to the system", () => {
		expect(splitEmoji("gg 🔥❤️!")).toEqual([{ text: "gg " }, { emoji: "🔥" }, { emoji: "❤" }, { text: "!" }]);
		expect(splitEmoji("👍🏽")).toEqual([{ text: "👍🏽" }]);
		expect(splitEmoji("❤️‍🔥")).toEqual([{ text: "❤️‍🔥" }]);
		expect(splitEmoji("🦄 hi")).toEqual([{ text: "🦄 hi" }]);
	});
	it("show one to three emoji large and text normally", () => {
		for (const text of ["🔥", "❤️", "👍🏽", "😂 😂 😂", "⚔️🛡️"]) expect(isBigEmoji(text)).toBe(true);
		for (const text of ["", "hi", "gg 🔥", "123", "😂😂😂😂"]) expect(isBigEmoji(text)).toBe(false);
	});
});
