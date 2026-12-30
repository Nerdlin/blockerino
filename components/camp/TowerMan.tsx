import { setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect, useRef, useState } from "react";
import { Image, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import type { StyleId } from "@/constants/Camp";
import type { PeopleSheet } from "@/constants/CampPeople";
import { campSprite } from "@/constants/CampSprites";
import { FOLK_RUN, footStride } from "@/constants/Stride";
import { SIZE, buildingCell, buildingRows, towerFloor, towerMiddle } from "@/constants/SceneScale";
import { siegeTag } from "@/siege-engine/tag";
import { GROUND, PIXELATED, Perch, RUNNING, RUN_LENGTHS, SheetView, styles } from "./parts";

/** Down the ladder and up again, ms a cell; at a run from its foot to his place, cells a second. */
const LADDER_MS = 160, PACE = FOLK_RUN;

/**
 * The top of a tower once more, before the man or the engine on it: its rail, its battlements, the posts and the roof. He stands
 * inside, not in front. `from` is the row of the scene the platform is on; what is below stays as it was drawn with the tower.
 */
export function TowerTop({ x, level, look, from, scale }: { x: number; level: number; look: StyleId; from: number; scale: number }) {
	const art = campSprite("tower", look, level), k = scale * buildingCell("tower") * SIZE.tower(level) / buildingRows("tower", look, level);
	const width = art.w * k, height = art.h * k, foot = (GROUND - from) * scale, shown = SIZE.tower(level) * scale - foot;
	return <View testID="tower-top" pointerEvents="none" {...siegeTag({ siegeLike: "build" })} style={{ position: "absolute", left: x * scale - width / 2, top: from * scale - shown, width, height: shown, overflow: "hidden" }}>
		<Image source={art.src} resizeMode="stretch" style={[PIXELATED, { position: "absolute", bottom: -foot, width, height }]} />
	</View>;
}

/**
 * The archer of a tower. While the builders are at it he climbs down and serves from the ground beside it, `spot`; when the
 * scaffold is gone he goes up again, to the new platform. `fresh`: his tower has just been built, so he starts on the ground.
 */
export function TowerMan({ id, travel, offset, compact, top, rear, x, spot, from: startAt, level, was, look, busy, fresh = false, sheet, scale, delay = 0, alert, faceLeft = false }: {
	id: string; travel: (id: string, underway: boolean) => void; offset: number; compact: boolean; top: boolean; rear: boolean;
	x: number; spot: number; /** where he starts when returning from the bow stall after being dropped */ from?: number; level: number; /** how high it stood before the builders came */ was: number; look: StyleId; busy: boolean; fresh?: boolean;
	sheet: PeopleSheet; scale: number; delay?: number; alert: boolean; faceLeft?: boolean;
}) {
	const returning = startAt !== undefined;
	const [at, setAt] = useState<"up" | "ground" | "down" | "rise">(busy || fresh || returning ? "ground" : "up");
	const middle = x + towerMiddle(level, look) + offset, high = GROUND - towerFloor(level, look), low = was ? GROUND - towerFloor(was, look) : 0;
	const place = useSharedValue(returning ? startAt : busy || fresh ? spot : middle), up = useSharedValue(busy || fresh || returning ? 0 : high), step = useSharedValue(0), still = useSharedValue(0);
	const first = useRef(true);
	useEffect(() => {
		if (at !== "rise" && at !== "down") return;
		travel(id, true);
		return () => travel(id, false);
	}, [at, id, travel]);
	useEffect(() => {
		const opening = first.current;
		first.current = false;
		// whoever looks in while the work is on finds him on the ground already
		if (opening && (busy ? true : !fresh && !returning)) return;
		// A breach can turn him around halfway down the ladder or along the road.
		const from = busy ? middle : place.value;
		const run = Math.max(1, Math.abs(busy ? middle - spot : middle - from) / PACE * 1000);
		const climb = Math.max(1, (busy ? low : Math.abs(high - up.value)) * LADDER_MS), line = Easing.linear;
		if (busy) {
			// the first scaffold of all: he has nothing to climb down from
			if (!low) { setAt("ground"); up.value = 0; place.value = spot; return; }
			setAt("down");
			place.value = middle;
			up.value = low;
			up.value = withTiming(0, { duration: climb, easing: line });
			place.value = withSequence(withTiming(middle, { duration: climb, easing: line }), withTiming(spot, { duration: run, easing: line }));
		} else {
			setAt("rise");
			place.value = withTiming(middle, { duration: run, easing: line });
			up.value = withSequence(withTiming(up.value, { duration: run, easing: line }), withTiming(high, { duration: climb, easing: line }));
		}
		const there = setTimeout(() => setAt(busy ? "ground" : "up"), run + climb);
		return () => { clearTimeout(there); cancelAnimation(place); cancelAnimation(up); };
	}, [busy]);
	const travelSheet = alert ? sheet : RUNNING.get(sheet) ?? sheet;
	const ppc = travelSheet.ppc ?? 6, w = travelSheet.w / ppc, h = travelSheet.h / ppc;
	const stride = footStride(PACE, RUNNING.has(sheet), RUN_LENGTHS.get(sheet));
	const inward = spot < x ? -1 : 1, runDir = returning && startAt !== middle ? (startAt < middle ? 1 : -1) : -inward, away = at === "down" ? inward : runDir;
	const body = useAnimatedStyle(() => {
		step.value = Math.floor((Math.abs(place.value - middle) + up.value) / stride * travelSheet.frames) % travelSheet.frames;
		return { transform: [{ translateX: (place.value - w / 2) * scale }, { translateY: -up.value * scale }, { scaleX: away }] };
	});
	if (at === "up" && !busy) return <View testID="tower-archer" pointerEvents="none">
		<Perch sheet={sheet} size={compact ? .85 : 1} scale={scale} left={middle - 1.5} row={towerFloor(level, look)} delay={delay} alert={alert} faceLeft={faceLeft} />
		{top && <TowerTop x={x} level={level} look={look} from={towerFloor(level, look)} scale={scale} />}
	</View>;
	if (at === "ground" && rear) return null;
	if (at === "ground") return <View testID="tower-archer-down" pointerEvents="none">
		<Perch sheet={sheet} scale={scale} left={spot - 1.5} row={GROUND} delay={delay} alert={alert} faceLeft={faceLeft} />
	</View>;
	return <Animated.View testID="tower-archer-climbs" pointerEvents="none" style={[styles.actor, { top: (GROUND - h) * scale, width: w * scale, height: h * scale }, body]}>
		<SheetView sheet={travelSheet} scale={scale} frame={alert ? still : step} />
	</Animated.View>;
}
