import fs from "node:fs";
import path from "node:path";

// Losing in the blocks ends the sortie and nothing else. Whatever empties the camp may be called only by the camp itself.
const code = (file: string) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const RESETS = /\b(loseCamp|forfeitShopCoins|queueCrownLoss|freshFront|emptyLedger)\b/;

it("nothing on the blocks' side can wipe the camp, its islands or the coins", () => {
	const files = [...fs.readdirSync(__dirname).filter((name) => /\.tsx?$/.test(name) && !/\.test\./.test(name)).map((name) => `game/${name}`), "GameOverModal.tsx"];
	expect(files).toContain("game/Game.tsx");
	expect(files.filter((file) => RESETS.test(code(file)))).toEqual([]);
});

it("the camp itself still pays for a lost crown", () => {
	expect(code("CampMenu.tsx")).toMatch(/defeat: async[\s\S]{0,240}loseCamp\(\)/);
});

it("but never with the coins of the shop or anything bought there", () => {
	const loss = code("CampMenu.tsx").match(/defeat: async[\s\S]*?\n\t\t\},/)![0];
	expect(loss).not.toMatch(/forfeit|ShopState|setShop/);
	const constants = (file: string) => fs.readFileSync(path.join(__dirname, "../../constants", file), "utf8");
	expect(constants("CrownLoss.ts")).not.toMatch(/siege_forfeit_crown|siege_lose_crown/);
	expect(constants("CampStore.ts").match(/export async function loseCamp[\s\S]*?\n\}/)![0]).not.toMatch(/ShopState|profiles/);
});

it("no migration has a way to empty the purse of a profile", () => {
	const dir = path.join(__dirname, "../../supabase/migrations");
	const emptying = /update\s+(?:public\.)?profiles\b[^;]*?\bset\b[^;]*?\bcoins\s*=\s*0\b/i;
	expect(emptying.test("update public.profiles set coins = 0, updated_at = now() where id = 1;")).toBe(true);
	const files = fs.readdirSync(dir).filter((name) => name.endsWith(".sql"));
	expect(files.length).toBeGreaterThan(50);
	expect(files.filter((name) => emptying.test(fs.readFileSync(path.join(dir, name), "utf8").replace(/--.*/g, "")))).toEqual([]);
});
