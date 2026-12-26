import React, { useEffect } from "react";
import { Image, View, type ImageSourcePropType } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import type { District as DistrictId } from "@/constants/Camp";
import { DISTRICT_ART } from "@/constants/DistrictArt";
import { SIZE } from "@/constants/SceneScale";
import { GRID, GRID_CELL } from "@/constants/GridArt";
import { siegeTag, useSiegeEngineOn } from "@/siege-engine/tag";
import { useReducedFx } from "../SkinFx";

// The mill, the forge and the range of the wide camp, each alive in its own way. The renderer can only show windows into
// strips, so whatever moves in a picture was baked as frames by scripts/bake-building-parts.py.

const GROUND = 24; // cells from the top of the scene, the row every building stands on
const PIXELATED = { imageRendering: "pixelated" } as object;

/** A spot or a box in the pixels of the building's own picture. */
type Spot = readonly [x: number, y: number];
type Box = readonly [x: number, y: number, w: number, h: number];
type Art = {
	/** size of the picture */ w: number; h: number; /** drawn one to one */ native?: boolean; src?: ImageSourcePropType;
	/** how many of its rows are the house itself (roof ridge or chimney down to the ground): these get SIZE.house */ rows: number;
	sails?: { body: ImageSourcePropType; strip: ImageSourcePropType; box: Box };
	/** the whole building redrawn frame by frame: a breathing fire, rippling cloth */ frames?: ImageSourcePropType;
	smoke?: Spot; hearth?: Spot;
	/** a lit window of the art, or one that is lit only by night */ window?: { src: ImageSourcePropType; box: Box; night?: boolean };
};

const ART: Record<DistrictId, Art[]> = {
	mill: [
		{ w: 74, h: 56, rows: 56, window: { src: require("../../assets/camp/mill-1-glow.png"), box: [18, 33, 5, 7], night: true } },
		{ w: 114, h: 85, rows: 68, window: { src: require("../../assets/camp/mill-2-glow.png"), box: [23, 37, 5, 7], night: true },
			sails: { body: require("../../assets/camp/mill-2-body.png"), strip: require("../../assets/camp/mill-2-sails.png"), box: [72, -10, 50, 55] } },
		{ w: 120, h: 104, rows: 74, window: { src: require("../../assets/camp/mill-3-window.png"), box: [43, 77, 7, 12] },
			sails: { body: require("../../assets/camp/mill-3-body.png"), strip: require("../../assets/camp/mill-3-sails.png"), box: [70, -11, 59, 69] } },
	],
	forge: [
		{ w: 96, h: 73, rows: 73, frames: require("../../assets/camp/forge-1-fire.png"), smoke: [54, 1], hearth: [82, 58] },
		// its painted cloud is not part of the house
		{ w: 112, h: 101, rows: 81, frames: require("../../assets/camp/forge-2-fire.png"), smoke: [81, 19], hearth: [79, 81] },
		{ w: 120, h: 92, rows: 92, frames: require("../../assets/camp/forge-3-fire.png"), smoke: [80, 5], hearth: [75, 73] },
	],
	range: [
		{ w: 106, h: 78, rows: 78 },
		{ w: 118, h: 84, rows: 84, frames: require("../../assets/camp/range-2-cloth.png") },
		{ w: 119, h: 97, rows: 97, frames: require("../../assets/camp/range-3-cloth.png") },
	],
};
/** What has been drawn one to one since (scripts/grid_art.py): the whole house, its frames, and its sails about their hub. */
function redrawn(id: DistrictId, level: number, old: Art): (Art & { native: true }) | undefined {
	const name = `${id}-${level}`, house = GRID[name];
	if (!house) return undefined;
	const to = ([x, y]: Spot): Spot => [x / old.w * house.w, y / old.h * house.h], sails = GRID[name + "-sails"], hub = old.sails && to([old.sails.box[0] + old.sails.box[2] / 2, old.sails.box[1] + old.sails.box[3] / 2]);
	return { w: house.w, h: house.h, rows: house.h, native: true, src: house.src, frames: (GRID[name + "-fire"] ?? GRID[name + "-cloth"])?.src,
		smoke: old.smoke && to(old.smoke), hearth: old.hearth && to(old.hearth),
		// the house is drawn without them, and they are turned about the middle of their picture
		sails: sails && hub && { body: house.src, strip: sails.src, box: [Math.round(hub[0] - sails.w / 2), Math.round(hub[1] - sails.h / 2), sails.w, sails.h] } };
}
const artOf = (id: DistrictId, level: number): Art => redrawn(id, level, ART[id][level - 1]) ?? ART[id][level - 1];
const LAMP = require("../../assets/camp/forge-lamp.png");

/** Cells to one pixel of the picture: the same across and down, so nothing is stretched. */
const pixel = (art: Art, level: number) => art.native ? 1 / GRID_CELL : SIZE.house(level) / art.rows;
/** How wide the building is drawn, cells (the sails of a mill may reach a little further). */
export const districtWidth = (id: DistrictId, level: number) => artOf(id, level).w * pixel(artOf(id, level), level);

/** A clock running from 0 to 1 over and over. */
function useLoop(ms: number) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withRepeat(withTiming(1, { duration: ms, easing: Easing.linear }), -1, false);
		return () => { cancelAnimation(t); t.value = 0; };
	}, [t, ms]);
	return t;
}

/** A window of `w` x `h` onto a strip of frames. */
function Strip({ tag, src, frames, ms, x, y, w, h, testID }: { tag?: object; src: ImageSourcePropType; frames: number; ms: number; x: number; y: number; w: number; h: number; testID: string }) {
	const t = useLoop(ms);
	const style = useAnimatedStyle(() => ({ transform: [{ translateX: -Math.min(frames - 1, Math.floor(t.value * frames)) * w }] }));
	return (
		<View {...tag} testID={testID} style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden" }}>
			<Animated.Image source={src} resizeMode="stretch" style={[{ width: w * frames, height: h }, PIXELATED, style]} />
		</View>
	);
}

