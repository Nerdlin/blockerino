import {
	StyleSheet,
	LogBox,
	AppState,
	Platform,
	View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { FontDisplay, useFonts } from "expo-font";
import { setRussianTypography } from "@/constants/RuTypography";
import Animated, {
	FadeIn,
	FadeOut,
	configureReanimatedLogger,
	ReanimatedLogLevel,
} from "react-native-reanimated";
import Game from "@/components/game/Game";
import { GameModeType } from '@/hooks/useAppState';
import { hideBootScreen } from "@/constants/BootScreen";
import { track } from '@/constants/Analytics';
import { setCrashScreen } from '@/constants/CrashReports';
import { firstRunCoachAtom, lessonWaits, shouldRunFirstRun } from '@/constants/FirstRun';
import { musicSceneOf } from '@/constants/MusicScene';
import React, { Suspense, useState, useEffect } from "react";
import BackgroundSceneLayer from "@/components/BackgroundScene";
import NightSky from "@/components/NightSky";
import { useEffectsProfile } from "@/constants/EffectsProfile";
import { useHapticSettings } from "@/constants/Haptic";
import {
	MenuStateType,
	useAppState,
	multiplayerRoomIdAtom,
	multiplayerRoleAtom,
	multiplayerGameModeAtom,
	multiplayerOpponentNameAtom,
	multiplayerPlayerEloAtom,
} from "@/hooks/useAppState";
import MainMenu from "@/components/MainMenu";
import { lazyScreen } from "@/components/lazyScreen";
import { loadSiegeParts } from "@/constants/SiegeLoader";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { screenCoveredAtom } from "@/constants/ScreenCover";
import { languageAtom, loadStoredLanguage, type Language } from "@/constants/Localization";
import { PieceParticle } from "@/components/PieceParticle";
import { useStillMotion } from "@/components/PixelLoop";
import AnimatedBackground from "@/components/AnimatedBackground";
import { getActiveGame, clearActiveGame, SavedGameState } from "@/constants/Storage";
import ContinueGameModal from "@/components/ContinueGameModal";
import { shouldPauseMusicForAppState, soundManager, useSoundSettings } from "@/constants/Sound";
import AchievementToastHost from "@/components/AchievementToast";
import CelebrationHost from "@/components/CelebrationHost";
import GameDialogHost from "@/components/GameDialogHost";
import OtaUpdateHost from "@/components/OtaUpdateHost";
import ScreenLayer from "@/components/ScreenLayer";
import EmailConfirmHost from "@/components/EmailConfirmHost";
import PasswordRecoveryHost from "@/components/PasswordRecoveryHost";
import LateHostsLayer from "@/components/LateHostsLayer";
import JoinLinkHost from "@/components/JoinLinkHost";
import { getBackgroundParticleConfig, getShopItem, shopStateAtom, useShopBootstrap } from "@/constants/Shop";
import { useInviteListener } from "@/hooks/useInviteListener";
import { usePresenceHeartbeat } from "@/hooks/usePresenceHeartbeat";
import { useDiscordPresence } from "@/hooks/useDiscordPresence";
import { getPresenceScreen } from "@/constants/DiscordPresence";

// The Siege is behind a switch (constants/SiegeFlag.ts). The variable is spelled out here so that a build without it
// leaves these screens and their pictures out of the bundle.
const siege = process.env.EXPO_PUBLIC_SIEGE === "1";
const SiegeHub = siege ? lazyScreen(async () => ({ default: (await loadSiegeParts()).SiegeHub })) : null;
const KingdomGame = siege ? lazyScreen(async () => ({ default: (await loadSiegeParts()).KingdomGame })) : null;
const CaveRewardsHost = siege ? lazyScreen(async () => ({ default: (await loadSiegeParts()).CaveRewardsHost }), () => null) : null;
// a Siege run starts with its panels at hand: a panel that came later would push the board under the player's finger
const LazySiegeGame = lazyScreen(async () => { await loadSiegeParts(); return { default: Game }; });
/** The saved run it was opened with is kept until those panels are here: by then the app itself has let go of it. */
function SiegeGame({ initialState }: { initialState?: SavedGameState }) {
	const [saved] = useState(initialState);
	return <LazySiegeGame gameMode={GameModeType.Siege} initialState={saved} />;
}

// Screens that open on demand are not in the first download. They share one file (components/Screens.ts), which comes right after
// the first screen; the rare panel of the admin and the mini games have files of their own.
const MultiplayerGame = lazyScreen(async () => ({ default: (await import("@/components/Screens")).screens.MultiplayerGame() }));
const HighScores = lazyScreen(async () => ({ default: (await import("@/components/Screens")).screens.HighScores() }));
const OptionsMenu = lazyScreen(async () => ({ default: (await import("@/components/Screens")).screens.OptionsMenu() }));
const MultiplayerMenu = lazyScreen(async () => ({ default: (await import("@/components/Screens")).screens.MultiplayerMenu() }));
const DailyChallengesMenu = lazyScreen(async () => ({ default: (await import("@/components/Screens")).screens.DailyChallengesMenu() }));
const MultiplayerConnectionGate = lazyScreen(async () => ({ default: (await import("@/components/Screens")).screens.MultiplayerConnectionGate() }));
const AchievementsMenu = lazyScreen(async () => ({ default: (await import("@/components/Screens")).screens.AchievementsMenu() }));
const ShopMenu = lazyScreen(async () => ({ default: (await import("@/components/Screens")).screens.ShopMenu() }));
const ChatMenu = lazyScreen(async () => ({ default: (await import("@/components/Screens")).screens.ChatMenu() }));
const SeasonResultsMenu = lazyScreen(async () => ({ default: (await import("@/components/Screens")).screens.SeasonResultsMenu() }));
const SeasonPassMenu = lazyScreen(async () => ({ default: (await import("@/components/Screens")).screens.SeasonPassMenu() }));
const AdminPanel = lazyScreen(() => import("@/components/AdminPanel"));
const ProfileMenu = lazyScreen(async () => ({ default: (await import("@/components/Screens")).screens.ProfileMenu() }));
const MoreGamesMenu = lazyScreen(() => import("@/components/MoreGamesMenu"));

// Suppress noisy library-specific deprecation warnings in developer tools
LogBox.ignoreLogs([
	"findDOMNode is deprecated",
	"props.pointerEvents is deprecated",
	"pointerEvents is deprecated"
]);

// reading a shared value while drawing is meant here, so only real warnings are shown
configureReanimatedLogger({ strict: false, level: ReanimatedLogLevel.warn });

export default function App() {
	const setLanguage = useSetAtom(languageAtom);
	const [bootLanguage, setBootLanguage] = useState<Language | null>(null);

	useEffect(() => {
		let active = true;
		loadStoredLanguage().then((language) => {
			if (!active) return;
			setLanguage(language);
			setBootLanguage(language);
		});
		return () => { active = false; };
	}, [setLanguage]);

	// Hold first paint until the saved language is known so the pixel font can be
	// loaded with the right glyph coverage (Latin Silkscreen vs Cyrillic Pixelify).
	if (!bootLanguage) return null;

	return <AppContent bootLanguage={bootLanguage} />;
}

// On the web the page paints text right away in a fallback face and swaps in the pixel font when it arrives,
// so the first paint does not wait for five font files (PageSpeed "font display").
const swapOnWeb = (module: number) => (Platform.OS === "web" ? { uri: module, display: FontDisplay.SWAP } : module);

function AppContent({ bootLanguage }: { bootLanguage: Language }) {
	useEffect(() => { hideBootScreen(); }, []);
	const { initialize: initSounds } = useSoundSettings({ manageMusicPlayback: true });
	useShopBootstrap();
	const reducedMotion = useStillMotion();
	const lightEffects = useEffectsProfile() === "light";
	useHapticSettings(); // loads the saved vibration settings at start
	const shopState = useAtomValue(shopStateAtom);
	const covered = useAtomValue(screenCoveredAtom);

	// Russian needs a Cyrillic-capable pixel face; map it onto the Silkscreen family
	// names so every existing styled Text renders Cyrillic without per-component edits.
	const useCyrillicPixelFont = bootLanguage === "ru";
	// and gentler sizes for it (constants/RuTypography.ts), set before the first screen draws
	setRussianTypography(useCyrillicPixelFont);
	const [loaded, fontError] = useFonts({
		"Press-Start-2P": swapOnWeb(require("../assets/fonts/PressStart2P-Regular.ttf")),
		// For nicknames with Cyrillic letters in the English app (see constants/NameFont.ts).
		PixelifySans: swapOnWeb(require("../assets/fonts/PixelifySans-Ru.ttf")),
		SpaceMono: swapOnWeb(require("../assets/fonts/SpaceMono-Regular.ttf")),
		Silkscreen: useCyrillicPixelFont
			? swapOnWeb(require("../assets/fonts/PixelifySans-Ru.ttf"))
			: swapOnWeb(require("../assets/fonts/Silkscreen-Regular.ttf")),
		SilkscreenBold: useCyrillicPixelFont
			? swapOnWeb(require("../assets/fonts/PixelifySans-Ru.ttf"))
			: swapOnWeb(require("../assets/fonts/Silkscreen-Bold.ttf")),
	});

	const [ appState, setAppState, appendAppState, popAppState ] = useAppState();
	const setFirstRunCoach = useSetAtom(firstRunCoachAtom);
	const currentAppState = appState.current;
	const [ savedGame, setSavedGame ] = useState<SavedGameState | null>(null);
	const [ showContinueModal, setShowContinueModal ] = useState(false);
	const [ multiplayerConnectionReady, setMultiplayerConnectionReady ] = useState(false);
	const [ clientEffectsReady, setClientEffectsReady ] = useState(Platform.OS !== "web");

	// Multiplayer States
	const [ multiplayerRoomId, setMultiplayerRoomId ] = useAtom(multiplayerRoomIdAtom);
	const [ multiplayerRole, setMultiplayerRole ] = useAtom(multiplayerRoleAtom);
	const [ opponentName, setOpponentName ] = useAtom(multiplayerOpponentNameAtom);
	const [ multiplayerGameMode, setMultiplayerGameMode ] = useAtom(multiplayerGameModeAtom);
	const [ multiplayerPlayerElo, setMultiplayerPlayerElo ] = useAtom(multiplayerPlayerEloAtom);

	usePresenceHeartbeat();
	useInviteListener(
		setMultiplayerRoomId,
		setMultiplayerRole,
		setMultiplayerGameMode as any,
		setOpponentName,
		setMultiplayerPlayerElo,
	);

	useEffect(() => {
		// Initialize sounds at app startup
		initSounds();

		// On startup, check for active saved game
		getActiveGame().then((game) => {
			if (game) {
				setSavedGame(game);
				setShowContinueModal(true);
			}
		});
	}, []);

	useEffect(() => {
		if (Platform.OS === "web") {
			setClientEffectsReady(true);
		}
	}, []);

	useEffect(() => {
		const subscription = AppState.addEventListener("change", (nextAppState) => {
			if (shouldPauseMusicForAppState(nextAppState)) {
				soundManager.pauseMusic();
				soundManager.stopSfx();
			}
		});

		return () => subscription.remove();
	}, []);

	useEffect(() => {
		if (currentAppState !== MenuStateType.MULTIPLAYER) {
			setMultiplayerConnectionReady(false);
		}
	}, [currentAppState]);

	// calm songs over the boards, fast ones in the block games, a quieter level in the Siege
	const musicScene = musicSceneOf(appState);
	useEffect(() => { void soundManager.setScene(musicScene); }, [musicScene]);

	// A brand-new player skips the menu and starts in Classic with a short hint (see constants/FirstRun.ts).
	// Anything that already opened a screen, such as an invite link, wins over this.
	useEffect(() => {
		let active = true;
		void (async () => {
			if (!(await shouldRunFirstRun())) {
				if ((await lessonWaits()) && active) setFirstRunCoach(true);
				return;
			}
			if (!active) return;
			if (appState.current !== MenuStateType.MENU) return;
			track("first_run_start");
			setFirstRunCoach(true);
			appendAppState(GameModeType.Classic);
		})();
		return () => { active = false; };
		// Runs once at launch.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	// Usage statistics: which screens are opened and which game modes are started.
	useEffect(() => {
		track("screen_view", { screen: currentAppState });
		setCrashScreen(String(currentAppState));
		if ((Object.values(GameModeType) as string[]).includes(currentAppState)) {
			track("game_start", { mode: currentAppState });
		}
	}, [currentAppState]);
	const presenceModeSearch = appState?.containsGameMode();
	const presenceMultiplayerVisible = !!appState.containsState(MenuStateType.MULTIPLAYER_GAME) && !!multiplayerRoomId;
	useDiscordPresence(
		getPresenceScreen(currentAppState, !!presenceModeSearch, presenceMultiplayerVisible),
		presenceMultiplayerVisible ? multiplayerGameMode : (presenceModeSearch?.current as GameModeType | undefined),
	);

	// A font that cannot be loaded must not leave the player with an empty screen: the system face is used instead.
	if (Platform.OS !== "web" && !loaded && !fontError) return null;

	const gameModeSearch = appState?.containsGameMode();
	const gameMode = gameModeSearch ? gameModeSearch.current as GameModeType : undefined;
	const isMainMenuVisible = currentAppState === MenuStateType.MENU && !gameMode;
	const isMultiplayerMenuVisible = currentAppState === MenuStateType.MULTIPLAYER;
	const savedGameForCurrentMode = gameMode && savedGame?.gameMode === gameMode ? savedGame : undefined;

	// Once the game starts, clear the savedGame ref in index.tsx state
	// so it does not get passed to future games.
	if (gameMode && savedGame) {
		setTimeout(() => {
			setSavedGame(null);
		}, 0);
	}

	const handleContinue = () => {
		if (savedGame) {
			setAppState(savedGame.gameMode);
			setShowContinueModal(false);
		}
	};

	const handleStartOver = async () => {
		await clearActiveGame();
		setSavedGame(null);
		setShowContinueModal(false);
	};

	const handleStartGame = (roomId: string, role: 'player1' | 'player2' | 'spectator', oppName: string, mode: GameModeType, playerElo: number) => {
		setMultiplayerRoomId(roomId);
		setMultiplayerRole(role);
		setOpponentName(oppName);
		setMultiplayerGameMode(mode);
		setMultiplayerPlayerElo(playerElo);
		setAppState(MenuStateType.MULTIPLAYER_GAME);
	};
	
	const isMultiplayerGameVisible = !!appState.containsState(MenuStateType.MULTIPLAYER_GAME) && !!multiplayerRoomId;
	const isGameplayActive = gameMode !== undefined || isMultiplayerGameVisible;
	const particleConfig = getBackgroundParticleConfig(shopState.equipped.background);

	return (
		<>
		<StatusBar style="light" backgroundColor="#050510" translucent={false} />
		<Animated.View entering={FadeIn} exiting={FadeOut} style={styles.container}>
			{!covered && <AnimatedBackground isGameplayActive={isGameplayActive} />}
			{clientEffectsReady && isGameplayActive && <NightSky light={lightEffects} />}
			{clientEffectsReady && !covered && !lightEffects && <BackgroundSceneLayer backgroundId={shopState.equipped.background} accent={getShopItem(shopState.equipped.background)?.accent ?? "#FFFFFF"} isGameplayActive={isGameplayActive} />}
			{/* Decorative pieces look like extra playable pieces when they move next to the board. */}
			{clientEffectsReady && !covered && !reducedMotion && !isGameplayActive && (
				<View testID="background-pieces" pointerEvents="none" style={styles.particleLayer}>
					{[...Array(lightEffects ? Math.ceil(particleConfig.count / 2) : particleConfig.count)].map((_, i) => (
						<PieceParticle
							key={`particle${i}`}
							blockSize={particleConfig.blockSize}
							maxOpacity={particleConfig.maxOpacity}
						/>
					))}
				</View>
			)}

			{ isMainMenuVisible && <MainMenu></MainMenu> }
			<Suspense fallback={null}>
			{ gameMode === GameModeType.Siege ? <SiegeGame initialState={savedGameForCurrentMode || undefined} />
				: gameMode ? <Game gameMode={gameMode} initialState={savedGameForCurrentMode || undefined}></Game> : null }
			{ appState.containsState(MenuStateType.HIGH_SCORES) && <ScreenLayer><HighScores></HighScores></ScreenLayer>}
			{ appState.containsState(MenuStateType.ACHIEVEMENTS) && <ScreenLayer><AchievementsMenu /></ScreenLayer>}
			{ appState.containsState(MenuStateType.SHOP) && <ScreenLayer><ShopMenu /></ScreenLayer>}
			{ appState.containsState(MenuStateType.SEASON_RESULTS) && <ScreenLayer><SeasonResultsMenu /></ScreenLayer>}
			{ appState.containsState(MenuStateType.SEASON_PASS) && <ScreenLayer><SeasonPassMenu /></ScreenLayer>}
			{ appState.containsState(MenuStateType.ADMIN) && <AdminPanel />}
			
			{ isMultiplayerMenuVisible && (
				<ScreenLayer>{multiplayerConnectionReady ? (
					<MultiplayerMenu onStartGame={handleStartGame} />
				) : (
					<MultiplayerConnectionGate
						onConnected={() => setMultiplayerConnectionReady(true)}
						onBack={popAppState}
					/>
				)}</ScreenLayer>
			)}

			{ appState.containsState(MenuStateType.DAILY_CHALLENGES) && (
				<ScreenLayer><DailyChallengesMenu /></ScreenLayer>
			)}

			{ SiegeHub && appState.containsState(MenuStateType.SIEGE_CAMP) && <ScreenLayer><SiegeHub /></ScreenLayer>}

			{ KingdomGame && appState.containsState(MenuStateType.KINGDOM) && <KingdomGame />}

			{ appState.containsState(MenuStateType.MORE_GAMES) && (
				<ScreenLayer><MoreGamesMenu /></ScreenLayer>
			)}

			{ isMultiplayerGameVisible && (
				<MultiplayerGame
					roomId={multiplayerRoomId}
					myRole={multiplayerRole}
					opponentName={opponentName}
					gameMode={multiplayerGameMode}
					initialPlayerElo={multiplayerPlayerElo}
				/>
			)}

			</Suspense>
			<Suspense fallback={null}>
			{/* Options and the profile are drawn after every screen that can open them (game, More Games, Challenges,
			    Versus), or they open hidden behind it. */}
			{ appState.containsState(MenuStateType.OPTIONS) && !appState.containsState(MenuStateType.PROFILE) && !appState.containsState(MenuStateType.ADMIN) && <ScreenLayer><OptionsMenu></OptionsMenu></ScreenLayer> }
			{ appState.containsState(MenuStateType.PROFILE) && <ScreenLayer><ProfileMenu /></ScreenLayer>}
			{/* The chat opens from the friends list inside the profile, so it goes over it; a guest sent to sign in sees the profile. */}
			{ appState.containsState(MenuStateType.CHAT) && currentAppState !== MenuStateType.PROFILE && <ScreenLayer><ChatMenu /></ScreenLayer>}
			</Suspense>

			{ showContinueModal && savedGame && currentAppState === MenuStateType.MENU && (
				<ContinueGameModal
					score={savedGame.score}
					gameMode={savedGame.gameMode}
					onContinue={handleContinue}
					onStartOver={handleStartOver}
				/>
			)}

			{ CaveRewardsHost && <CaveRewardsHost />}
			<LateHostsLayer part="under" />
			<AchievementToastHost />
			<LateHostsLayer part="toast" />
			<CelebrationHost />
			<LateHostsLayer part="over" />
			<OtaUpdateHost />
			<EmailConfirmHost />
			<PasswordRecoveryHost />
			<JoinLinkHost />
			{/* last: message windows sit above every other popup */}
			<GameDialogHost />
		</Animated.View>
		</>
	);
}

const styles = StyleSheet.create({
	particleLayer: {
		...StyleSheet.absoluteFillObject,
		zIndex: 0,
		overflow: "hidden",
	},
	container: {
		flex: 1,
		width: "100%",
		height: "100%",
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "black",
	}
});
