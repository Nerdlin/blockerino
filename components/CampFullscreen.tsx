import React, { useEffect, useRef, useState } from "react";
import { useSetAtom } from "jotai";
import { Modal, Platform, Pressable, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import CampScene from "./CampScene";
import { PixelButton, PixelIcon } from "./camp/PixelHud";
import { MyCrest } from "./camp/CrestEditor";
import { PauseMenu } from "./camp/PauseMenu";
import { phoneCampBusy, phoneCampIdle, settleCamp } from "@/siege-engine/phone/PhoneCamp";
import { useLanguage } from "@/constants/Localization";
import type { BuildingId, CampStyles } from "@/constants/Camp";
import type { DuoSave } from "@/constants/DuoSession";
import { finishLeaving, leaveDuo, loadDuo } from "@/constants/DuoStore";
import type { DuoEntry } from "./camp/CoopScene";
import { defaultHero, type HeroWear } from "@/constants/CampHero";
import { COVER_MS, screenCoveredAtom } from "@/constants/ScreenCover";
import { stagePlan } from "@/constants/StagePlan";
import { lieDown, standUp, systemTurns } from "@/constants/ScreenTurn";

type Props = { shop?: React.ComponentProps<typeof CampScene>["shop"]; onVisibility?: (open: boolean) => void; levels: Record<BuildingId, number>; earned: number; styles?: CampStyles; hero?: HeroWear; /** gets the way to open it, for a button that stands somewhere else */ opener?: React.MutableRefObject<(() => void) | null> };

/** ms the system has to turn the screen; if it will not (a split window, a large tablet), the camp opens as it is */
const TURN_MS = 1200;
/** ms the system needs to take its bars away */
const BARS_MS = 90;
const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

/** Fingers on glass: big buttons under both thumbs. */
const touch = () => Platform.OS !== "web" || (typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches);
/** A phone's browser gives its bars away for the scene; where it may not, nothing happens. */
function browserFullscreen(on: boolean) {
	if (Platform.OS !== "web" || typeof document === "undefined" || !touch()) return;
	try {
		if (on) void document.documentElement.requestFullscreen?.({ navigationUI: "hide" })?.catch(() => undefined);
		else if (document.fullscreenElement) void document.exitFullscreen?.()?.catch(() => undefined);
	} catch {}
}

/**
 * A small button for the corner of a camp scene: it opens the camp full screen, to look at the village in peace. Put it
 * inside a positioned parent; it sits in the top left. The same piece serves your own camp and another player's.
 */
export default function CampFullscreen({ levels, earned, styles: looks, hero, shop, onVisibility, opener }: Props) {
	const { t } = useLanguage();
	const [open, show] = useState(false);
	const [paused, pause] = useState(false);
	const [coop, ride] = useState<DuoEntry>();
	/** the village for two this device knows; the scene writes it, so it is read again with every menu */
	const [duo, setDuo] = useState<DuoSave | null>(null);
	useEffect(() => { if (paused) void loadDuo().then(setDuo); }, [paused]);
	useEffect(() => { if (open) finishLeaving(); }, [open]);
	// from the hub the shield leads straight to the coat of arms: the camp opens paused behind it
	const [arms, setArms] = useState(false);
	const cover = useSetAtom(screenCoveredAtom);
	useEffect(() => {
		if (!open) return;
		const timer = setTimeout(() => cover(true), COVER_MS);
		return () => { clearTimeout(timer); cover(false); };
	}, [open, cover]);
	const insets = React.useContext(SafeAreaInsetsContext) ?? NO_INSETS;
	const apply = (value: boolean, crest: boolean) => { setArms(crest); pause(crest); show(value); ride(undefined); browserFullscreen(value); onVisibility?.(value); };
	// The small window and this one are two scenes, on a phone even two pages. Whichever goes tells all it knows first, and the
	// other opens the very same camp. A purchase that is still on its way is waited for as well.
	const moving = useRef(false);
	const [box, setBox] = useState<{ width: number; height: number } | null>(null);
	const tall = useRef(true);
	// The screen lies down with the camp and stands up before the camp goes, so no other screen is ever seen on its side.
	const [settled, settle] = useState(!systemTurns);
	useEffect(() => {
		if (!open || !systemTurns) return;
		void lieDown();
		const timer = setTimeout(() => settle(true), TURN_MS);
		return () => { clearTimeout(timer); settle(false); void standUp(); };
	}, [open]);
	const [leaving, leave] = useState(false);
	// Android's window of the modal takes the bars over as they are when it appears: they have to be gone by then
	const [bare, strip] = useState(false);
	const upright = async () => {
		if (!systemTurns) return;
		leave(true);
		await standUp();
		for (let waited = 0; !tall.current && waited < TURN_MS; waited += 40) await new Promise(done => setTimeout(done, 40));
	};
	const setOpen = async (value: boolean, crest = false) => {
		if (moving.current) return;
		moving.current = true;
		try {
			if (!value && phoneCampBusy()) await phoneCampIdle();
			if (value && Platform.OS === "android") { strip(true); await new Promise(done => setTimeout(done, BARS_MS)); }
			await settleCamp();
			if (!value) await upright();
		} finally {
			moving.current = false;
			apply(value, crest);
			leave(false);
			if (!value) strip(false);
		}
	};
	useEffect(() => {
		if (opener) opener.current = () => void setOpen(true);
	});
	const screen = useWindowDimensions();
	// the window the system really gives: with or without its bars
	const measure = (e: LayoutChangeEvent) => { const { width, height } = e.nativeEvent.layout; tall.current = height > width; setBox(old => old?.width === width && old.height === height ? old : { width, height }); };
	const { width, height } = box ?? screen;
	const plan = stagePlan(width, height, systemTurns);
	const pad = touch() && plan.w > plan.h;
	// while the screen turns there is only the dark
	const shown = !leaving && (settled || !plan.tall);
	// lying on its side, the phone's camera looks out of the left edge
	const edge = plan.turned ? { top: 12, left: 14 + insets.top } : { top: 12 + insets.top, left: 14 + insets.left };
	return (
		<>
			<PixelButton testID="camp-fullscreen-open" icon="expand" label={t("camp.fullscreen")} size={28} onPress={() => void setOpen(true)} style={styles.open} />
			{!!shop && <Pressable testID="camp-crest-open" accessibilityRole="button" accessibilityLabel={t("camp.pause.crest")} hitSlop={6} onPress={() => void setOpen(true, true)} style={styles.crest}><MyCrest px={1.5} /></Pressable>}
			{(open || bare) && Platform.OS !== "web" && <StatusBar hidden />}
			<Modal visible={open} transparent={false} animationType="fade" onRequestClose={() => { setArms(false); pause(value => !value); }} statusBarTranslucent navigationBarTranslucent>
				<View style={styles.stage} testID="camp-fullscreen" onLayout={measure}>
					{shown && <View style={[styles.middle, plan.turned ? { position: "absolute", width: plan.w, height: plan.h, left: (width - plan.w) / 2, top: (height - plan.h) / 2, transform: [{ rotate: "90deg" }] } : StyleSheet.absoluteFill]}>
						<CampScene levels={levels} earned={earned} styles={looks} width={plan.width} worldScale={plan.scale} rows={plan.h / plan.scale} hero={hero ?? defaultHero()} wide shop={shop} pad={pad} held={paused} coop={coop} />
						{paused ? <PauseMenu arms={arms} coop={coop} duo={duo} ride={shop ? (entry) => { void settleCamp().then(() => { ride(entry); pause(false); }); } : undefined}
							abandon={() => { ride(undefined); void leaveDuo().then(() => setDuo(null)); }} resume={() => { setArms(false); pause(false); }} leave={() => void setOpen(false)} />
							: <Pressable testID="camp-fullscreen-close" accessibilityRole="button" accessibilityLabel={t("camp.fullscreenClose")} hitSlop={10} onPress={() => pause(true)} style={[styles.close, edge]}>
								{({ pressed }) => <View style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", opacity: pressed ? 1 : .42 }}><PixelIcon name="close" size={27} /></View>}
							</Pressable>}
					</View>}
				</View>
			</Modal>
		</>
	);
}

const styles = StyleSheet.create({
	open: { position: "absolute", top: 6, left: 6, zIndex: 5 },
	crest: { position: "absolute", top: 0, left: 42, width: 40, height: 40, alignItems: "center", justifyContent: "center", zIndex: 5 },
	stage: { flex: 1, backgroundColor: "#000000" },
	middle: { alignItems: "center", justifyContent: "center" },
	close: { position: "absolute" },
});
