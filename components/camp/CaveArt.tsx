// The pictures of the cave under the eastern portal (scripts/cave-art.py): where each thing stands and which frame it shows.
import React from "react";
import { Image, Platform, View, type ImageSourcePropType } from "react-native";
import { SEA, SLUMP_S, incubatorOpen, nestsOf, heartOf, hpOf, type Raid } from "@/constants/CaveRaid";
import { siegeTag } from "@/siege-engine/tag";
import type { LightKind } from "@/siege-engine/config";

const abs = { position: "absolute" } as const;
const pixel = Platform.OS === "web" ? { imageRendering: "pixelated" } as any : {};

const ART = {
	portal: { src: require("../../assets/camp/cave-portal.png"), w: 34, h: 66, frames: 8 },
	incubator: { src: require("../../assets/camp/cave-incubator.png"), w: 128, h: 104, frames: 11 },
	core: { src: require("../../assets/camp/cave-core.png"), w: 30, h: 30, frames: 4 },
	// the second and the third nest of an island are of another kind (scripts/cave_nests.py)
	incubator1: { src: require("../../assets/camp/cave-incubator-1.png"), w: 128, h: 104, frames: 11 },
	core1: { src: require("../../assets/camp/cave-core-1.png"), w: 30, h: 30, frames: 4 },
	curtain1: { src: require("../../assets/camp/cave-curtain-1.png"), w: 40, h: 56, frames: 4 },
	incubator2: { src: require("../../assets/camp/cave-incubator-2.png"), w: 128, h: 104, frames: 11 },
	core2: { src: require("../../assets/camp/cave-core-2.png"), w: 30, h: 30, frames: 4 },
	curtain2: { src: require("../../assets/camp/cave-curtain-2.png"), w: 40, h: 56, frames: 4 },
	curtain: { src: require("../../assets/camp/cave-curtain.png"), w: 40, h: 56, frames: 4 },
	dome: { src: require("../../assets/camp/cave-dome.png"), w: 180, h: 74, frames: 7 },
	node: { src: require("../../assets/camp/cave-node.png"), w: 46, h: 24, frames: 4 },
	sea: { src: require("../../assets/camp/cave-sea.png"), w: 108, h: 46, frames: 6 },
	fire: { src: require("../../assets/camp/cave-fire-wall.png"), w: 120, h: 200, frames: 4 },
	fireBody: { src: require("../../assets/camp/cave-fire-body.png"), w: 96, h: 200, frames: 4 },
	ledge: { src: require("../../assets/camp/cave-ledge.png"), w: 384, h: 28, frames: 1 },
	stone0: { src: require("../../assets/camp/cave-stone-0.png"), w: 9, h: 8, frames: 2 },
	stone1: { src: require("../../assets/camp/cave-stone-1.png"), w: 14, h: 13, frames: 2 },
	stone2: { src: require("../../assets/camp/cave-stone-2.png"), w: 21, h: 20, frames: 2 },
};
// the back planes: `from`, `rows` cut the part out of a picture; `sink` puts its foot under the ground, null hangs it from the top
const NEAR = require("../../assets/camp/cave-back-near.png");
const PLATES = [
	{ src: require("../../assets/camp/cave-back-far.png"), w: 1280, h: 208, from: 0, rows: 208, share: .2, shift: 40, sink: 6 },
	{ src: require("../../assets/camp/cave-back-mid.png"), w: 960, h: 200, from: 0, rows: 200, share: .45, shift: 20, sink: 4 },
	// the floor of the near picture, then the vault in its top rows
	{ src: NEAR, w: 832, h: 112, from: 64, rows: 48, share: .75, shift: 90, sink: 6 },
	{ src: NEAR, w: 832, h: 112, from: 0, rows: 64, share: .6, shift: 300, sink: null },
];
const uri = (source: ImageSourcePropType) => typeof source === "string" ? source
	: Image.resolveAssetSource?.(source as number)?.uri ?? (source as { uri?: string }).uri ?? "";
