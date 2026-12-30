import { AppState, GameModeType, MenuStateType } from "@/hooks/useAppState";
import { musicSceneOf } from "./MusicScene";

const stack = (...states: (MenuStateType | GameModeType)[]) => states.reduce<AppState | undefined>((prev, state) => new AppState(state, prev), undefined)!;

it("follows the game under the screens opened on top of it", () => {
	const { MENU, MORE_GAMES, MULTIPLAYER, MULTIPLAYER_GAME, SIEGE_CAMP, PROFILE, OPTIONS } = MenuStateType;
	expect(musicSceneOf(stack(MENU))).toBe("menu");
	expect(musicSceneOf(stack(MENU, PROFILE))).toBe("menu");
	expect(musicSceneOf(stack(MENU, MULTIPLAYER))).toBe("menu");
	expect(musicSceneOf(stack(MENU, MORE_GAMES, PROFILE))).toBe("board");
	expect(musicSceneOf(stack(MENU, GameModeType.Chaos, OPTIONS))).toBe("action");
	expect(musicSceneOf(stack(MENU, MULTIPLAYER, MULTIPLAYER_GAME))).toBe("action");
	expect(musicSceneOf(stack(MENU, SIEGE_CAMP))).toBe("siege");
	expect(musicSceneOf(stack(MENU, SIEGE_CAMP, PROFILE, OPTIONS))).toBe("siege");
	expect(musicSceneOf(stack(MENU, SIEGE_CAMP, GameModeType.Siege))).toBe("siege");
});
