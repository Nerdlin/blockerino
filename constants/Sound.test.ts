import { Platform } from "react-native";
import { SHOP_ITEMS } from "./Shop";
import { createAudioPlayer } from "expo-audio";
import { getAudioModeOptions, getMusicTrackKey, hasMusicTrackForPack, hasSfxAssetsForPack, mapSfxForPack, sfxGain, shouldPauseMusicForAppState, soundManager, SoundManager } from "./Sound";

jest.mock("expo-audio", () => ({
	createAudioPlayer: jest.fn(),
	setAudioModeAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock("@react-native-async-storage/async-storage", () => ({
	getItem: jest.fn(),
	setItem: jest.fn(),
	removeItem: jest.fn(),
}));

describe("music before the first browser gesture", () => {
	const original = Object.getOwnPropertyDescriptor(globalThis, "window");
	const os = Object.getOwnPropertyDescriptor(Platform, "OS")!;
	let gestures: Map<string, () => void>;
	beforeEach(() => {
		gestures = new Map();
		Object.defineProperty(Platform, "OS", { configurable: true, value: "web" });
		Object.defineProperty(globalThis, "window", { configurable: true, value: {
			addEventListener: (name: string, callback: () => void) => gestures.set(name, callback),
			removeEventListener: (name: string) => gestures.delete(name),
		} });
	});
	afterEach(() => {
		Object.defineProperty(Platform, "OS", os);
		if (original) Object.defineProperty(globalThis, "window", original);
		else Reflect.deleteProperty(globalThis, "window");
	});
	it("starts just the last requested track and volume on first input", async () => {
		const manager = new SoundManager();
		await manager.playMusic(.2, "music_lofi");
		await manager.playMusic(.4, "music_cave");
		await manager.updateMusicVolume(.3, "music_cave");
		const start = jest.spyOn(manager, "playMusic").mockResolvedValue(undefined);
		gestures.get("pointerdown")!();
		expect(start).toHaveBeenCalledTimes(1);
		expect(start).toHaveBeenCalledWith(.3, "music_cave");
		expect(gestures.size).toBe(0);
	});
	it("starts immediately when music is enabled after an earlier gesture", async () => {
		const previous = Object.getOwnPropertyDescriptor(globalThis, "navigator");
		const manager = new SoundManager();
		const play = jest.fn();
		try {
			Object.defineProperty(globalThis, "navigator", { configurable: true, value: { userActivation: { hasBeenActive: true, isActive: false } } });
			(createAudioPlayer as jest.Mock).mockReturnValueOnce({ play, pause: jest.fn(), playing: true });
			await manager.playMusic(.4);
			expect(play).toHaveBeenCalledTimes(1);
			expect(gestures.size).toBe(0);
		} finally {
			await manager.pauseMusic();
			if (previous) Object.defineProperty(globalThis, "navigator", previous);
			else Reflect.deleteProperty(globalThis, "navigator");
		}
	});
	it("plays delayed bot feedback after the initial gesture expires", async () => {
		const manager = new SoundManager();
		const play = jest.fn();
		(createAudioPlayer as jest.Mock).mockReturnValueOnce({ play, seekTo: jest.fn() });
		await manager.playMusic(.4);
		jest.spyOn(manager, "playMusic").mockResolvedValue(undefined);
		gestures.get("pointerdown")!();
		await manager.playSfx("chessMove");
		expect(play).toHaveBeenCalledTimes(1);
	});
	it.each(["stopMusic", "pauseMusic"] as const)("cancels a deferred start on %s", async method => {
		const manager = new SoundManager();
		await manager.playMusic(.4);
		await manager[method]();
		const start = jest.spyOn(manager, "playMusic").mockResolvedValue(undefined);
		gestures.get("keydown")!();
		expect(start).not.toHaveBeenCalled();
	});
});

describe("sound settings", () => {
	it("does not keep music playing after the app is backgrounded", () => {
		expect(getAudioModeOptions().shouldPlayInBackground).toBe(false);
		// no audio focus: notifications and other apps do not stop the game's sounds
		expect(getAudioModeOptions().interruptionMode).toBe("mixWithOthers");
		expect(shouldPauseMusicForAppState("background")).toBe(true);
		expect(shouldPauseMusicForAppState("inactive")).toBe(true);
		expect(shouldPauseMusicForAppState("active")).toBe(false);
	});

	it("uses distinct music assets for shop music packs", () => {
		expect(getMusicTrackKey("music_classic")).toBe("backgroundMusic");
		expect(getMusicTrackKey("music_lofi")).toBe("musicLofi");
		expect(getMusicTrackKey("music_arcade")).toBe("musicArcade");
		expect(getMusicTrackKey("music_cave")).toBe("musicCave");
		expect(getMusicTrackKey("music_space")).toBe("musicSpace");
		expect(getMusicTrackKey("music_lofi_rain")).toBe("musicRainPiano");
		expect(getMusicTrackKey("music_arcade_turbo")).toBe("musicDrumBass");
		expect(getMusicTrackKey("music_cave_echo")).toBe("musicNoir");
		expect(getMusicTrackKey("music_space_void")).toBe("musicMarch");
		expect(getMusicTrackKey("music_future_bass")).toBe("musicFutureBass");
		expect(getMusicTrackKey("music_bossa_blocks")).toBe("musicBossaBlocks");
		expect(getMusicTrackKey("music_cosmic_bell")).toBe("musicCosmicBell");
	});

	it("uses distinct generated sfx assets for shop sound packs", () => {
		expect(mapSfxForPack("placeBlock", "sfx_wood")).toBe("sfxWoodPlace");
		expect(mapSfxForPack("breakLine", "sfx_glass")).toBe("sfxGlassClear");
		expect(mapSfxForPack("menuClick", "sfx_retro")).toBe("sfxRetroClick");
		expect(mapSfxForPack("invalidPlacement", "sfx_metal")).toBe("sfxMetalClick");
		expect(mapSfxForPack("placeBlock", "sfx_wood_oak")).toBe("sfxPaperPlace");
		expect(mapSfxForPack("breakLine", "sfx_glass_prism")).toBe("sfxToyClear");
		expect(mapSfxForPack("menuClick", "sfx_retro_coin")).toBe("sfxFireClick");
		expect(mapSfxForPack("gameOver", "sfx_wood")).toBe("gameOver");
		expect(mapSfxForPack("siegeHorn", "sfx_retro")).toBe("siegeHorn");
		expect(mapSfxForPack("invalidPlacement", "sfx_metal_titan")).toBe("sfxSoftClick");
		expect(mapSfxForPack("breakLine", "sfx_wind")).toBe("sfxWindClear");
		expect(mapSfxForPack("placeBlock", "sfx_quartz")).toBe("sfxQuartzPlace");
		expect(mapSfxForPack("menuClick", "sfx_void")).toBe("sfxVoidClick");
		expect(mapSfxForPack("gameOver", "sfx_classic")).toBe("gameOver");
	});

	it("maps every shop music and sfx item to a playable pack", () => {
		const musicIds = SHOP_ITEMS.filter((item) => item.category === "music").map((item) => item.id);
		const sfxIds = SHOP_ITEMS.filter((item) => item.category === "sfx").map((item) => item.id);

		expect(musicIds.filter((id) => !hasMusicTrackForPack(id))).toEqual([]);
		expect(sfxIds.filter((id) => !hasSfxAssetsForPack(id))).toEqual([]);
	});

	it("reuses sound effect players and releases the least recently used ones", async () => {
		const players: { release: jest.Mock; play: jest.Mock }[] = [];
		(createAudioPlayer as jest.Mock).mockImplementation(() => {
			const player = { volume: 1, playing: false, isBuffering: false, seekTo: jest.fn(() => Promise.resolve()), play: jest.fn(), pause: jest.fn(), remove: jest.fn(), release: jest.fn() };
			players.push(player);
			return player;
		});
		let now = 1_000_000;
		const clock = jest.spyOn(Date, "now").mockImplementation(() => now);
		try {
			for (let i = 0; i < 5; i++) {
				await soundManager.playSfx("placeBlock");
				now += 500;
			}
			// one player, started five times
			expect(players).toHaveLength(1);
			expect(players[0].play).toHaveBeenCalledTimes(5);

			const keys = ["siegeHorn", "coinIn", "coinOut", "bowLoose", "woodHit", "buildDone", "diceRoll", "tilePair",  "breakLine", "comboX2", "comboX3", "comboX4", "comboX5", "gameOver", "menuClick", "invalidPlacement", "buttonHover", "achievement", "chessMove", "chessCapture", "chessCheck", "chessCastle", "chessPromote", "chessStart", "chessWin", "chessLose"] as const;
			for (const key of keys) {
				await soundManager.playSfx(key);
				now += 500;
			}
			// never more than 16 players are kept: the oldest ones were released
			expect(players.filter((player) => player.release.mock.calls.length === 0)).toHaveLength(16);
			expect(players[0].release).toHaveBeenCalled();
		} finally {
			clock.mockRestore();
		}
	});

});

describe("music playlist", () => {
	it("does not restart a track if pause arrives during seek", async () => {
		const manager = new SoundManager();
		let finish!: () => void;
		const seeking = new Promise<void>(resolve => { finish = resolve; });
		const player = () => ({
			play: jest.fn(), pause: jest.fn(), release: jest.fn(), remove: jest.fn(),
			setPlaybackRate: jest.fn(), seekTo: jest.fn(() => seeking),
		});
		const first = player(), next = player();
		(createAudioPlayer as jest.Mock).mockReturnValueOnce(first).mockReturnValueOnce(next);
		await manager.playMusic(.5);
		const transition = manager["advancePlaylist"]();
		await Promise.resolve();
		await Promise.resolve();
		await Promise.resolve();
		await manager.pauseMusic();
		finish();
		await transition;
		expect(next.seekTo).toHaveBeenCalled();
		expect(next.play).not.toHaveBeenCalled();
	});
	const { MUSIC_PLAYLIST, isPlaylistPack, nextPlaylistTrack } = jest.requireActual("./Sound");
	it("the default music is a playlist of songs, never the same song twice in a row", () => {
		expect(isPlaylistPack("music_classic")).toBe(true);
		expect(isPlaylistPack("music_lofi")).toBe(true);
		expect(MUSIC_PLAYLIST.length).toBeGreaterThanOrEqual(8);
		for (const current of MUSIC_PLAYLIST) {
			for (const r of [0, 0.3, 0.6, 0.9999]) {
				const next = nextPlaylistTrack(current, () => r);
				expect(next).not.toBe(current);
				expect(MUSIC_PLAYLIST).toContain(next);
			}
		}
	});
});

it("turns down the effects that were recorded louder than the music", () => {
	expect(sfxGain("placeBlock", "placeBlock")).toBe(1);
	expect(sfxGain("chessWin", "chessWin")).toBe(0.6);
	expect(sfxGain("cardPlay", "cardPlay")).toBe(0.6);
	expect(sfxGain("placeBlock", "sfxWoodPlace")).toBe(0.7);
	expect(sfxGain("chatPing", "chatPing")).toBe(0.75);
});
