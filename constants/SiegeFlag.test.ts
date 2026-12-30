import fs from "fs";
import path from "path";

const read = (file: string) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

describe("the Siege switch", () => {
	const before = process.env.EXPO_PUBLIC_SIEGE;
	afterEach(() => { if (before === undefined) delete process.env.EXPO_PUBLIC_SIEGE; else process.env.EXPO_PUBLIC_SIEGE = before; jest.resetModules(); });

	it("is off unless a build asks for it", () => {
		jest.resetModules();
		delete process.env.EXPO_PUBLIC_SIEGE;
		expect(require("./SiegeFlag").SIEGE_ENABLED).toBe(false);
		jest.resetModules();
		process.env.EXPO_PUBLIC_SIEGE = "1";
		expect(require("./SiegeFlag").SIEGE_ENABLED).toBe(true);
	});

	it("covers every way in", () => {
		expect(read("components/MainMenu.tsx")).toMatch(/SIEGE_ENABLED && <MenuButton[^>]*?onPress=\{\(\) => appendAppState\(MenuStateType\.SIEGE_CAMP\)\}/s);
		expect(read("app/index.tsx")).not.toMatch(/^import .*(SiegeHub|KingdomGame|CaveRewardsHost)/m);
		for (const file of ["components/PlayerProfileHost.tsx", "components/GameOverModal.tsx", "constants/CrownLoss.ts", "hooks/useFrontStorage.ts"]) expect(read(file)).toContain("SIEGE_ENABLED");
	});

	it("is not turned on by an env file that release builds read", () => {
		for (const file of [".env", ".env.local", ".env.production", ".env.example"]) {
			if (fs.existsSync(path.join(__dirname, "..", file))) expect(read(file)).not.toMatch(/^\s*EXPO_PUBLIC_SIEGE/m);
		}
	});
});