/** The back planes for the renderer, far, middle and near. */
export const cavePlates = () => PLATES.slice(0, 3).map(p => uri(p.src)) as [string, string, string];

/**
 * One frame of a picture, its foot at (`x`, `foot`) in cells. A picture is drawn six of its pixels to a cell.
 * The window cuts it out, so the renderer and the plain screen read the same thing.
 */
export function Sprite({ art, x, foot, scale, frame = 0, light, flip, opacity, testID }: {
	art: keyof typeof ART; x: number; foot: number; scale: number; frame?: number; light?: LightKind; flip?: boolean; opacity?: number; testID?: string;
}) {
	const a = ART[art], u = scale / 6, f = Math.max(0, Math.min(a.frames - 1, Math.floor(frame)));
	return <View testID={testID} pointerEvents="none" {...(light ? siegeTag({ siegeLight: light }) : {})}
		style={{ ...abs, left: x * scale - a.w * u / 2, top: foot * scale - a.h * u, width: a.w * u, height: a.h * u, overflow: "hidden", opacity, transform: flip ? [{ scaleX: -1 }] : undefined }}>
		<Image source={a.src} resizeMode="stretch" style={[abs, pixel, { left: -f * a.w * u, width: a.w * a.frames * u, height: a.h * u }]} />
	</View>;
}

/** The back of the hall for a screen without the renderer (which paints the same planes itself). */
export function PlainHall({ camera, ground, scale, width }: { camera: number; ground: number; scale: number; width: number }) {
	const u = scale / 6;
	return <>{PLATES.map((p, n) => {
		const from = -((((Math.floor(camera * 6 * p.share) + p.shift) % p.w) + p.w) % p.w);
		const top = p.sink === null ? 0 : (ground * 6 - p.rows + p.sink) * u;
		return Array.from({ length: Math.ceil((width / u) / p.w) + 1 }, (_, i) =>
			<View key={n + ":" + i} style={[abs, { left: (from + i * p.w) * u, top, width: p.w * u + 1, height: p.rows * u, overflow: "hidden" }]}>
				<Image source={p.src} resizeMode="stretch" style={[abs, pixel, { top: -p.from * u, width: p.w * u + 1, height: p.h * u }]} />
			</View>);
	})}</>;
}

/** The water of the plain screen: black, with a few pale dashes adrift. */
export function PlainWater({ top, rows, scale, width, time }: { top: number; rows: number; scale: number; width: number; time: number }) {
	const height = (rows - top) * scale;
	return <View pointerEvents="none" style={{ ...abs, left: 0, right: 0, top: top * scale, height, backgroundColor: "#06030d", overflow: "hidden" }}>
		{Array.from({ length: 22 }, (_, i) => <View key={i} style={{ ...abs,
			left: ((i * .618 + time * (i % 2 ? .006 : -.008) + 10) % 1) * width, top: (i * .37 % 1) * height,
			width: scale * (.5 + i % 3 * .35), height: Math.max(1, scale / 6), backgroundColor: "#5a5270", opacity: .7 }} />)}
	</View>;
}

