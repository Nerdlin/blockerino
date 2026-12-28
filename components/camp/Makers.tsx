import { setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { SITE } from "@/constants/CampLayout";
import { STANDS, type Stand } from "@/constants/CampWorld";
import { GRID_CELL } from "@/constants/GridArt";
import { GRID_FOLK } from "@/constants/GridFolk";
import { FOLK_RUN } from "@/constants/Stride";
import { siegeTag } from "@/siege-engine/tag";
import { GridThing, Stall } from "./GridArt";
import { Walker } from "./people";
import { seeded } from "./parts";

/** The row his picture ends in, behind the counter, and how far from the middle of the stall he stands, pixels of the grid. */
const COUNTER = 21, ASIDE: Record<Stand, number> = { scythe: 2, hammer: -1, bow: 0 };
/** One stroke of his work, how many of them for a tool that is sold, and how long he looks around between two spells of it. */
export const STROKE_MS = 320, SOLD_STROKES = 6;
const IDLE_MS = 6500;
/** They hide in the hall. */
const DOOR = SITE.keep - 1;
export const homeMs = (tool: Stand) => Math.abs(STANDS[tool].x - DOOR) * 1000 / FOLK_RUN;

type Where = "here" | "leaves" | "gone" | "returns";

/** The master behind his counter: he looks over it, takes his work up now and then, and puts his back into it when a tool is bought. */
function AtWork({ tool, sold, scale, quiet }: { tool: Stand; sold: number; scale: number; quiet: boolean }) {
	const [frame, setFrame] = React.useState(0);
	const was = React.useRef(sold), breath = useSharedValue(0);
	useEffect(() => {
		const bought = sold > was.current;
		was.current = sold;
		if (quiet) { setFrame(0); return; }
		let timer: number | undefined, spell = 0;
		const stroke = (left: number) => {
			setFrame(left % 2);
			timer = setTimeout(() => left ? stroke(left - 1) : rest(), left ? STROKE_MS : IDLE_MS * (.7 + seeded(++spell, tool.length) * .8));
		};
		const rest = () => stroke(3);
		if (bought) stroke(SOLD_STROKES - 1);
		else { setFrame(0); timer = setTimeout(rest, IDLE_MS * (.4 + seeded(1, tool.length + 3))); }
		return () => clearTimeout(timer);
	}, [sold, quiet, tool]);
	useEffect(() => {
		if (!quiet) breath.value = withRepeat(withTiming(1.99, { duration: 2700 + tool.length * 130, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(breath);
	}, [breath, quiet, tool]);
	// a whole pixel down and up again behind the counter
	const chest = useAnimatedStyle(() => ({ transform: [{ translateY: Math.floor(breath.value) / GRID_CELL * scale }] }));
	return <Animated.View testID={"maker-" + tool} style={chest}>
		<GridThing name={"maker-" + tool} frame={frame} x={STANDS[tool].x + ASIDE[tool] / GRID_CELL} floor={COUNTER} scale={scale} />
	</Animated.View>;
}

/** A stall of the tools with its pennant and its master. From dusk on, and while there is an alarm, he is in the hall. */
export const Shop = React.memo(function Shop({ tool, left, x, away, scale, quiet }: { tool: Stand; /** tools on the rack */ left?: number; x: number; /** nobody stands in the open now */ away: boolean; scale: number; quiet: boolean }) {
	const [where, setWhere] = React.useState<Where>(away ? "gone" : "here");
	if (away && (where === "here" || where === "returns")) setWhere(quiet ? "gone" : "leaves");
	if (!away && (where === "gone" || where === "leaves")) setWhere(quiet ? "here" : "returns");
	const x0 = useSharedValue(away ? DOOR : STANDS[tool].x), runs = where === "leaves" || where === "returns";
	return <>
		<GridThing name={"pennant-" + tool} testID={"pennant-" + tool} x={x - 14 / GRID_CELL} scale={scale} />
		{where === "here" && <AtWork tool={tool} sold={left ?? 0} scale={scale} quiet={quiet} />}
		<Stall testID={"stall-" + tool} tool={tool} left={left} x={x} scale={scale} />
		{runs && <View style={StyleSheet.absoluteFill} pointerEvents="none" {...siegeTag({ siege: "units" })}>
			<Walker testID={"maker-runs-" + tool} x={x0} sheet={GRID_FOLK["maker-run-" + tool]!} scale={scale} to={where === "leaves" ? DOOR : STANDS[tool].x} speed={FOLK_RUN} quiet={quiet} onArrive={() => setWhere(where === "leaves" ? "gone" : "here")} />
		</View>}
	</>;
});
