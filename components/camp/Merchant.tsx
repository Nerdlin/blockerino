import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue } from "react-native-reanimated";
import type { Season } from "@/siege-engine/scenery";
import { goodsOf, merchantHere, type Front } from "@/constants/CampFront";
import { MERCHANT_X } from "@/constants/MerchantWood";
import { TRADE_X } from "@/constants/CampLayout";
import type { PeopleSheet } from "@/constants/CampPeople";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { GROUND, SheetView, styles } from "./parts";
import { CoinDrop } from "./drops";
import { useWalk } from "./people";
import { Spot, SpotArt, spotSize } from "./Spot";

/** Cells a second of the donkey; how long he waits by the fire for the coin of tomorrow. */
const PACE = 14, WAIT_MS = 11000, SET_OUT_MS = 900;
/** the middle of the cart, of the donkey in its shafts and of the man who leads it, cells from the cart */
const DONKEY = 6.3, MAN = 10.6;

/**
 * The merchant of the first two islands. Every morning he comes from his camp in the western wood to the fire of the village,
 * pours out what the coin of yesterday has become, waits a while for the next one and goes home. `pour` is told when he has
 * emptied the cart. The camp and he are gone for good once the trees around it are cut (constants/MerchantWood.ts).
 */
export function Merchant({ front, day, season, sheet, pour, present, ...drops }: Omit<React.ComponentProps<typeof CoinDrop>, "x"> & {
	front: Front; /** he travels by daylight only */ day: boolean; season: Season; sheet: PeopleSheet; pour?: () => void; /** he stands by the fire, or has left it */ present?: (here: boolean) => void;
}) {
	const { scale, quiet } = drops;
	const today = front.days ?? 0;
	const due = front.traded !== today;
	const [stop, setStop] = React.useState<"camp" | "fire">("camp");
	const [heap, setHeap] = React.useState<{ id: number; n: number }>();
	const x = useSharedValue(MERCHANT_X);
	const here = merchantHere(front);
	useEffect(() => {
		if (!day || !here) { setStop("camp"); return; }
		if (!due) return;
		const go = setTimeout(() => setStop("fire"), quiet ? 0 : SET_OUT_MS);
		return () => clearTimeout(go);
	}, [day, here, due, today, quiet]);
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
		if (n) { setHeap({ id: Date.now(), n }); emitFx({ t: "chest", x: TRADE_X + 2, row: 20 }); }
		pour?.();
		setWaits(true);
	} });
	const place = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * scale }] }));
	const step = useDerivedValue(() => moving ? Math.abs(x.value / .55) % (sheet.frames - .01) : 0);
	if (!here) return null;
	const ppc = sheet.ppc ?? 6, k = scale / 6, cart = spotSize("cart"), donkey = spotSize("donkey");
	const parked = !moving && stop === "camp";
	return <>
		<Spot name="tradercamp" testID="merchant-camp" x={MERCHANT_X} season={season} scale={scale} ms={quiet ? 0 : 140} tag={siegeTag({ siege: "back", siegeLight: "torch" })} />
		<Animated.View testID="merchant" pointerEvents="none" style={[styles.actor, { width: 0, height: 0 }, place]}>
			<View style={{ position: "absolute", left: 0, top: 0, width: 0, transform: [{ scaleX: dir < 0 && !parked ? -1 : 1 }] }}>
				<View style={{ position: "absolute", left: -cart.w / 2 * scale, top: (GROUND - cart.h) * scale }}><SpotArt name="cart" season={season} k={k} ms={moving ? 110 : 0} /></View>
				<View testID="merchant-donkey" style={{ position: "absolute", left: (DONKEY - donkey.w / 2) * scale, top: (GROUND - donkey.h) * scale }}><SpotArt name="donkey" season={season} k={k} ms={moving ? 90 : 0} /></View>
				<View style={{ position: "absolute", left: (MAN - sheet.w / ppc / 2) * scale, top: (GROUND - sheet.h / ppc) * scale }}><SheetView sheet={sheet} scale={scale} frame={step} /></View>
			</View>
		</Animated.View>
		{heap && Array.from({ length: heap.n }, (_, i) => <CoinDrop key={heap.id + ":" + i} {...drops} from={TRADE_X} x={TRADE_X + 3 + i * 1.3} />)}
	</>;
}
