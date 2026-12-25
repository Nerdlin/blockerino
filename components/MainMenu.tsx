import { useEffect, useState } from "react";
import { chatRoomsAtom, unreadCounts, unreadLabel } from "@/constants/ChatInbox";
import FadeInView from "./FadeInView";
import { Image, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { ZoomIn, BounceInUp, Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { MenuStateType, useSetAppState } from "@/hooks/useAppState";
import { cssColors } from "@/constants/Color";
import { buzz } from "@/constants/Haptic";
import { GameModeType } from '@/hooks/useAppState';
import { loadCamp, viewAtom } from "@/constants/CampStore";
import { shopStateAtom } from "@/constants/Shop";
import { dailyRewardOpenAtom, dailyRewardStatusAtom } from "@/constants/DailyReward";
import StreakFlame from "./StreakFlame";
import { useStillMotion } from "./PixelLoop";
import UiIcon from "@/components/UiIcon";
import { useAtomValue, useSetAtom } from "jotai";
import { shouldCheckConnectionBeforeStart } from "@/constants/GameStart";
import PixelIcon from "./PixelIcon";
import PixelAnim from "./PixelAnim";
import { useLanguage } from "@/constants/Localization";
import { getDailyQuests, subscribeToDailyQuests } from "@/constants/DailyQuests";
import { useAccountIdentity } from "@/hooks/useAccountIdentity";
import AndroidPlayBanner from "./AndroidPlayBanner";
import { SIEGE_ENABLED } from "@/constants/SiegeFlag";
import WinterEventCard from "./WinterEventCard";
import { fitMainMenu } from "@/constants/MenuFit";
import SnowOverlay from "./SnowOverlay";
import { isNewcomer } from "@/constants/FirstRun";
import { isWinterEventActive } from "@/constants/WinterEvent";
import { badgeLabel, badgeTotal, useProfileBadge } from "@/constants/ProfileBadge";
import { claimableTiers, useSeasonPass } from "@/constants/SeasonPass";
import { useOnlineStatus } from "@/constants/NetworkStatus";
import { offlineBadgeKey } from "@/constants/OfflineMessages";

const CHAOS_VIOLET = "#7C3AED";

// Big web screens get the logo and buttons scaled up as one block; phones and native stay at 1.
export function getMainMenuScale(width: number, height: number): number {
	if (Platform.OS !== "web") return 1;
	const scale = Math.min((width * 0.8) / 420, (height * 0.85) / 640, 2);
	return scale > 1.05 ? Math.round(scale * 100) / 100 : 1;
}

export default function MainMenu() {
	const { language, t } = useLanguage();
	const { badge: profileBadge } = useProfileBadge();
	const [ , appendAppState ] = useSetAppState();
	const { width, height } = useWindowDimensions();
	const isRussian = language === "ru";
	const quietLabelWidth = (Math.min(width * 0.8, 420) - 20) / 3 - 15;
	// The longest labels in Pixelify Sans and Silkscreen take about 6 and 8 em respectively.
	const quietSize = Math.max(10, Math.min(isRussian ? 14 : 13, Math.floor(quietLabelWidth / (isRussian ? 6 : 8))));
	const [columnHeight, setColumnHeight] = useState(0);
	const menuScale = fitMainMenu(getMainMenuScale(width, height), width, height, columnHeight);
	const isShortScreen = height < 700;
	const chatInTopRow = isShortScreen && width < 700;
	const shopBalance = useAtomValue(shopStateAtom).balance;
	const village = useAtomValue(viewAtom);
	const [boosted, setBoosted] = useState(false);
	useEffect(() => {
		if (!SIEGE_ENABLED) return;
		let alive = true;
		let timer: ReturnType<typeof setTimeout> | undefined;
		void loadCamp().then(camp => {
			if (!alive) return;
			const remaining = (camp.caveUntil ?? 0) - Date.now();
			setBoosted(remaining > 0);
			if (remaining > 0) timer = setTimeout(() => setBoosted(false), Math.min(604800000, remaining));
		});
		return () => { alive = false; if (timer) clearTimeout(timer); };
	}, [village]);
	const streakStatus = useAtomValue(dailyRewardStatusAtom);
	const setDailyRewardOpen = useSetAtom(dailyRewardOpenAtom);
	const { signedIn } = useAccountIdentity();
	const { online } = useOnlineStatus();
	const offlineKey = offlineBadgeKey(online);
	// a green dot on the pass button while a tier waits to be claimed
	const { pass: seasonPass } = useSeasonPass();
	const passReady = signedIn && claimableTiers(seasonPass).length > 0;

	// Messages from friends, groups and the guild that wait to be read (kept fresh by ChatToastHost).
	const chatUnread = unreadCounts(useAtomValue(chatRoomsAtom), null).total;

	// A green dot on the medal while finished daily quests wait to be collected.
	const [questReady, setQuestReady] = useState(false);
	useEffect(() => {
		let active = true;
		const refresh = () => void getDailyQuests().then((view) => {
			if (active) setQuestReady(view.claimableIds.length > 0);
		});
		refresh();
		const unsubscribe = subscribeToDailyQuests(refresh);
		return () => {
			active = false;
			unsubscribe();
		};
	}, []);

	const startSoloMode = (mode: GameModeType) => {
		if (shouldCheckConnectionBeforeStart(mode)) {
			return;
		}
		appendAppState(mode);
	};
	
	// a newcomer who came back to the menu without finishing a game: which of the buttons is the first one
	const [newcomer, setNewcomer] = useState(false);
	useEffect(() => {
		let alive = true;
		void isNewcomer().then((value) => alive && setNewcomer(value));
		return () => { alive = false; };
	}, []);

	const profileCount = badgeTotal(profileBadge);
	const open = (screen: MenuStateType) => {
		buzz("tap");
		appendAppState(screen);
	};
	const openReward = () => {
		buzz("tap");
		setDailyRewardOpen(true);
	};

	return <View style={styles.container}>

		<Pressable
			onPress={() => open(MenuStateType.SHOP)}
			style={({ pressed }) => [styles.shopButton, pressed && styles.chipPressed]}
		>
			<Text style={styles.shopButtonText}>{t("mainmenu.shop")}</Text>
			<Text style={styles.shopBalanceText}>{shopBalance}{boosted ? "  ×2" : ""}</Text>
		</Pressable>

		<Pressable
			onPress={() => open(MenuStateType.CHAT)}
			style={({ pressed }) => [styles.chatButton, chatInTopRow && styles.chatButtonShort, pressed && styles.chipPressed]}
			accessibilityRole="button"
			accessibilityLabel={t("chat.menuButton")}
		>
			{chatUnread > 0 ? <PixelAnim name="chatSignal" size={20} /> : <UiIcon name="chat" size={18} />}
			{!chatInTopRow && <Text style={styles.chatButtonText}>{t("chat.menuButton")}</Text>}
			{chatUnread > 0 && <View style={styles.countBadge}><Text style={styles.countText}>{unreadLabel(chatUnread)}</Text></View>}
		</Pressable>

		{streakStatus ? (
			<Pressable onPress={openReward} style={({ pressed }) => [styles.streakButton, pressed && styles.chipPressed]}>
				<StreakFlame size={18} dimmed={streakStatus.streak === 0} />
				<Text style={[styles.streakText, streakStatus.claimedToday ? styles.streakDone : styles.streakPending]}>{streakStatus.streak}</Text>
			</Pressable>
		) : signedIn && offlineKey ? (
			// the reward cannot be fetched without a network: keep the chip, say why when it is tapped
			<Pressable onPress={openReward} style={({ pressed }) => [styles.streakButton, pressed && styles.chipPressed]} accessibilityLabel={t("offline.dailyChip")}>
				<StreakFlame size={18} dimmed />
				<Text style={[styles.streakText, styles.streakPending]}>?</Text>
			</Pressable>
		) : null}

		{offlineKey && (
			<View style={styles.offlineBadge} accessibilityRole="alert">
				<Text style={styles.offlineBadgeTitle}>● {t(offlineKey)}</Text>
				<Text style={styles.offlineBadgeHint}>{t("offline.hint")}</Text>
			</View>
		)}

		<Pressable
			onPress={() => open(MenuStateType.PROFILE)}
			style={({ pressed }) => [styles.profileButton, pressed && styles.chipPressed]}
			accessibilityLabel={t("mainmenu.profile")}
		>
			<UiIcon name="people" size={27} />
			{profileCount > 0 && (
				<Animated.View entering={ZoomIn.springify().damping(14)} style={styles.countBadge}>
					<Text style={styles.countText}>{badgeLabel(profileCount)}</Text>
				</Animated.View>
			)}
		</Pressable>

		<Pressable
			onPress={() => open(MenuStateType.ACHIEVEMENTS)}
			style={({ pressed }) => [styles.achievementsButton, pressed && styles.chipPressed]}
			accessibilityLabel={t("ach.header")}
		>
			<PixelIcon name="medal" size={27} color="#F0AF0C" secondaryColor="#FFFFFF" />
			{questReady && signedIn && <View style={styles.badgeDot} />}
		</Pressable>
		{/* a tap on the word opens the screen as well */}
		<Text onPress={() => appendAppState(MenuStateType.PROFILE)} numberOfLines={1} style={[styles.iconCaption, { right: 70 }]}>{t("mainmenu.profileCaption")}</Text>
		<Text onPress={() => appendAppState(MenuStateType.ACHIEVEMENTS)} numberOfLines={1} style={[styles.iconCaption, { right: 16 }]}>{t("mainmenu.awardsCaption")}</Text>

		{isWinterEventActive() && <SnowOverlay />}
		<Image source={require("../assets/images/icon.png")} style={styles.cornerLogo} accessibilityLabel="Blockerino" />
		<View
			onLayout={(event) => setColumnHeight(Math.round(event.nativeEvent.layout.height))}
			style={[{ width: '100%', alignItems: 'center' }, menuScale !== 1 && { transform: [{ scale: menuScale }] }]}
		>
		<Animated.Text entering={BounceInUp.duration(800)} style={[styles.logo, isShortScreen && { fontSize: 32, marginBottom: 16 }]}>
			blockerino
		</Animated.Text>

		<MainButton
			onClick={() => {
				startSoloMode(GameModeType.Classic);
			}}
			backgroundColor={cssColors.brightNiceRed}
			title={t("mainmenu.classicTitle")}
			flavorText={t("mainmenu.classicFlavor")}
			tag={newcomer ? t("mainmenu.startHere") : undefined}
			idleBounce={true}
		/>
		<MainButton
			onClick={() => {
				startSoloMode(GameModeType.Chaos);
			}}
			backgroundColor={CHAOS_VIOLET}
			title={t("mainmenu.chaosTitle")}
			flavorText={t("mainmenu.chaosFlavor")}
			style={{ borderWidth: 2, borderColor: "#A78BFA" }}
			textStyle={{ color: "white" }}
			idleBounceRotate={true}
		/>
		<MainButton
			onClick={() => {
				appendAppState(MenuStateType.MULTIPLAYER);
			}}
			backgroundColor={cssColors.versusBlue}
			title={t("mainmenu.versusTitle")}
			flavorText={t("mainmenu.versusFlavor")}
		/>
		{SIEGE_ENABLED && <MainButton
			onClick={() => appendAppState(MenuStateType.SIEGE_CAMP)}
			backgroundColor="#1E9E57"
			title={t("mainmenu.siegeTitle")}
			flavorText={t("mainmenu.siegeFlavor")}
			style={{ borderWidth: 2, borderColor: "#7BE3A5" }}
			textStyle={{ color: "white" }}
		/>}
		<FadeInView index={4} delay={250} style={{ width: "100%", alignItems: "center" }}>
		<View style={[styles.rowWrap, isShortScreen && { marginBottom: 8 }]}>
			<MainTile
				title={t("mainmenu.challengesTitle")}
				note={t("mainmenu.challengesFlavor")}
				color="#FFD700"
				onClick={() => appendAppState(MenuStateType.DAILY_CHALLENGES)}
			/>
			<MainTile
				title={t("mainmenu.moreGamesTitle")}
				note={t("mainmenu.moreGamesFlavor")}
				color="#38BDF8"
				onClick={() => appendAppState(MenuStateType.MORE_GAMES)}
			/>
		</View>
		</FadeInView>
		<FadeInView index={5} delay={250} style={{ width: "100%", alignItems: "center" }}>
		<View style={[styles.rowWrap, styles.quietRow]}>
			<QuietButton title={t("mainmenu.highScoresTitle")} size={quietSize} short={isShortScreen} onClick={() => appendAppState(MenuStateType.HIGH_SCORES)} />
			<QuietButton title={t("pass.menuButton")} size={quietSize} short={isShortScreen} onClick={() => appendAppState(MenuStateType.SEASON_PASS)} dot={passReady} />
			<QuietButton title={t("mainmenu.optionsTitle")} size={quietSize} short={isShortScreen} onClick={() => appendAppState(MenuStateType.OPTIONS)} />
		</View>
		<WinterEventCard />
		<AndroidPlayBanner />
		</FadeInView>
		</View>
	</View>
}

// Secondary destinations share a row: a dark tile with a coloured outline, so the three game modes above stay the
// loudest thing on the screen.
function MainTile({ title, note, color, onClick }: { title: string; note: string; color: string; onClick: () => void }) {
	const { height } = useWindowDimensions();
	return (
		<Pressable
			onPress={() => { buzz("tap"); onClick(); }}
			style={({ pressed }) => [
				styles.tile,
				{ borderColor: color, backgroundColor: "#1C1626" }, // opaque: falling pieces must not show through
				height < 700 && { height: 44 },
				pressed && { opacity: 0.7 },
			]}
		>
			<Text style={[styles.tileText, { color }]} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
			{/* what is behind the door, for someone who has not opened it yet */}
			<Text style={styles.tileNote} numberOfLines={1} adjustsFontSizeToFit>{note}</Text>
		</Pressable>
	);
}

function QuietButton({ title, onClick, dot, size, short }: { title: string; onClick: () => void; dot?: boolean; size: number; short: boolean }) {
	return (
		<Pressable
			accessibilityRole="button"
			onPress={() => { buzz("tap"); onClick(); }}
			style={({ pressed }) => [styles.quietButton, short && { minHeight: 36 }, pressed && { opacity: 0.7 }]}
		>
			<Text style={[styles.quietText, { fontSize: size }]}>{title}</Text>
			{dot && <View style={styles.badgeDot} />}
		</Pressable>
	);
}

function MainButton({
	style,
	textStyle,
	backgroundColor,
	title,
	flavorText,
	tag,
	idleBounce,
	idleBounceRotate,
	onClick,
}: {
	style?: any;
	textStyle?: any;
	backgroundColor: string;
	title: string;
	flavorText?: string;
	/** A small mark on the button's upper edge. */
	tag?: string;
	idleBounce?: boolean;
	idleBounceRotate?: boolean;
	onClick?: () => void;
}) {
	const scale = useSharedValue(1);
	const idleAnimTranslateY = useSharedValue(0);
	const hoverAnimTranslateY = useSharedValue(0);
	const translateY = useDerivedValue(() => {
		return idleAnimTranslateY.value + hoverAnimTranslateY.value; 
	});
	const rotationDeg = useSharedValue(0);
	const { height } = useWindowDimensions();
	const isShortScreen = height < 700;
	const reduced = useStillMotion();
	const allowIdleMotion = !reduced && height >= 760;

	const animatedStyle = useAnimatedStyle(() => {
		return {
			transform: [
				{ translateY: translateY.value },
				{ rotate: `${rotationDeg.value}deg` },
				{ scale: scale.value }
			]
		};
	});

	useEffect(() => {
		const idleBounceTotalTime = 3700;
		if (!allowIdleMotion) {
			idleAnimTranslateY.value = 0;
			rotationDeg.value = 0;
			return;
		}

		if (idleBounce) {
			idleAnimTranslateY.value = withRepeat(
				withSequence(
					withDelay(2500, withTiming(-8, { duration: 200 })),
					withTiming(0, { duration: 1000, easing: Easing.bounce }),
				),
				1000,
			);
		} else if (idleBounceRotate) {
			const amplitude = 2.5;
			const steps = 5;
			const stepDuration = 160;
			const anims = [];
			for (let i = 0; i < steps; i++) {
				let deg;
				if (i === steps - 1) {
					deg = 0;
				} else {
					deg = i % 2 === 0 ? -amplitude : amplitude;
				}
				anims.push(
					withTiming(deg, { duration: stepDuration, easing: Easing.inOut(Easing.sin) }),
				);
			}

			rotationDeg.value = withRepeat(
				withDelay(
					idleBounceTotalTime - stepDuration * steps,
					withSequence(...anims),
				),
				1000,
			);
		}
	}, [allowIdleMotion, idleAnimTranslateY, idleBounce, idleBounceRotate, rotationDeg]);

	const onPress = () => {
		buzz("tap");
		if (!reduced) scale.value = withSequence(withTiming(0.96, { duration: 80 }), withTiming(1, { duration: 120 }));
		if (onClick)
			onClick();
	}
	
	const onHoverIn = () => {
		if (!reduced) hoverAnimTranslateY.value = withSpring(-3, {duration: 400});
	}
	
	const onHoverOut = () => {
		hoverAnimTranslateY.value = withSpring(0, {duration: 400});
	}
	
	return (
		<Pressable 
			style={[
				styles.buttonPressable,
				isShortScreen && { height: 44, marginBottom: 8 }
			]} 
			onPress={onPress} 
			onHoverIn={onHoverIn} 
			onHoverOut={onHoverOut}
		>
			<Animated.View
				key={title}
				style={[
					styles.button,
					{ backgroundColor },
					animatedStyle,
					style ? style : {},
				]}
			>
				<Text style={[
					styles.buttonText, 
					textStyle ? textStyle : {},
					isShortScreen && { fontSize: 18 }
				]}>
					{title}
				</Text>
				{flavorText && (
					<Text style={[
						styles.buttonFlavorText, 
						textStyle ? textStyle : {},
						isShortScreen && { fontSize: 10 }
					]}>
						{flavorText}
					</Text>
				)}
				{tag && <View style={styles.startTag}><Text style={styles.startTagText} numberOfLines={1}>{tag}</Text></View>}
			</Animated.View>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		width: '100%',
		height: '100%',
		zIndex: 1,
	},
	cornerLogo: {
		position: "absolute",
		bottom: 12,
		left: 12,
		width: 56,
		height: 56,
		borderRadius: 10,
	},
	logo: {
		fontFamily: "Silkscreen",
		fontSize: 40,
		color: "#FFF",
		marginBottom: 28,
		textAlign: "center",
	},
	button: {
		width: "100%",
		height: "100%",
		justifyContent: "center",
		alignItems: "center",
		marginBottom: 14,
		borderRadius: 8,
		borderWidth: 2
	},
	startTag: {
		position: "absolute",
		top: -18,
		right: 10,
		height: 20,
		paddingHorizontal: 8,
		justifyContent: "center",
		backgroundColor: "#FFD700",
		borderWidth: 2,
		borderColor: "#1C1626",
	},
	startTagText: { fontFamily: "Silkscreen", fontSize: 11, color: "#1C1626" },
	/** The small buttons of the corners give under the finger. */
	chipPressed: { opacity: 0.75, transform: [{ scale: 0.94 }] },
	buttonPressable: {
		width: "80%",
		height: 56,
		justifyContent: "center",
		alignItems: "center",
		marginBottom: 14,
		borderRadius: 10,
		maxWidth: 420
	},
	buttonText: {
		fontFamily: "Silkscreen",
		fontSize: 24,
		color: "black",
		textAlign: 'center'
	},
	buttonFlavorText: {
		fontFamily: "Silkscreen",
		fontSize: 14,
		color: "rgb(30, 30, 30)",
		textAlign: 'center'
	},
	footer: {
		fontFamily: "Silkscreen",
		fontSize: 16,
		color: "#555",
		position: "absolute",
		bottom: 20,
	},
	countBadge: {
		position: "absolute",
		top: -7,
		right: -7,
		minWidth: 22,
		height: 22,
		paddingHorizontal: 4,
		borderRadius: 11,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#EF4444",
		borderWidth: 2,
		borderColor: "#141414",
	},
	countText: {
		fontFamily: "SilkscreenBold",
		fontSize: 11,
		color: "#FFFFFF",
	},
	badgeDot: {
		position: "absolute",
		top: -4,
		right: -4,
		width: 12,
		height: 12,
		borderRadius: 6,
		backgroundColor: "#22C55E",
		borderWidth: 2,
		borderColor: "#141414",
	},
	achievementsButton: {
		position: "absolute",
		top: 24,
		right: 24,
		width: 46,
		height: 46,
		borderRadius: 12,
		backgroundColor: "#141414",
		borderWidth: 2,
		borderColor: "rgba(255, 255, 255, 0.22)",
		justifyContent: "center",
		alignItems: "center",
		zIndex: 20,
	},
	profileButton: {
		position: "absolute",
		top: 24,
		right: 78,
		width: 46,
		height: 46,
		borderRadius: 12,
		backgroundColor: "#141414",
		borderWidth: 2,
		borderColor: "rgba(255, 255, 255, 0.22)",
		justifyContent: "center",
		alignItems: "center",
		zIndex: 20,
	},
	rowWrap: {
		width: "80%",
		maxWidth: 420,
		flexDirection: "row",
		gap: 10,
		marginBottom: 14,
	},
	quietRow: {
		marginTop: 4,
	},
	tile: {
		flex: 1,
		height: 52,
		borderRadius: 8,
		borderWidth: 2,
		justifyContent: "center",
		alignItems: "center",
		paddingHorizontal: 6,
	},
	tileText: {
		fontFamily: "Silkscreen",
		fontSize: 15,
		textAlign: "center",
	},
	tileNote: {
		fontFamily: "Silkscreen",
		fontSize: 8,
		color: "rgba(255, 255, 255, 0.6)",
		textAlign: "center",
	},
	quietButton: {
		flex: 1,
		minWidth: 0,
		minHeight: 38,
		borderRadius: 8,
		borderWidth: 1.5,
		borderColor: "rgba(255, 255, 255, 0.28)",
		backgroundColor: "#120C1C",
		justifyContent: "center",
		alignItems: "center",
		paddingHorizontal: 6,
	},
	quietText: {
		fontFamily: "Silkscreen",
		color: "rgba(255, 255, 255, 0.72)",
		textAlign: "center",
	},
	iconCaption: {
		position: "absolute",
		top: 74,
		width: 62,
		fontFamily: "Silkscreen",
		fontSize: 9,
		color: "rgba(255, 255, 255, 0.72)",
		textAlign: "center",
		zIndex: 20,
	},
	achievementsIcon: {
		fontFamily: "SilkscreenBold",
		fontSize: 12,
		color: "#F0AF0C",
		textAlign: "center",
	},
	shopButton: {
		position: "absolute",
		top: 24,
		left: 24,
		minWidth: 76,
		height: 46,
		borderRadius: 12,
		backgroundColor: "#141414",
		borderWidth: 2,
		borderColor: "rgba(255, 255, 255, 0.22)",
		justifyContent: "center",
		alignItems: "center",
		zIndex: 20,
		paddingHorizontal: 8,
	},
	chatButton: {
		position: "absolute",
		top: 78,
		left: 24,
		minWidth: 76,
		height: 38,
		borderRadius: 12,
		backgroundColor: "#141414",
		borderWidth: 2,
		borderColor: "rgba(255, 255, 255, 0.22)",
		flexDirection: "row",
		gap: 6,
		justifyContent: "center",
		alignItems: "center",
		zIndex: 20,
		paddingHorizontal: 8,
	},
	// A low narrow screen has no room under the shop (the logo is there): an icon in the top row.
	chatButtonShort: {
		top: 24,
		left: 176,
		minWidth: 0,
		width: 46,
		height: 46,
	},
	chatButtonText: {
		fontFamily: "Silkscreen",
		fontSize: 12,
		color: "white",
	},
	streakButton: {
		position: "absolute",
		top: 24,
		left: 110,
		minWidth: 56,
		height: 46,
		borderRadius: 12,
		backgroundColor: "#141414",
		borderWidth: 2,
		borderColor: "rgba(255, 255, 255, 0.22)",
		justifyContent: "center",
		alignItems: "center",
		zIndex: 20,
		paddingHorizontal: 8,
	},
	offlineBadge: {
		position: "absolute",
		bottom: 110,
		left: 16,
		right: 16,
		borderRadius: 10,
		backgroundColor: "rgba(20, 20, 20, 0.92)",
		borderWidth: 1,
		borderColor: "rgba(255, 107, 107, 0.7)",
		paddingVertical: 6,
		paddingHorizontal: 10,
		zIndex: 20,
	},
	offlineBadgeTitle: {
		fontFamily: "Silkscreen",
		fontSize: 12,
		color: "#FF6B6B",
	},
	offlineBadgeHint: {
		fontFamily: "Silkscreen",
		fontSize: 9,
		lineHeight: 13,
		color: "rgba(255, 255, 255, 0.75)",
		marginTop: 2,
	},
	streakText: {
		fontFamily: "Silkscreen",
		fontSize: 12,
		textAlign: "center",
	},
	streakDone: {
		color: "#F0AF0C",
	},
	streakPending: {
		color: "#FF6B6B",
	},
	shopButtonText: {
		fontFamily: "Silkscreen",
		fontSize: 12,
		color: "white",
		textAlign: "center",
	},
	shopBalanceText: {
		fontFamily: "Silkscreen",
		fontSize: 10,
		color: "#F0AF0C",
		textAlign: "center",
	},
});
