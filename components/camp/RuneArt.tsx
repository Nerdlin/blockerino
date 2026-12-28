import { campNow, setInterval, clearInterval } from "@/constants/CampTime";
import React, { useEffect, useRef } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import { FORT_CELL, WALL_DECK, WALL_FOOT, WALL_WIDE } from "@/constants/BuildingArt";
import { GRID_CELL } from "@/constants/GridArt";
import { useLanguage } from "@/constants/Localization";
import { RUNES, shardsOf, type Rune, type RuneSite, type Settings, type Shards } from "@/constants/Runes";
import type { Site } from "@/constants/Works";
import { emitFx } from "@/siege-engine/fx";
import { onGlass } from "@/siege-engine/phone/shell";
import { siegeTag } from "@/siege-engine/tag";
import { KeyCap } from "./ActionButton";
import { GridArt, GridThing } from "./GridArt";
import { AT_ONCE, HUD_TONES, PixelFrame } from "./PixelHud";
import { GROUND } from "./parts";

// What a rune looks like in the building it is set into: the stone in the masonry, and on a wall what crowns it and what lies at
// its foot. Everything is a picture of the grid, a pixel to a pixel (scripts/signature_art.py).

const frameOf = (kind: Rune) => RUNES.indexOf(kind);
/** pixels from the ground to the foot of the stone, by level from nought: on the boards of a wooden tower, in the masonry of the others */
const TOWER_STONE = [0, 21, 25, 22, 24, 30, 34] as const, WALL_STONE = [0, 10, 18, 20, 24, 26, 28] as const;
/** the glow of each; gold only glints */
const GLOW = { fire: ["blaze", .9], ice: ["frost", .2], bolt: ["gem", .5], gold: ["lantern", .5] } as const;
/** Now and then a spark comes off it, for as long as the rider is near enough to see it. */
function Glimmer({ kind, x, up, heroX, scale }: { kind: Rune; x: number; up: number; heroX: SharedValue<number>; scale: number }) {
	useEffect(() => {
		let next = campNow() + 400;
		const tick = setInterval(() => {
			if (campNow() < next || Math.abs(heroX.value - x) > 60) return;
			next = campNow() + 700 + Math.random() * 900;
			emitFx({ t: "rune", kind, x, up });
		}, 250);
		return () => clearInterval(tick);
	}, [kind, x, up, heroX]);
	const [light, power] = GLOW[kind];
	return <View pointerEvents="none" {...siegeTag({ siegeLight: light })} style={{ position: "absolute", left: x * scale, top: (GROUND - up) * scale, width: 1, height: 1, opacity: power }} />;
}
type Life = { heroX: SharedValue<number>; scale: number; live: boolean };
/** The stone in a tower whose middle is `x`. */
export function TowerRune({ x, level, kind, heroX, scale, live }: Life & { x: number; level: number; kind: Rune }) {
	const up = TOWER_STONE[level] / GRID_CELL;
	return <View testID={"rune-tower-" + kind} pointerEvents="none" {...siegeTag({ siege: "build", siegeCold: "no" })} style={{ position: "absolute", left: 0, top: 0 }}>
		<GridThing name="rune-stone" frame={frameOf(kind)} x={x} floor={GROUND - up} scale={scale} />
		{live && <Glimmer kind={kind} x={x} up={up + 1.6} heroX={heroX} scale={scale} />}
	</View>;
}
/** A wall with its outer foot at `edge`: the stone, the crown, what lies before it, and the thorns of the doctrine. */
export function WallRune({ edge, right, level, kind, thorns, heroX, scale, live }: Life & { edge: number; right: boolean; level: number; kind?: Rune; thorns: boolean }) {
	const inward = right ? -1 : 1, middle = edge + inward * (WALL_FOOT + WALL_WIDE[level] / 2) / FORT_CELL;
	const up = WALL_STONE[level] / GRID_CELL, deck = (WALL_DECK[level] - (kind === "ice" ? 8 : 0)) / GRID_CELL;
	return <View testID={"rune-wall-" + (kind ?? "thorns")} pointerEvents="none" {...siegeTag({ siege: "build", siegeCold: "no" })} style={{ position: "absolute", left: 0, top: 0 }}>
		{kind && <>
			<GridThing name="rune-stone" frame={frameOf(kind)} x={middle} floor={GROUND - up} scale={scale} />
			<GridThing name="rune-crown" frame={frameOf(kind)} x={middle} floor={GROUND - deck} scale={scale} flip={right} />
			<GridThing name="rune-foot" frame={frameOf(kind)} x={edge - inward * 1.4} scale={scale} flip={right} />
			{live && <Glimmer kind={kind} x={middle} up={deck + 1} heroX={heroX} scale={scale} />}
			{live && <Glimmer kind={kind} x={edge - inward * 1.4} up={1} heroX={heroX} scale={scale} />}
		</>}
		{thorns && <GridThing name="wall-thorns" testID="wall-thorns" x={edge - inward * (kind ? 4.9 : 1.8)} scale={scale} flip={right} />}
	</View>;
}
/** A gilded farm: a sheaf in a golden ribbon and a chest beside it. */
export function FarmRune({ x, heroX, scale, live }: Life & { x: number }) {
	const kind = "gold", at = frameOf(kind);
	return <View testID="rune-farm-gold" pointerEvents="none" {...siegeTag({ siege: "build", siegeCold: "no" })} style={{ position: "absolute", left: 0, top: 0 }}>
		<GridThing name="rune-foot" frame={at} x={x - 1.6} scale={scale} />
		<GridThing name="rune-crown" frame={at} x={x + 1.6} scale={scale} />
		{live && <Glimmer kind={kind} x={x} up={1.6} heroX={heroX} scale={scale} />}
	</View>;
}

