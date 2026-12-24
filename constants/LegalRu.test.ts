import fs from "fs";
import path from "path";
import { DELETE_ACCOUNT_RU, PRIVACY_RU, TERMS_RU, type LegalText } from "./LegalRu";

const english = (page: string) =>
	[...fs.readFileSync(path.join(__dirname, "..", "app", page + ".tsx"), "utf8").matchAll(/<Legal(Heading|Paragraph|Bullet)>([\s\S]*?)<\/Legal/g)].map((m) => ({ kind: m[1][0].toLowerCase(), text: m[2] }));

describe("the Russian legal pages", () => {
	it.each<[string, LegalText, number]>([["terms", TERMS_RU, 1], ["privacy", PRIVACY_RU, 1], ["delete-account", DELETE_ACCOUNT_RU, 0]])("%s follows the English page line by line", (page, russian, notes) => {
		const source = english(page);
		const lines = russian.lines.slice(notes);
		expect(lines.map(([kind]) => kind)).toEqual(source.map(({ kind }) => kind));
		lines.forEach(([, text], i) => {
			expect(text).toMatch(/[а-яё]/);
			// numbers are terms: days, ages, dates, section numbers
			expect(text.match(/\d+/g) ?? []).toEqual(expect.arrayContaining((source[i].text.match(/\d+/g) ?? [])));
		});
	});
});
