// The game's own emoji: 12x12 pixel pictures in one palette. Messages travel as ordinary Unicode emoji, so notifications
// and old text stay readable; the app draws these pictures in their place. An emoji without a picture (typed on the
// phone's keyboard) is shown by the system as usual.

export const EMOJI_GRID = 12;

export const EMOJI_COLORS: Record<string, string> = {
	Y: "#FFC93C", O: "#A8650A", L: "#FFF0A6", K: "#2A1A0E", W: "#FFFFFF", R: "#EF4444", D: "#8F1D1D", P: "#FF9DB0",
	Q: "#F97316", B: "#38BDF8", N: "#0B62A0", G: "#C4CBD6", g: "#6B7280", V: "#A78BFA", E: "#34C759", e: "#14753A",
};

const FACE = [
	"...OOOOOO...",
	".OOYYYYYYOO.",
	".OYLLYYYYYO.",
	"OYLYYYYYYYYO",
	"OYYYYYYYYYYO",
	"OYYYYYYYYYYO",
	"OYYYYYYYYYYO",
	"OYYYYYYYYYYO",
	"OYYYYYYYYYYO",
	".OYYYYYYYYO.",
	".OOYYYYYYOO.",
	"...OOOOOO...",
];

/** The round face with features painted over it: row number -> 12 cells, "." keeps the face. */
function face(features: Record<number, string>, recolor?: Record<string, string>): string[] {
	return FACE.map((row, y) => [...row].map((cell, x) => {
		const over = features[y]?.[x];
		if (over && over !== ".") return over;
		return recolor?.[cell] ?? cell;
	}).join(""));
}

const DOTS = { 4: "...K....K...", 5: "...K....K..." };
const SMILE_EYES = { 4: "...K....K...", 5: "..K.K..K.K.." };
const LAUGH = { 7: "..KWWWWWWK..", 8: "...KRRRRK...", 9: "....KKKK...." };
const THUMB = [
	".....OO.....",
	"....OYYO....",
	"....OYYO....",
	"...OYYYO....",
	"..OYYYYOOOO.",
	"OOYYYYYYYYYO",
	"OYYYYYYYOOOO",
	"OYYYYYYYYYYO",
	"OYYYYYYYOOO.",
	"OYYYYYYYYYO.",
	"OOYYYYYYOO..",
	"..OOOOOO....",
];
const HEART = [
	"............",
	"..DDD..DDD..",
	".DRRRDDRRRD.",
	"DRPPRRRRRRRD",
	"DRPRRRRRRRRD",
	"DRRRRRRRRRRD",
	".DRRRRRRRRD.",
	"..DRRRRRRD..",
	"...DRRRRD...",
	"....DRRD....",
	".....DD.....",
	"............",
];

