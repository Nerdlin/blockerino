import { ADAPTIVE_BOT, CHESS_BOTS } from "./BotRoster";
import { SPRITE_SIZE, botSprite } from "./BotSprites";

const bots = [ADAPTIVE_BOT, ...CHESS_BOTS];

it("assigns a distinct portrait to every opponent", () => {
	expect(bots).toHaveLength(17);
	expect(new Set(bots.map(bot => JSON.stringify(botSprite(bot.look)))).size).toBe(bots.length);
});

it.each(bots)("keeps $name on the grid while breathing and blinking", ({ id, look }) => {
	expect(look.portrait).toBe(id);
	const rest = botSprite(look);
	const breath = botSprite(look, true);
	const blink = botSprite(look, false, true);
	expect(blink).not.toEqual(rest);
	expect(breath).not.toEqual(rest);
	expect(breath[23]).toEqual(rest[23]);
	for (const grid of [rest, breath, blink]) {
		expect(grid).toHaveLength(SPRITE_SIZE);
		expect(grid.every(row => row.length === SPRITE_SIZE)).toBe(true);
		expect(grid.flat().filter(Boolean).length).toBeGreaterThan(160);
	}
});