/** The shards in his purse, and nothing at all when there are none. */
export function ShardPurse({ shards, style }: { shards?: Shards; style: object }) {
	const has = RUNES.filter((rune) => shardsOf({ shards }, rune) > 0);
	if (!has.length) return null;
	return <View testID="camp-shards" pointerEvents="none" style={[{ position: "absolute", flexDirection: "row", gap: 7 }, style]}>
		{has.map((rune) => <View key={rune} testID={"shard-" + rune} style={{ alignItems: "center" }}>
			<GridArt name="rune-shard" frame={frameOf(rune)} k={1.5} />
			<Text style={{ marginTop: -4, color: "#F6EBD2", fontFamily: "SilkscreenBold", fontSize: 12, lineHeight: 14, textShadowColor: "#0B0912", textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 0 }}>{shardsOf({ shards }, rune)}</Text>
		</View>)}
	</View>;
}

/** What he can set into the building before him: one tap on the shard. R does the first of them on a keyboard. */
export function RuneOffer({ runes, title, about, onPick, style }: { runes: readonly Rune[]; title: string; about: (rune: Rune) => string; onPick: (rune: Rune) => void; style: object }) {
	const { t } = useLanguage(), first = useRef(() => {});
	first.current = () => onPick(runes[0]);
	useEffect(() => {
		if (Platform.OS !== "web" || typeof window === "undefined" || !window.addEventListener) return;
		const key = (e: KeyboardEvent) => { if (e.code === "KeyR" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target as HTMLElement)?.closest?.("input, textarea, [contenteditable=true]")) first.current(); };
		window.addEventListener("keydown", key);
		return () => window.removeEventListener("keydown", key);
	}, []);
	return <View testID="rune-offer" pointerEvents="box-none" style={[{ position: "absolute", alignItems: "center", gap: 5 }, style]}>
		<View style={{ flexDirection: "row", gap: 8 }}>
			{runes.map((rune, i) => <Pressable key={rune} testID={"rune-set-" + rune} accessibilityRole="button" accessibilityLabel={`${title}: ${t("camp.rune." + rune)}. ${about(rune)}`} {...AT_ONCE} hitSlop={4} onPress={() => onPick(rune)}>
				{({ pressed }) => <PixelFrame tone="find" pressed={pressed} style={{ width: 56, height: 58, alignItems: "center", justifyContent: "center", transform: [{ translateY: pressed ? 2 : 0 }] }}>
					<GridArt name="rune-shard" frame={frameOf(rune)} k={2} />
					{!onGlass() && !i && <View style={{ position: "absolute", right: -5, bottom: -5 }}><KeyCap text="R" /></View>}
				</PixelFrame>}
			</Pressable>)}
		</View>
		<Text style={{ color: HUD_TONES.find.bright, fontFamily: "Silkscreen", fontSize: 13, lineHeight: 17, textAlign: "center", textShadowColor: "#0B0912", textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 0 }}>{runes.length === 1 ? `${title}. ${about(runes[0])}` : title}</Text>
	</View>;
}

/** Every building of this island with a rune in it, over the pictures of the buildings and behind the people. `thorns`: before every wall that is stormed. */
export const RuneDress = React.memo(function RuneDress({ runes, thorns, heights, edges, damage, towers, farms, ...life }: Life & {
	runes?: Settings; thorns: boolean; heights: Record<Site, number>; /** the outer foot of every wall */ edges: Readonly<Record<"west" | "east" | "p2" | "p5" | "p8" | "p12", number>>;
	/** how far the wall that is stormed is gone, by its site */ damage: Partial<Record<Site, number>>; /** the middle of every tower, and of every farm that stands */ towers: Readonly<Record<"tower" | "yard" | "p1" | "p4" | "p6" | "p9" | "p10" | "p13", number>>; farms: Partial<Record<RuneSite, number>>;
}) {
	return <>
		{(["tower", "yard", "p1", "p4", "p6", "p9", "p10", "p13"] as const).map((site) => runes?.[site] && heights[site] > 0 && <TowerRune key={site + runes[site]!.kind} x={towers[site]} level={heights[site]} kind={runes[site]!.kind} {...life} />)}
		{(["west", "p2", "east", "p5", "p8", "p12"] as const).map((site) => {
			const kind = runes?.[site]?.kind, spikes = thorns && damage[site] !== undefined;
			// a wall that is nearly down has lost its crown
			return heights[site] > 0 && (kind || spikes) && (damage[site] ?? 0) < .8 && <WallRune key={site + kind} edge={edges[site]} right={site === "east" || site === "p5" || site === "p12"} level={heights[site]} kind={kind} thorns={spikes} {...life} />;
		})}
		{(["mill", "p0", "p3", "p7", "p11"] as const).map((site) => runes?.[site] && farms[site] !== undefined && <FarmRune key={site} x={farms[site]!} {...life} />)}
	</>;
});
