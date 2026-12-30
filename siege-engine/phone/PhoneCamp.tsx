import React, { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { AppState, PixelRatio, View, useWindowDimensions } from "react-native";
import { useAtomValue, useStore } from "jotai";
import type CampScene from "@/components/CampScene";
import { useReducedFx } from "@/components/SkinFx";
import { CAMP_GRID_H, CAMP_GRID_W } from "@/constants/CampArt";
import { useFolkLook } from "@/constants/CampFolkStore";
import { useLanguage } from "@/constants/Localization";
import { fitView } from "../sim";
import { crestSetting } from "@/constants/Crest";
import { buttonsSetting } from "@/constants/SiegeButtons";
import { createHostSync, type FrontLink } from "./bridge";
import { flushScene, stayAtom, type CampStay } from "@/constants/CampStay";
import { farewell, pendingPurchases } from "./pending";
import { isPaid, runShopCall, serializeShop, type ShopMethod } from "./shop";
import type { DomCall, DomEnv, DomScene } from "./SiegeCampDom";

// The window of the app onto the Siege: a WebView running the web's scene (SiegeCampDom.tsx). The old scene of the phone
// covers it until the first picture is drawn, and takes its place for good if the page cannot draw.

// behind the switch as a whole: a build without the Siege does not carry the page (the bundler drops this branch)
const Page = process.env.EXPO_PUBLIC_SIEGE === "1" ? (require("./SiegeCampDom") as typeof import("./SiegeCampDom")).default : null;

// only next to the page: a profile that shows a village has no need of the audio player
const effects = Page ? (require("@/constants/Sound") as typeof import("@/constants/Sound")) : null;

/** how long the page may take to draw its first picture; a dev server has to bundle it first */
const LIMIT = __DEV__ ? 120000 : 15000;

let failed = false;
/** it was only slow: whoever opens the camp the next time gets one more try */
let late = false, tries = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => { listeners.delete(listener); };
};
const TOO_LATE = "no picture in time";
function giveUp(reason: unknown) {
	late = reason === TOO_LATE;
	console.warn("Siege page is off:", reason);
	failed = true;
	listeners.forEach((listener) => listener());
}

export function usePhoneCamp(wanted: boolean): boolean {
	useState(() => {
		if (wanted && failed && late && tries < 1) { tries++; failed = late = false; }
		return 0;
	});
	return useSyncExternalStore(subscribe, () => wanted && !!Page && !failed, () => false);
}
export const phoneCampBusy = () => pendingPurchases.busy();
export const phoneCampIdle = () => pendingPurchases.idle();
/** Everything the scenes know is in the app's own store after this: a window may go, and another may open the camp as it was left. */
export const settleCamp = async (): Promise<void> => {
	flushScene();
	await farewell.all();
};

type SceneProps = React.ComponentProps<typeof CampScene>;
type Props = SceneProps & { Plain: React.ComponentType<any> };

export function PhoneCamp({ Plain, ...props }: Props) {
	// a suspended scene (behind the full screen one) needs no page of its own, unless a purchase is still on its way
	const busy = useSyncExternalStore(pendingPurchases.subscribe, pendingPurchases.busy, pendingPurchases.busy);
	// Its own purchase, that is: one made on the full screen must not start a second page underneath, which stood the phone still
	// for a second and a half each time.
	const live = props.lively !== false;
	const [kept, keep] = useState(live);
	const paged = live || (kept && busy);
	if (kept !== paged) keep(paged);
	useWindowDimensions(); // a turned phone fits another number of pixels
	const { width, rows = CAMP_GRID_H, worldScale } = props;
	const fit = fitView(width, rows * (worldScale ?? width / CAMP_GRID_W), PixelRatio.get());
	const plain = { ...props, width: fit.width, worldScale: fit.scale, rows: fit.height / fit.scale };
	if (!paged) return <Plain {...plain} />;
	return <Window scene={props} width={fit.width} height={Math.round(fit.height)} cover={<Plain {...plain} lively={false} />} />;
}