/** A square of smoke: rises, grows, drifts with the wind and fades. */
function Puff({ t, at, x, y, scale }: { t: SharedValue<number>; at: number; x: number; y: number; scale: number }) {
	const style = useAnimatedStyle(() => {
		const p = (t.value + at) % 1;
		return {
			opacity: 0.8 * Math.min(1, p * 8) * (1 - p),
			transform: [{ translateX: (p * p * 2.2 + Math.sin((p + at) * 9) * 0.18) * scale }, { translateY: -p * 3.4 * scale }, { scale: 0.6 + p }],
		};
	});
	return <Animated.View testID="district-smoke" style={[{ position: "absolute", left: x - 0.4 * scale, top: y - 0.7 * scale, width: 0.8 * scale, height: 0.8 * scale, backgroundColor: "#A39D97" }, style]} />;
}
function Smoke({ x, y, scale }: { x: number; y: number; scale: number }) {
	const t = useLoop(3600);
	return <>{[0, 1, 2, 3].map((i) => <Puff key={i} t={t} at={i / 4} x={x} y={y} scale={scale} />)}</>;
}

/** Now and then two sparks jump out of the hearth and fall. */
function Spark({ t, side, x, y, scale }: { t: SharedValue<number>; side: 1 | -1; x: number; y: number; scale: number }) {
	const style = useAnimatedStyle(() => {
		const p = (t.value - (side > 0 ? 0 : 0.06)) / 0.24;
		if (p < 0 || p > 1) return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }] };
		return { opacity: 1 - p * p, transform: [{ translateX: side * p * 1.3 * scale }, { translateY: (p * p * 1.8 - p * 2.4) * scale }] };
	});
	return <Animated.View style={[{ position: "absolute", left: x, top: y, width: 0.3 * scale, height: 0.3 * scale, backgroundColor: "#FFC24A", opacity: 0 }, style]} />;
}
function Sparks({ x, y, scale }: { x: number; y: number; scale: number }) {
	const t = useLoop(2900);
	return <><Spark t={t} side={1} x={x} y={y} scale={scale} /><Spark t={t} side={-1} x={x} y={y} scale={scale} /></>;
}

/**
 * One building of a district. `left` is in cells, `scale` screen pixels to a cell. It comes as a list of siblings, not a
 * box of its own, so the renderer has as few nodes to visit as possible.
 */
export function District({ id, level, scale, left, live, night }: { id: DistrictId; level: number; scale: number; left: number; live: boolean; night: boolean }) {
	const engine = useSiegeEngineOn();
	const reduced = useReducedFx();
	const moving = live && !reduced;
	const art = artOf(id, level);
	const k = pixel(art, level) * scale; // screen pixels to a picture pixel
	const x0 = left * scale, y0 = GROUND * scale - art.h * k;
	const place = ([x, y, w, h]: Box) => ({ position: "absolute" as const, left: x0 + x * k, top: y0 + y * k, width: w * k, height: h * k });
	const whole = place([0, 0, art.w, art.h]);
	// the forge takes its light from the hearth; the straw of a mill must not glow, only its window
	const tag = id === "range" || art.src ? siegeTag({ siegeLight: "window" }) : {};
	// standing still it is the original picture, untouched
	const picture = (src: ImageSourcePropType) => <Image {...tag} testID={"district-" + id} source={src} resizeMode="stretch" style={[whole, PIXELATED]} />;
	const sails = moving ? art.sails : undefined;
	const frames = moving ? art.frames : undefined;
	const lit = art.window && (art.window.night ? night : engine) ? art.window : undefined;
	return (
		<>
			{frames
				? <Strip tag={tag} testID="district-frames" src={frames} frames={6} ms={id === "forge" ? 1100 : 1300} x={x0} y={y0} w={art.w * k} h={art.h * k} />
				: picture(art.src ?? (sails ? sails.body : DISTRICT_ART[id][level - 1]))}
			{art.src && art.sails && !moving && <View style={{ ...place(art.sails.box), overflow: "hidden" }}><Image source={art.sails.strip} resizeMode="stretch" style={[{ width: art.sails.box[2] * k * 8, height: art.sails.box[3] * k }, PIXELATED]} /></View>}
			{lit && <Image {...siegeTag({ siegeLight: "window" })} testID="district-window" source={lit.src} resizeMode="stretch" style={[place(lit.box), PIXELATED]} />}
			{/* 8 frames are a quarter turn of the four sails */}
			{sails && <Strip testID="district-sails" src={sails.strip} frames={8} ms={1750} x={x0 + sails.box[0] * k} y={y0 + sails.box[1] * k} w={sails.box[2] * k} h={sails.box[3] * k} />}
			{engine && art.hearth && <Image {...siegeTag({ siegeLight: "forge" })} testID="district-hearth" source={LAMP} resizeMode="stretch" style={art.native ? { position: "absolute", left: x0 + art.hearth[0] * k - scale / 3, top: y0 + art.hearth[1] * k - scale * .4, width: scale * 2 / 3, height: scale * 2 / 3 } : place([art.hearth[0] - 4, art.hearth[1] - 4.8, 8, 8])} />}
			{moving && art.smoke && <Smoke x={x0 + art.smoke[0] * k} y={y0 + art.smoke[1] * k} scale={scale} />}
			{moving && art.hearth && <Sparks x={x0 + art.hearth[0] * k} y={y0 + art.hearth[1] * k} scale={scale} />}
		</>
	);
}
