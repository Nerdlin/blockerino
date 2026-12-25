import { countedWord, translate, translations } from "./Localization";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

it("puts the word that goes with the number", () => {
	const ru = ["победа", "победы", "побед"];
	expect([0, 1, 2, 4, 5, 11, 12, 14, 21, 22, 101, 111].map((n) => countedWord(n, ru)).join(" ")).toBe("побед победа победы победы побед побед побед побед победа победы победа побед");
	expect([0, 1, 2, 21].map((n) => countedWord(n, ["game", "games"]))).toEqual(["games", "game", "games", "games"]);
	expect(countedWord("1 001", ru)).toBe("победа");
	expect(translate("ru", "moregames.statW", { n: 3 })).toBe("3 победы");
	expect(translate("en", "chess.games", { n: 1 })).toBe("1 game");
	expect(translate("ru", "mahjong.tilesLeft", { count: 62 })).toBe("Осталось 62 плитки");
});

it("counts by a number the text really gets, with two or three forms", () => {
	for (const language of ["en", "ru"] as const) {
		for (const [key, text] of Object.entries(translations[language])) {
			for (const [, name, forms] of text.matchAll(/\{(\w+):([^{}]*)\}/g)) {
				// the days of the streak are drawn apart, in huge digits
				if (key !== "streak.days") expect([key, translations.en[key].includes(`{${name}}`)]).toEqual([key, true]);
				expect([key, forms.split("|").length]).toEqual([key, language === "en" ? 2 : 3]);
			}
		}
	}
});

it("speaks to the player as to a friend everywhere outside the legal texts", () => {
	const formal = /(^|[^а-яё])(вас|вам|вами|ваш[а-яё]*|нажмите|выберите|войдите|попробуйте|откройте|держите|введите|сыграйте)(?![а-яё])/i;
	// "вас" of several people, and the consent to the legal texts
	const plural = ["chat.leaveDmAsk", "chat.blockAsk", "chat.rulesAgree"];
	const found = Object.entries(translations.ru).filter(([key, text]) => formal.test(text) && !/^(terms|privacy|legal)/.test(key) && !plural.includes(key));
	expect(found).toEqual([]);
});
