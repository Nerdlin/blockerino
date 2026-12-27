import { campNow, setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import type { Season } from "@/siege-engine/scenery";
import { goodsOf, merchantHere, merchantTravels, type Front } from "@/constants/CampFront";
import { MERCHANT_X } from "@/constants/MerchantWood";
import { TRADE_X } from "@/constants/CampLayout";
import type { PeopleSheet } from "@/constants/CampPeople";
import { emitFx } from "@/siege-engine/fx";
import { GRID, GRID_CELL } from "@/constants/GridArt";
import { GRID_FOLK } from "@/constants/GridFolk";
import { siegeTag } from "@/siege-engine/tag";
import { GROUND, SheetView, styles } from "./parts";
import { CoinDrop } from "./drops";
import { useWalk } from "./people";
import { Spot } from "./Spot";

/** Cells a second of the donkey: an old man at a walk, he never hurries, and still he is home before dusk. How long he waits by the fire for the coin of tomorrow. */
export const PACE = 3.2;
/** cells he covers from one picture of his walk to the next */
const STEP = .29;
const WAIT_MS = 11000, SET_OUT_MS = 900;
/** the middle of the cart, of the donkey in its shafts and of the man who leads it, cells from the cart (scripts/npc_sheets.py) */
const sheetOf = (src: PeopleSheet["src"], w: number, h: number, ppc: number): PeopleSheet => ({ src, frames: 8, w, h, ppc });
const TRAIN = [
	{ id: "cart", at: 0, sheet: GRID.cart ? { ...GRID.cart, ppc: GRID_CELL } : sheetOf(require("../../assets/camp/merchant-cart.png"), 112, 84, 23) },
	{ id: "donkey", at: 3.3, sheet: GRID.donkey ? { ...GRID.donkey, ppc: GRID_CELL } : sheetOf(require("../../assets/camp/merchant-donkey.png"), 92, 80, 23) },
	{ id: "man", at: 6.6, sheet: GRID_FOLK.merchant! },
];

/**
 * The merchant of the first two islands. Every morning he comes from his camp in the western wood to the fire of the village,
 * pours out what the coin of yesterday has become, waits a while for the next one and goes home. `pour` is told when he has
 * emptied the cart. The camp and he are gone for good once the trees around it are cut (constants/MerchantWood.ts).
 */
export function Merchant({ front, day, season, pour, present, ...drops }: Omit<React.ComponentProps<typeof CoinDrop>, "x"> & {
	front: Front; /** he travels by daylight only */ day: boolean; season: Season; pour?: () => void; /** he stands by the fire, or has left it */ present?: (here: boolean) => void;
}) {
	const { scale, quiet } = drops;
	const today = front.days ?? 0;
	const due = front.traded !== today;
	const [stop, setStop] = React.useState<"camp" | "fire">("camp");
	const [heap, setHeap] = React.useState<{ id: number; n: number }>();
	const x = useSharedValue(MERCHANT_X);
	const here = merchantHere(front), travels = merchantTravels(front);
	useEffect(() => {
		if (!day || !travels) { setStop("camp"); return; }
		if (!due) return;
		const go = setTimeout(() => setStop("fire"), quiet ? 0 : SET_OUT_MS);
		return () => clearTimeout(go);
	}, [day, travels, due, today, quiet]);
	// paid, or nobody came: home again
	const paid = front.trade === today;
	const [waits, setWaits] = React.useState(false);
	useEffect(() => {
		if (!waits) return;
		const home = setTimeout(() => { setWaits(false); setStop("camp"); }, paid ? 1300 : WAIT_MS);
		return () => clearTimeout(home);
	}, [waits, paid]);
	const tell = React.useRef(present);
	tell.current = present;
	useEffect(() => { tell.current?.(waits); }, [waits]);
	const { moving, dir } = useWalk(x, { to: stop === "fire" ? TRADE_X : MERCHANT_X, speed: PACE, quiet, onArrive: () => {
		if (stop !== "fire") return;
		const n = goodsOf(front);
		if (n) { setHeap({ id: campNow(), n }); emitFx({ t: "chest", x: TRADE_X + 2, row: 20 }); }
		pour?.();
		setWaits(true);
	} });
	useEffect(() => {
		if (!moving || quiet) return;
		const on = setInterval(() => emitFx({ t: "wheels", x: x.value }), 1100);
		return () => clearInterval(on);
	}, [moving, quiet, x]);
	const place = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * scale }] }));
	const breath = useSharedValue(0);
	useEffect(() => {
		if (!quiet) breath.value = withRepeat(withTiming(7.49, { duration: 2600, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(breath);
	}, [breath, quiet]);
	const step = useDerivedValue(() => moving ? Math.abs(x.value / STEP) % 8 - .49 : 0);
	if (!here) return null;
	const parked = !moving && stop === "camp";
	return <>
		<Spot name="tradercamp" testID="merchant-camp" x={MERCHANT_X} season={season} scale={scale} ms={quiet ? 0 : 140} tag={siegeTag({ siege: "back", siegeLight: "torch" })} />
		<Animated.View testID="merchant" pointerEvents="none" style={[styles.actor, { width: 0, height: 0 }, place]}>
			<View style={{ position: "absolute", left: 0, top: 0, width: 0, transform: [{ scaleX: dir < 0 && !parked ? -1 : 1 }] }}>
				{TRAIN.map(({ id, at, sheet }) => <View key={id} testID={"merchant-" + id} {...(id === "cart" ? siegeTag({ siegeCold: "yes" }) : {})} style={{ position: "absolute", left: (at - sheet.w / sheet.ppc! / 2) * scale, top: (GROUND - sheet.h / sheet.ppc!) * scale }}>{id === "man" && !moving ? <SheetView key="rest" full sheet={GRID_FOLK["rest-merchant"]!} scale={scale} frame={breath} /> : <SheetView key="walk" full sheet={sheet} scale={scale} frame={step} />}</View>)}
			</View>
		</Animated.View>
		{heap && Array.from({ length: heap.n }, (_, i) => <CoinDrop key={heap.id + ":" + i} {...drops} from={TRADE_X} x={TRADE_X + 3 + i * 1.3} />)}
	</>;
}
