import { LINES, maySay, RULES } from "./Narrator";
import { HERALD } from "./SiegeVoice";
import { voiceBank, voiced } from "@/siege-engine/audio/voice";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

it("the menu has a switch for the herald only when he has a voice in both languages", () => {
	expect([voiced("ru"), voiced("en")]).toEqual([HERALD, HERALD]);
	for (const language of ["ru", "en"] as const) if (HERALD) expect(Object.keys(voiceBank(language)).sort()).toEqual([...LINES].sort());
	// no larger than they have to be: both languages together, as they lie in the bundle
	const size = (["ru", "en"] as const).reduce((n, language) => n + Object.values(voiceBank(language)).reduce((m, raw) => m + raw!.length, 0), 0);
	expect(size).toBeLessThan(2e6);
});

it("no line comes twice in quick succession", () => {
	for (const line of LINES) {
		expect(maySay(line, 100, {})).toBe(true);
		expect(maySay(line, 100 + RULES[line].rest - 1, { [line]: 100 })).toBe(false);
		expect(maySay(line, 100 + RULES[line].rest, { [line]: 100 })).toBe(true);
	}
});

it("he never talks over himself, but the weightier word cuts the lighter one short", () => {
	const winter = { line: "winter", until: 103 } as const, crown = { line: "crown", until: 103 } as const;
	expect(maySay("breach", 101, {}, winter)).toBe(true);
	expect(maySay("breach", 101, {}, crown)).toBe(false);
	expect(maySay("dawn", 101, {}, { line: "isle", until: 103 })).toBe(false);
	expect(maySay("dawn", 103, {}, crown)).toBe(true);
});