function Window({ scene: { shop, ...scene }, width, height, cover }: { scene: SceneProps; width: number; height: number; cover: React.ReactNode }) {
	const store = useStore();
	const { language } = useLanguage();
	const quiet = useReducedFx();
	const [folk] = useFolkLook();
	const buttons = buttonsSetting.useValue();
	const crest = crestSetting.useValue();
	const volume = useAtomValue(effects!.sfxVolumeAtom), sounds = useAtomValue(effects!.sfxEnabledAtom);
	const musicVolume = useAtomValue(effects!.musicVolumeAtom), music = useAtomValue(effects!.musicEnabledAtom);
	const [ready, setReady] = useState(false);
	const [active, setActive] = useState(AppState.currentState === "active");
	const [onScreen, setOnScreen] = useState(true);
	const [link, setLink] = useState<FrontLink>();
	/** the place and the hour this page begins with */
	const [stay] = useState<CampStay | null>(() => store.get(stayAtom));
	const [flush, askFlush] = useState(0);
	const [heard, setHeard] = useState(false);
	const host = useRef<ReturnType<typeof createHostSync> | null>(null);
	const latest = useRef(shop);
	latest.current = shop;
	const box = useRef<View>(null);
	const screen = useWindowDimensions().height;

	useLayoutEffect(() => {
		const sync = createHostSync(store, setLink);
		host.current = sync;
		setLink(sync.link());
		return () => {
			sync.close();
			host.current = null;
		};
	}, [store]);

	useEffect(() => (ready ? farewell.join(askFlush) : undefined), [ready]);
	// the page goes, and its music with it
	useEffect(() => () => void effects!.soundManager.yieldMusic(false), []);
	useEffect(() => {
		const change = AppState.addEventListener("change", (state) => setActive(state === "active"));
		return () => change.remove();
	}, []);
	// a scene scrolled out of sight is not drawn: nothing tells the page, so its place is asked now and then
	useEffect(() => {
		if (!active) return;
		const look = setInterval(() => box.current?.measureInWindow((_x, y, _w, h) => {
			if (h) setOnScreen(y + h > 0 && y < screen);
		}), 500);
		return () => clearInterval(look);
	}, [active, screen]);
	useEffect(() => {
		if (ready || !active || scene.hubHidden || !onScreen) return;
		const late = setTimeout(() => giveUp(TOO_LATE), LIMIT);
		return () => clearTimeout(late);
	}, [ready, active, scene.hubHidden, onScreen]);

	const call = useCallback<DomCall>(async (kind, arg) => {
		if (kind === "front") host.current?.receive(arg as FrontLink);
		else if (kind === "hello") setHeard(true);
		else if (kind === "stay") store.set(stayAtom, arg as CampStay);
		else if (kind === "flushed") farewell.answered(arg as number);
		else if (kind === "ready") setReady(true);
		else if (kind === "duo") (require("@/constants/DuoStore") as typeof import("@/constants/DuoStore")).takeDuo(arg);
		// only the rooms of the Siege, and only for the page of the app itself
		else if (kind === "room") return /^more-games:duo:\d{6}$/.test(String(arg)) ? (require("@/constants/RoomSocket") as typeof import("@/constants/RoomSocket")).roomAddress(String(arg)) : null;
		else if (kind === "fail") giveUp(arg);
		else if (kind === "settled") pendingPurchases.end();
		else if (kind === "music") void effects!.soundManager.yieldMusic(!!arg);
		else if (kind === "shop") {
			const { method, arg: what } = arg as { method: ShopMethod; arg?: string };
			if (isPaid(method)) pendingPurchases.begin();
			return runShopCall(latest.current, method, what);
		}
		return true;
	}, [store]);

	const env: DomEnv = { language, quiet, folk, buttons, crest, sfx: sounds ? volume : 0, music: music ? musicVolume : 0, awake: active };
	const data = shop ? serializeShop(shop) : null;
	// Only the picture pauses behind another tab. env.awake controls audio suspension.
	const paused = !active || !onScreen || !!scene.hubHidden;
	// the page is told only when something differs: every render of the app would otherwise be sent across
	const message = JSON.stringify([scene, data, link, env, paused, width, height, flush, heard]);
	const page = React.useMemo(() => {
		if (!Page || !link) return null;
		return (
			<Page
				scene={scene as DomScene} shop={data} link={link} stay={stay} flush={flush} heard={heard} env={env} paused={paused} call={call}
				dom={{
					style: { width, height, backgroundColor: "#141727" },
					containerStyle: { width, height, flex: 0 },
					scrollEnabled: false, overScrollMode: "never", bounces: false,
					showsHorizontalScrollIndicator: false, showsVerticalScrollIndicator: false,
					setBuiltInZoomControls: false, setDisplayZoomControls: false, textZoom: 100,
					allowsLinkPreview: false, textInteractionEnabled: false,
					// the scene is heard from the first moment, without a tap on the page itself
					mediaPlaybackRequiresUserAction: false, allowsInlineMediaPlayback: true,
					onError: () => giveUp("the page did not load"),
					onHttpError: () => giveUp("the page did not load"),
					// the system takes the page's process away when memory is short: the old scene is safer than trying again
					onRenderProcessGone: () => giveUp("the page's process is gone"),
					onContentProcessDidTerminate: () => giveUp("the page's process is gone"),
				}}
			/>
		);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [message, call]);

	return (
		<View ref={box} collapsable={false} testID="siege-page" style={{ width, height, overflow: "hidden", backgroundColor: "#141727" }}>
			{page}
			{!ready && <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width, height }}>{cover}</View>}
		</View>
	);
}