const PICTURES: Record<string, string[]> = {
	"😀": face({ ...DOTS, ...LAUGH }),
	"😂": face({ ...SMILE_EYES, 6: "BB........BB", 7: "BBKWWWWWWKBB", 8: "BB.KRRRRK.BB", 9: "....KKKK...." }),
	"🤣": face({ 3: "..K......K..", 4: "...KK..KK...", 5: "..K......K..", 6: "BB........BB", 7: "BKWWWWWWWWKB", 8: "..KRRRRRRK..", 9: "...KRRRRK...", 10: "....KKKK...." }),
	"😊": face({ ...SMILE_EYES, 6: ".PP......PP.", 7: ".PPK....KPP.", 8: "....KKKK...." }),
	"😍": face({ 3: ".RR.RRRR.RR.".replace("RRRR", "R..R"), 4: ".RRRR..RRRR.", 5: "..RR....RR..", ...LAUGH }),
	"😎": face({ 3: "KKKKKKKKKKKK", 4: ".KBBK..KBBK.", 5: ".KBKK..KBKK.", 6: "..KK....KK..", 8: "...K....K...", 9: "....KKKK...." }),
	"🤔": face({ 3: "..KK........", 2: ".......KKK..", 5: "...K....K...", 7: ".....KKKK...", 8: "..OO........", 9: "..OLO.......", 10: ".OLLOOOO....", 11: ".OLLLLLLO..." }),
	"😏": face({ 3: "..KKK..KKK..", 5: "...KK...KK..", 7: ".........K..", 8: ".....KKKK..." }),
	"😅": face({ ...SMILE_EYES, ...LAUGH, 0: ".........B..", 1: "........BBB.", 2: "........BWB.", 3: ".........B.." }),
	"😢": face({ ...DOTS, 6: "..BB........", 7: "..BB.KKK....", 8: "..BBK...K...", 9: "............" }),
	"😭": face({ 4: "..KKK..KKK..", 5: "..BB....BB..", 6: "..BB....BB..", 7: "..BB.KK.BB..", 8: "..BBKRRKBB..", 9: "..BBKKKKBB..", 10: "..BB....BB.." }),
	"😡": face({ 3: "..KK....KK..", 4: "...KK..KK...", 5: "...K....K...", 8: "....KKKK....", 9: "...K....K..." }, { Y: "R", L: "P", O: "D" }),
	"🤯": [
		"..QLRRLQ.LQ.",
		".QLRRRRRLLQ.",
		"QLRQLLQRRRLQ",
		"..OKKKKKKO..",
		"OYYYYYYYYYYO",
		"OYWWWYYWWWYO",
		"OYWKWYYWKWYO",
		"OYYYYYYYYYYO",
		"OYYYKKKKYYYO",
		".OYYKKKKYYO.",
		".OOYYYYYYOO.",
		"...OOOOOO...",
	],
	"😱": face({ 1: "...BBBBBB...", 2: "..BBBBBBBB..", 3: ".BBBBBBBBBB.", 4: "..WWW..WWW..", 5: "..WKW..WKW..", 7: "OO..KKKK..OO", 8: "LLO.KKKK.OLL", 9: "LLO.KKKK.OLL", 10: "OLO..KK..OLO" }),
	"🥳": face({ 0: "E....PP....R", 1: "....VVVV....", 2: "B..VPPVVV..Y", 3: "..VVVVPPVV..", 5: "...K....K...", 6: "..K.K..K.K..", 8: "...KWWWWK...", 9: "....KRRK...." }),
	"😴": face({ 0: "........BBBB", 1: "..........B.", 2: ".........B..", 3: "........BBBB", 5: "..KKK..KKK..", 8: ".....KK.....", 9: ".....KK....." }),
	"😮": face({ ...DOTS, 7: ".....KK.....", 8: "....KRRK....", 9: "....KRRK....", 10: ".....KK....." }),
	"🤝": [
		"............",
		"............",
		"............",
		"BB..OOOO..RR",
		"BBOOYYYYOORR",
		"BBYLYOYYLYRR",
		"BBYYOYYOYYRR",
		"BBYYYOYYOYRR",
		"BBOYYYOYYORR",
		"...OOYYOO...",
		".....OO.....",
		"............",
	],
	"👍": THUMB,
	"👎": [...THUMB].reverse(),
	"👏": [
		"..B..B..B...",
		"...B.B.B....",
		"............",
		"...OOOO.....",
		"..OYYYYOOO..",
		".OYYOYYYYYO.",
		".OYYYOYYYYYO",
		".OYLYYOYYYYO",
		".OYLYYYOYYYO",
		"..OYYYYYYYO.",
		"...OYYYYYO..",
		"....OOOOO...",
	],
	"🙏": [
		".....OO.....",
		"....OYYO....",
		"....OYYO....",
		"...OYOOYO...",
		"...OYOOYO...",
		"..OYYOOYYO..",
		"..OYYOOYYO..",
		".OYLYOOYLYO.",
		".OYLYOOYLYO.",
		".OOYYOOYYOO.",
		".BBOOOOOOBB.",
		".BBB....BBB.",
	],
	"💪": [
		"...OOO......",
		"..OYYYO.....",
		"..OYYYO.....",
		"..OOYOO.....",
		"..OYYO.OOO..",
		"..OYYOOYYYO.",
		"..OYYYYYLLYO",
		"..OYYYYYYLYO",
		"..OYYYOOYYYO",
		"...OYYYYYYO.",
		"....OOOOOO..",
		"............",
	],
	"👋": [
		"B...OO......",
		".B.OYYOOO...",
		"B.OOYYOYYO..",
		".OYYOYYOYYO.",
		".OYYYOYYYYO.",
		"..OYYYYYYYO.",
		"OO.OYYYYYYYO",
		"OYOOYYYYYYYO",
		".OYYYYYYYYO.",
		"..OYYYYYYYO.",
		"...OYYYYYO.B",
		"....OOOOO.B.",
	],
	"✌": [
		"..OO...OO...",
		".OYYO.OYYO..",
		".OYYO.OYYO..",
		"..OYYOOYYO..",
		"..OYYOYYO...",
		"...OYYYYO...",
		"..OOYYYYOO..",
		".OYYOOYYYYO.",
		".OYYYYOYYYO.",
		".OYYYYYYYYO.",
		"..OYYYYYYO..",
		"...OOOOOO...",
	],
	"❤": HEART,
	"💔": [
		"............",
		"..DDD...DDD.",
		".DRRRD.DRRRD",
		"DRPPRD.DRRRD",
		"DRPRRRD.DRRD",
		"DRRRRD.DRRRD",
		".DRRRRD.DRD.",
		"..DRRD.DRD..",
		"...DRRD.D...",
		"....DD.D....",
		".....D......",
		"............",
	],
	"🔥": [
		".....R......",
		"....RR......",
		"....RRR...R.",
		"..R.RQRR.RR.",
		".RRRQQQRRRR.",
		".RRQQQQQQRR.",
		"RRQQYYQQQQRR",
		"RRQYYYYYQQRR",
		"RRQYYLLYYQRR",
		".RQYLLLLYQR.",
		"..RQYLLYQR..",
		"...RRRRRR...",
	],
	"⭐": [
		".....OO.....",
		"....OYYO....",
		"....OLYO....",
		"OOOOYLYYOOOO",
		"OYYYLYYYYYYO",
		".OYYYYYYYYO.",
		"..OYYYYYYO..",
		"..OYYYYYYO..",
		".OYYYYYYYYO.",
		".OYYOOOOYYO.",
		"OYOO....OOYO",
		"OO........OO",
	],
	"💎": [
		"............",
		"..NNNNNNNN..",
		".NBWBBBBBBN.",
		"NBWBBNNBBBBN",
		"NNNNNNNNNNNN",
		"NBWNBBBBNBBN",
		".NBWNBBNBBN.",
		"..NBNBBNBN..",
		"...NBNNBN...",
		"....NBBN....",
		".....NN.....",
		"............",
	],
	"🎉": [
		"..R....B..E.",
		".....Y......",
		"R..E....V...",
		"......V...R.",
		"..OO....Y...",
		"..OVOO....B.",
		".OVVYVO..E..",
		".OVYVVVO....",
		"OVVVVYO.....",
		"OVYVOO......",
		"OVOO........",
		"OO..........",
	],
	"🏆": [
		"..OOOOOOOO..",
		"OOOYLYYYYOOO",
		"O.OYLYYYYO.O",
		"O.OYLYYYYO.O",
		".OOYLYYYYOO.",
		"...OYYYYO...",
		"....OYYO....",
		".....OO.....",
		".....OO.....",
		"....OYYO....",
		"...DDDDDD...",
		"...DDDDDD...",
	],
	"👑": [
		"............",
		".....OO.....",
		"O....RR....O",
		"YO..OYYO..OY",
		"YYO.OYYO.OYY",
		"YYYOYYYYOYYY",
		"YLYYYYYYYYYY",
		"YLYYYYYYYYYY",
		"YYRYYBBYYRYY",
		"OYYYYYYYYYYO",
		"OOOOOOOOOOOO",
		"............",
	],
	"⚔": [
		"WG........GW",
		"WWG......GWW",
		".WWG....GWW.",
		"..WWG..GWW..",
		"...WWGGWW...",
		"....WGWW....",
		"....GWWG....",
		"O..GWWGWG..O",
		".OGWW..WWGO.",
		"..OO....OO..",
		".DOOO..OOOD.",
		"DD..O..O..DD",
	],
	"🛡": [
		"GGGGGGGGGGGG",
		"GBBBBWWNNNNG",
		"GBBBBWWNNNNG",
		"GBBBBWWNNNNG",
		"GWWWWWWWWWWG",
		"GWWWWWWWWWWG",
		"GNNNNWWBBBBG",
		".GNNNWWBBBG.",
		".GNNNWWBBBG.",
		"..GNNWWBBG..",
		"...GGWWGG...",
		".....GG.....",
	],
	"🎮": [
		"............",
		"............",
		"..gggggggg..",
		".gGGGGGGGGg.",
		"gGGKGGGGRGGg",
		"gGKKKGGEGBGg",
		"gGGKGGGGYGGg",
		"gGGGGGGGGGGg",
		"gGGGggggGGGg",
		"gGGg....gGGg",
		".gg......gg.",
		"............",
	],
	"💀": [
		"...GGGGGG...",
		".GGWWWWWWGG.",
		".GWWWWWWWWG.",
		"GWWWWWWWWWWG",
		"GWKKKWWKKKWG",
		"GWKKKWWKKKWG",
		"GWWKWWWWKWWG",
		".GWWWKKWWWG.",
		".GGWWWWWWGG.",
		"..GWKWWKWG..",
		"..GWKWWKWG..",
		"...GGGGGG...",
	],
	"🐲": [
		"L..L....L..L",
		"LL.eeeeee.LL",
		".LeEEEEEEeL.",
		"..eEEEEEEe..",
		".eEWKEEKWEe.",
		".eEKKEEKKEe.",
		".eEEEEEEEEe.",
		"eEEEEEEEEEEe",
		"eEKEEEEEEKEe",
		"eEEEEEEEEEEe",
		".eWRRWWRRWe.",
		"..eeeeeeee..",
	],
	"🐺": [
		"g..........g",
		"gg........gg",
		"gPg......gPg",
		"gPGggggggGPg",
		"gGGGGGGGGGGg",
		"gGGKGGGGKGGg",
		"gGGKGGGGKGGg",
		".gGWWGGWWGg.",
		"..gWWKKWWg..",
		"...gWKKWg...",
		"....gWWg....",
		".....gg.....",
	],
	"📷": [
		"............",
		"....gggg....",
		"...gGGGGg...",
		"gggggggggggg",
		"gGGGGGGGGRGg",
		"gGGGKKKKGGGg",
		"gGGKBBBNKGGg",
		"gGGKBWBNKGGg",
		"gGGKBBNNKGGg",
		"gGGGKKKKGGGg",
		"gggggggggggg",
		"............",
	],
};

