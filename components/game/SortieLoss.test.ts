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