/** The hall itself: the way out, the ledge, the incubators, the Overmind and the sea beside it. */
export function CaveHall({ r, camera, cells, scale, quiet }: { r: Raid; camera: number; cells: number; scale: number; quiet: boolean }) {
	const tick = (rate: number, frames: number) => quiet ? 0 : Math.floor(r.time * rate) % frames;
	const heart = heartOf(r), near = (x: number, half: number) => x + half > camera && x - half < camera + cells;
	const TILE = 64;
	const open = incubatorOpen(r);
	const crack = r.phase === "escape" || r.phase === "caught" ? 3 : r.phase === "fuse" && r.lit ? Math.min(3, 1 + Math.floor(r.lit * 3)) : 0;
	return <>
		<View {...siegeTag({ siege: "back" })} style={{ ...abs, left: 0, top: 0 }}>
			{Array.from({ length: Math.ceil(cells / TILE) + 2 }, (_, i) => Math.floor(camera / TILE) - 1 + i).map(i =>
				<Sprite key={i} art="ledge" x={(i + .5) * TILE} foot={24 + 16 / 6} scale={scale} flip={!!(i % 2)} />)}
		</View>
		{near(1, 4) && <Sprite testID="cave-exit" art="portal" x={1} foot={24.3} scale={scale} frame={tick(9, 8)} light="rift" />}
		{nestsOf(r).map((x, i) => {
			if (!near(x, 12)) return null;
			const current = i === r.nest, kind = (["", "1", "2"] as const)[i % 3];
			const slump = current && r.broke !== undefined ? r.time - r.broke : undefined;
			const husk = i < r.nest;
			const wide = current ? open : 0;
			const bob = husk || slump !== undefined || wide > .05 ? 0 : quiet ? 0 : [0, 1, 2, 1][Math.floor(r.time * 4 + i) % 4];
			const frame = husk ? 10 : slump !== undefined ? 6 + Math.min(3, Math.floor(slump * 4 / SLUMP_S)) : wide > .05 ? (wide > .6 ? 5 : 4) : quiet ? 0 : Math.floor(r.time * 4 + i) % 4;
			// the core hangs under the cap: lower while it gives birth, going out as the body slumps
			const coreRow = 24 - ([52, 52, 40][i % 3] - bob - 4 * wide) / 6 + (slump ?? 0) * 5;
			return <React.Fragment key={x}>
				<Sprite testID={husk ? "cave-husk" : "cave-incubator"} art={`incubator${kind}`} x={x} foot={24.2} scale={scale} frame={frame} />
				{wide > .05 && <Sprite testID="cave-curtain" art={`curtain${kind}`} x={x} foot={24.3} scale={scale} frame={tick(12, 4)} opacity={wide} />}
				{/* the hive and the thorns keep theirs shut in: it is seen only through the open mouth */}
				{!husk && (kind === "" || wide > .6 || slump !== undefined) && (slump ?? 0) < SLUMP_S * .7 && <Sprite art={`core${kind}`} x={x} foot={coreRow + 2.5} scale={scale} light="rift"
					frame={wide > .6 ? 2 : tick(5, 4)} opacity={1 - (slump ?? 0) / SLUMP_S} />}
				{current && r.phase === "fight" && !!r.hp && <View style={{ ...abs, left: (x - 4) * scale, top: (24 - 17.6) * scale, width: scale * 8 * r.hp / hpOf(r, i), height: 3, backgroundColor: "#ff558d" }} />}
			</React.Fragment>;
		})}
		{near(heart, 16) && <>
			<Sprite testID="cave-dome" art="dome" x={heart} foot={24.3} scale={scale} frame={crack ? 3 + crack : tick(5, 4)} />
			<Sprite art="node" x={heart} foot={24.3 - 46 / 6} scale={scale} frame={tick(5, 4)} light="rift" />
		</>}
		{near(heart + SEA, 10) && <Sprite testID="cave-sea" art="sea" x={heart + SEA} foot={24.3} scale={scale} frame={tick(7, 6)} light="rift" />}
	</>;
}

const hash = (a: number, b = 0) => {
	const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
	return v - Math.floor(v);
};
/** rows of the cave a second a stone gains every second */
const GRAVITY = 58;
/**
 * Stones shaken out of the vault while the cave comes down: a trickle of dust, then the stone, which bounces on the ledge
 * or goes into the water. Thicker near the fire. Everything follows from the clock of the raid, so nothing is kept.
 */