const VARIATION = "\uFE0F";
const bare = (emoji: string) => emoji.split(VARIATION).join("");

export const pixelEmoji = (emoji: string): string[] | undefined => PICTURES[bare(emoji)];
export const PIXEL_EMOJI_IDS = Object.keys(PICTURES);

/** What cannot follow an emoji without changing it: a skin tone or a joiner (a family, a profession). */
const joins = (code: number) => code === 0x200d || (code >= 0x1f3fb && code <= 0x1f3ff);

export type TextPiece = { text: string } | { emoji: string };

/** Splits a message into plain text and emoji the game has a picture for. */
export function splitEmoji(text: string): TextPiece[] {
	const chars = Array.from(text);
	const pieces: TextPiece[] = [];
	let plain = "";
	for (let i = 0; i < chars.length; i++) {
		const varied = chars[i + 1] === VARIATION;
		const after = chars[i + (varied ? 2 : 1)];
		const joined = (after !== undefined && joins(after.codePointAt(0)!)) || chars[i - 1] === "\u200D";
		if (!joined && Object.prototype.hasOwnProperty.call(PICTURES, chars[i])) {
			if (plain) pieces.push({ text: plain });
			plain = "";
			pieces.push({ emoji: chars[i] });
			if (varied) i++;
		} else plain += chars[i];
	}
	if (plain) pieces.push({ text: plain });
	return pieces;
}

const pictographic = (code: number) =>
	(code >= 0x1f000 && code <= 0x1faff) || (code >= 0x2600 && code <= 0x27bf) || (code >= 0x2b00 && code <= 0x2bff) || (code >= 0x2300 && code <= 0x23ff);

/** One to three emoji and nothing else: shown large. (Written without \p{...}: the phone's JS engine may not know it.) */
export function isBigEmoji(body: string): boolean {
	let count = 0;
	let glued = false;
	for (const char of Array.from(body.replace(/\s/g, ""))) {
		const code = char.codePointAt(0)!;
		if (char === VARIATION || joins(code)) {
			if (count === 0) return false;
			glued = code === 0x200d;
			continue;
		}
		if (!pictographic(code)) return false;
		if (!glued) count++;
		glued = false;
	}
	return count >= 1 && count <= 3;
}
