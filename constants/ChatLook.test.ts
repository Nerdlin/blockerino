import { CHAT_LOOK, CHAT_TONES } from "./ChatLook";

const light = (hex: string) => {
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);

it("keeps every text of the messenger readable on what it is drawn on", () => {
	const L = CHAT_LOOK;
	for (const text of [L.text, L.muted, L.gold, L.sky, L.danger]) for (const under of [L.back, L.card, L.raised]) expect(contrast(text, under)).toBeGreaterThan(4.5);
	expect(contrast(L.accentText, L.accent)).toBeGreaterThan(4.5);
	expect(contrast(L.muted, L.accent)).toBeGreaterThan(4.5);
	expect(contrast(L.placeholder, L.card)).toBeGreaterThan(4.5);
	expect(contrast("#FFFFFF", L.badge)).toBeGreaterThan(4.5);
	for (const tone of Object.values(CHAT_TONES)) expect(contrast(tone.text, tone.fill)).toBeGreaterThan(4.5);
});