export function FallingStones({ r, camera, cells, vault, scale }: { r: Raid; camera: number; cells: number; /** the row of the top of the picture */ vault: number; scale: number }) {
	const STEP = 4.5, px = scale / 6;
	const out: React.ReactNode[] = [];
	for (let c = Math.floor(camera / STEP); c * STEP < camera + cells; c++) {
		const phase = hash(c, 1), period = 1.5 + phase * 1.3;
		const t = r.time + phase * 9, k = Math.floor(t / period), age = t - k * period;
		// where the fire stood when this one let go
		const close = Math.max(0, Math.min(1, 1 - (r.blast + 10 * age - c * STEP) / 34));
		if (hash(c, k) > .2 + .72 * close) continue;
		const pick = hash(c + 31, k), size = pick < .4 ? 0 : pick < .75 ? 1 : 2;
		const wet = hash(c + 57, k) < .35;
		const floor = wet ? 26.6 : 24;
		let x = c * STEP + hash(c + 5, k) * 3.5, y = vault + .5 * GRAVITY * Math.max(0, age - .35) ** 2;
		const after = age - .35 - Math.sqrt(2 * (floor - vault) / GRAVITY);
		const dust = (key: string, dx: number, row: number, wide: number, tone: string) =>
			<View key={c + key} style={{ ...abs, left: (x + dx) * scale, top: row * scale, width: wide * px, height: wide * px, backgroundColor: tone }} />;
		if (age < .6) for (let j = 0; j < 3; j++) out.push(dust("d" + j, (j - 1) * .25, vault + Math.max(0, age * 9 - j * .8), 1, "#8d7aa6"));
		if (age < .3) continue;
		if (after > 0 && wet) {
			if (after < .3) for (let j = -1; j <= 1; j++)
				out.push(dust("s" + j, j * (.4 + after * 3), floor - (j ? 5 : 8) * after * (.3 - after) * (3 + size), j ? 1 : 2, "#d9c8ee"));
			continue;
		}
		if (after > 0) {
			if (after > .45) continue;
			const hop = after / .45;
			y = floor - (1 + size * .7) * 4 * hop * (1 - hop);
			x += after * (hash(c, k + 9) < .5 ? -3 : 3);
			if (after < .2) for (const side of [-1, 1]) out.push(dust("b" + side, side * (.4 + after * 5), floor - .3 - after * 3, 2, "#8d7aa6"));
		}
		out.push(<Sprite key={c + "r"} testID="cave-stone" art={("stone" + size) as "stone0"} x={x} foot={y + .2} scale={scale}
			frame={hash(c + 11, k) * 2} flip={after > 0} opacity={after > .3 ? .6 : 1} />);
	}
	return <View pointerEvents="none" {...siegeTag({ siege: "front" })} style={{ ...abs, left: 0, top: 0 }}>{out}</View>;
}

/** The wall of fire for a screen without the shader (siege-engine/shaders/blast.ts): one ragged front with smoke behind. */
export function PlainFire({ front, scale, width, ground, frame }: { front: number; scale: number; width: number; ground: number; frame: number }) {
	const a = ART.fire, b = ART.fireBody, u = scale / 6, tall = Math.max(a.h * u, (ground + 2) * scale);
	// column 62 of the picture is where the front stands
	const left = front * scale - 62 * u;
	return <View pointerEvents="none" {...siegeTag({ siege: "front", siegeLight: "blast" })} style={{ ...abs, left, top: 24 * scale - tall }}>
		{/* the rolls behind overlap, every other one turned round, so no column of them repeats in step */}
		<View style={{ ...abs, left: (a.w - 48) * u, top: 0, width: width + 48 * u, height: tall }}>
			<View style={{ ...abs, left: 24 * u, right: 0, top: 0, height: tall, backgroundColor: "#4a161b" }} />
			{Array.from({ length: Math.ceil(width / (56 * u)) + 1 }, (_, i) => <View key={i} style={{ ...abs, left: i * 56 * u, top: 0, width: b.w * u, height: tall, overflow: "hidden", transform: i % 2 ? [{ scaleX: -1 }] : undefined }}>
				<Image source={b.src} resizeMode="stretch" style={[abs, pixel, { left: -((frame + i * 3) % b.frames) * b.w * u, width: b.w * b.frames * u, height: tall }]} />
			</View>)}
		</View>
		<View testID="cave-fire" style={{ ...abs, left: 0, top: 0, width: a.w * u, height: tall, overflow: "hidden" }}>
			<Image source={a.src} resizeMode="stretch" style={[abs, pixel, { left: -(frame % a.frames) * a.w * u, width: a.w * a.frames * u, height: tall }]} />
		</View>
	</View>;
}
