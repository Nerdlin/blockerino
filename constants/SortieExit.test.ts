import { readFileSync } from "fs";
import { join } from "path";
import { GameModeType, MenuStateType } from "@/hooks/useAppState";
import { siegeState } from "./SortieExit";

const read = (file: string) => readFileSync(join(__dirname, "..", file), "utf8");

test("a sortie ends in the Siege, and from there the way back is the menu", () => {
	const state = siegeState();
	expect(state.current).toBe(MenuStateType.SIEGE_CAMP);
	expect(state.prev?.current).toBe(MenuStateType.MENU);
	expect(state.containsState(GameModeType.Siege)).toBeUndefined();
});

test("the header, the settings and the window of the end all lead there", () => {
	expect(read("components/game/Game.tsx")).toContain("setAppState(siegeState())");
	expect(read("components/OptionsMenu.tsx")).toContain("if (sortie) return sortie.leave();");
	expect(read("components/GameOverModal.tsx")).toContain("gameMode === GameModeType.Siege ? siegeState() : MenuStateType.MENU");
});

test("the player is asked before a sortie ends, in both languages", () => {
	const texts = read("constants/i18n/challenges.ts");
	for (const key of ["leave", "leaveSure", "leaveTitle", "leaveText", "stay", "toCamp"]) expect(texts.split(`"siege.${key}"`).length).toBe(3);
});
