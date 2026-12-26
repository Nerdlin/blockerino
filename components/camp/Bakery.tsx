import { campNow } from "@/constants/CampTime";
import React from "react";
import { View } from "react-native";
import type { Season } from "@/siege-engine/scenery";
import { LOAF_MS, LOAVES_MOST } from "@/constants/CampFront";
import { SITE } from "@/constants/CampLayout";
import type { PeopleSheet } from "@/constants/CampPeople";
import { siegeTag } from "@/siege-engine/tag";
import { Walker } from "./people";
import { Spot, SpotArt, spotSize } from "./Spot";
import { GROUND } from "./parts";

/** Smoke out of the mouth of a chimney, given in pixels of its picture; the renderer draws it, a plain scene has none. */
export function Chimney({ name, x, at, scale }: { name: "bakery" | "farmhouse" | "smithy" | "house"; x: number; at: readonly [number, number]; scale: number }) {
	const { w, h } = spotSize(name);
	return <View testID={"chimney-" + name} pointerEvents="none" {...siegeTag({ siegeSmoke: "chimney" })} style={{ position: "absolute", left: (x - w / 2 + (at[0] - 1) / 6) * scale, top: (GROUND - h + at[1] / 6) * scale, width: 2 * scale / 6, height: scale / 6 }} />;
}

/** The bakery with the loaves that are still on its shelf. */
export function BakeHouse({ loaves, season, scale }: { loaves: number; season: Season; scale: number }) {
	return <>
		<Spot name="bakery" testID="camp-bakery" x={SITE.bakery} frame={Math.min(LOAVES_MOST, loaves)} season={season} scale={scale} tag={siegeTag({ siege: "build", siegeLight: "window" })} />
		<Chimney name="bakery" x={SITE.bakery} at={[22, 1]} scale={scale} />
		{/* a counter before the door: the loaves of the shelf are small in the dark of the house, here they are bread */}
		<View testID="bread-counter" pointerEvents="none" {...siegeTag({ siege: "build", siegeGlow: "yes" })} style={{ position: "absolute", left: (SITE.bakery + 5.4) * scale, top: (GROUND - 2.6) * scale, width: 5.6 * scale, height: 2.6 * scale }}>
			{[.5, 4.6].map(x => <View key={x} style={{ position: "absolute", left: x * scale, top: 1.2 * scale, width: scale / 2, height: 1.4 * scale, backgroundColor: "#4a2c1c" }} />)}
			<View style={{ position: "absolute", left: 0, top: .95 * scale, width: 5.6 * scale, height: scale / 2, backgroundColor: "#8a5a34", borderTopWidth: Math.max(1, scale / 6), borderColor: "#c08a50" }} />
			{Array.from({ length: Math.min(LOAVES_MOST, loaves) }, (_, i) => <View key={i} testID="counter-loaf" style={{ position: "absolute", left: (.15 + i * 1.8) * scale, top: -.1 * scale }}><SpotArt name="loaf" k={scale / 6} /></View>)}
		</View>
	</>;
}

/** The far ends of the island they come running from, one after another. */
const FAR = [520, 190, 500] as const;
/** The smell of bread: for every loaf on the shelf a vagrant runs to the bakery, however far he was. */
export function BreadRun({ loaves, scale, quiet, sheet }: { loaves: number[]; scale: number; quiet: boolean; sheet: PeopleSheet }) {
	return <>{loaves.map(baked => {
		const from = FAR[baked % FAR.length], to = SITE.bakery + (from > SITE.bakery ? 2.6 : -2.6), age = Math.max(0, campNow() - baked);
		// whoever looks later finds him on his way
		return <Walker key={baked} testID="bread-vagrant" sheet={sheet} scale={scale} quiet={quiet} from={from + (to - from) * Math.min(1, age / LOAF_MS)} to={to} speed={Math.abs(to - from) * 1000 / (LOAF_MS - 500)} face={from > SITE.bakery ? -1 : 1} />;
	})}</>;
}
