import { AppState, Platform } from "react-native";
import { SHOP_ITEMS } from "./Shop";
import { createAudioPlayer } from "expo-audio";
import { getAudioModeOptions, getMusicTrackKey, playlistForMusicPack, hasMusicTrackForPack, hasSfxAssetsForPack, mapSfxForPack, sfxGain, shouldPauseMusicForAppState, soundManager, SoundManager } from "./Sound";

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

describe("music by screen", () => {
	const player = () => ({ volume: 0, playing: true, play: jest.fn(), pause: jest.fn(), release: jest.fn(), remove: jest.fn(), setPlaybackRate: jest.fn(), seekTo: jest.fn(() => Promise.resolve()) });
	const action = ["cc0Action6", "cc0Action7", "cc0Action9"];
	let manager: SoundManager;
	const now = () => manager["currentMusicKey"] as string;
	const live = () => manager["musicTracks"].get(manager["currentMusicKey"]) as unknown as ReturnType<typeof player>;
	const run = (ms: number) => jest.advanceTimersByTimeAsync(ms);
	beforeEach(() => {
		jest.useFakeTimers();
		manager = new SoundManager();
		(createAudioPlayer as jest.Mock).mockReset().mockImplementation(player);
	});
	afterEach(async () => {
		await manager.stopMusic();
		jest.useRealTimers();
		jest.restoreAllMocks();
	});

	it("keeps the fast songs for the block games, and leaves a bought pack alone", () => {
		for (const scene of ["menu", "board", "siege"] as const) {
			const songs = playlistForMusicPack("music_classic", scene);
			expect(songs.length).toBeGreaterThanOrEqual(3);
			expect(songs.filter((song) => action.includes(song))).toEqual([]);
			expect(playlistForMusicPack("music_lofi", scene)).toEqual(playlistForMusicPack("music_lofi"));
		}
		expect(playlistForMusicPack("music_classic")).toEqual(expect.arrayContaining(action));
	});

	it("fades a fast song out when a board game opens, and keeps a calm one", async () => {
		void manager.setScene("action");
		jest.spyOn(Math, "random").mockReturnValue(0.999);
		await manager.playMusic(0.5);
		await run(300);
		expect(action).toContain(now());
		void manager.setScene("board");
		await run(1500);
		expect(playlistForMusicPack("music_classic", "board")).toContain(now());
		expect(live().volume).toBeCloseTo(0.5);
		const calm = now();
		void manager.setScene("action");
		await run(1500);
		expect(now()).toBe(calm);
	});

	it("is quieter in the Siege and steps back at the end of a game for a moment", async () => {
		await manager.playMusic(0.6);
		await run(300);
		expect(live().volume).toBeCloseTo(0.6);
		manager.duckMusic();
		await run(300);
		expect(live().volume).toBeCloseTo(0.3);
		// the volume slider still works meanwhile
		await manager.playMusic(0.4);
		expect(live().volume).toBeCloseTo(0.2);
		await run(2500);
		expect(live().volume).toBeCloseTo(0.4);
		void manager.setScene("siege");
		await run(2000);
		expect(live().volume).toBeCloseTo(0.2);
	});

	/** a player that knows whether it plays */
	const honest = () => {
		const p = player();
		p.playing = false;
		p.play.mockImplementation(() => { p.playing = true; });
		p.pause.mockImplementation(() => { p.playing = false; });
		return p;
	};

	it("keeps still while the Siege plays its own music, and goes on with the same song afterwards", async () => {
		(createAudioPlayer as jest.Mock).mockImplementation(honest);
		(AppState as { currentState: string }).currentState = "active";
		await manager.playMusic(0.6);
		await run(300);
		const song = now(), player = live();
		void manager.yieldMusic(true);
		// the screen changes at the same moment
		void manager.setScene("siege");
		await run(1500);
		expect(player.playing).toBe(false);
		// Repeated scene updates from the hub must not restart the main player.
		for (let i = 0; i < 3; i++) {
			void manager.setScene("siege");
			await run(500);
			expect(player.playing).toBe(false);
		}
		// neither the slider nor the way back from the background starts it
		await manager.playMusic(0.4);
		await run(1500);
		expect(player.playing).toBe(false);
		void manager.setScene("menu");
		await run(500);
		void manager.yieldMusic(false);
		await run(2500);
		expect(now()).toBe(song);
		expect(live().playing).toBe(true);
		expect(live().volume).toBeCloseTo(0.4);
	});

	it("lets a song that is still loading begin before it is stopped", async () => {
		const slow = Object.assign(honest(), { currentTime: 0 });
		(createAudioPlayer as jest.Mock).mockImplementation(() => slow);
		await manager.playMusic(0.6);
		await run(100);
		void manager.yieldMusic(true);
		await run(2000);
		expect(slow.volume).toBe(0);
		expect(slow.pause).not.toHaveBeenCalled();
		slow.currentTime = 0.1;
		await run(300);
		expect(slow.playing).toBe(false);
	});

	it("stays off after the Siege when the player has turned the music off meanwhile", async () => {
		(createAudioPlayer as jest.Mock).mockImplementation(honest);
		await manager.playMusic(0.6);
		await run(300);
		const player = live();
		void manager.yieldMusic(true);
		await run(1500);
		await manager.stopMusic();
		void manager.yieldMusic(false);
		await run(2500);
		expect(player.playing).toBe(false);
	});
});

it("turns down the effects that were recorded louder than the music", () => {
	expect(sfxGain("placeBlock", "placeBlock")).toBe(1);
	expect(sfxGain("chessWin", "chessWin")).toBe(0.6);
	expect(sfxGain("cardPlay", "cardPlay")).toBe(0.6);
	expect(sfxGain("placeBlock", "sfxWoodPlace")).toBe(0.7);
	expect(sfxGain("chatPing", "chatPing")).toBe(0.75);
});

describe("sounds behind another app", () => {
	const was = Object.getOwnPropertyDescriptor(AppState, "currentState");
	afterEach(() => { if (was) Object.defineProperty(AppState, "currentState", was); });
	it.each(["background", "inactive"])("plays nothing at all while the app is %s, the bell of the dawn included", async (state) => {
		Object.defineProperty(AppState, "currentState", { configurable: true, value: state });
		const manager = new SoundManager(), play = jest.spyOn(manager as unknown as { playOneShot: () => void }, "playOneShot").mockImplementation(() => undefined);
		await manager.playSfx("dawnBell", 1);
		await manager.playSfx("coinIn", 1);
		expect(play).not.toHaveBeenCalled();
		Object.defineProperty(AppState, "currentState", { configurable: true, value: "active" });
		await manager.playSfx("dawnBell", 1);
		expect(play).toHaveBeenCalledTimes(1);
	});
});
