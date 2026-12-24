import React, { useEffect, useRef, useState } from "react";
import { Image, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { STYLE_IDS, type StyleId } from "@/constants/Camp";
import { campFlame } from "@/constants/CampFlames";
import { WALL_DECK, WALL_FOOT, WALL_ROWS, WALL_WIDE } from "@/constants/BuildingArt";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { Flame } from "./Flame";
import { GROUND, PIXELATED, seeded } from "./parts";

// Everything here is measured in pixels of the art: a tile of the atlas is 96x108, six to a cell, heights counted from the ground.
const TILE_W = 96, TILE_H = 108;
/** the walkway, and the two faces of the wall, by level */
const BODY = WALL_WIDE.slice(1).map((wide, i) => [WALL_DECK[i + 1], WALL_FOOT, WALL_FOOT + wide] as const);
/** how wide a wall of this level is, in cells */
export const rampartWidth = (level: number) => (level ? BODY[level - 1][2] / 6 : 0);
/** dark, main and light of each look, for what breaks off it: the two palisades, then the masonry */
const WOOD = ["#4d3220", "#7a5230", "#b07c46"];
const PALETTE: Record<StyleId, readonly [readonly string[], readonly string[]]> = {
	classic: [WOOD, ["#4c4a47", "#85806f", "#b3ac94"]],
	ember: [["#2a1b19", "#4a2f26", "#7d5a3a"], ["#26242c", "#47434e", "#76707c"]],
	jade: [WOOD, ["#454641", "#797a6c", "#a5a48f"]],
	bone: [WOOD, ["#474541", "#7a7363", "#c8d3da"]],
	royal: [WOOD, ["#5d5a55", "#a39a82", "#cfc6a8"]],
	crystal: [["#4d4a5c", "#8a8396", "#c3cad8"], ["#2f4d6b", "#5f93b0", "#b4ecf4"]],
};
const DARK = "#171019", EDGE = "#281828";

/** 0 whole, 1 hairline cracks, 2 battlements gone, 3 holes and leaning boards, 4 near ruin, 5 a heap */
export function wallStage(damage: number) {
	return damage <= 0 ? 0 : damage <= .3 ? 1 : damage <= .55 ? 2 : damage <= .8 ? 3 : damage < 1 ? 4 : 5;
}

// Cracks as fractions of the masonry: across from the outer face, and up. Each stage adds its own.
const CRACKS: readonly (readonly (readonly [number, number])[])[][] = [
	[[[.72, .96], [.6, .82], [.66, .7], [.56, .56]], [[.1, .18], [.24, .3], [.2, .44]]],
	[[[.05, .72], [.2, .66], [.22, .52], [.34, .46]], [[.95, .5], [.8, .46], [.72, .34], [.76, .2]]],
	[[[.45, .94], [.4, .72], [.52, .54], [.36, .38], [.42, .1]]],
];
/** squares along the lines, so that the crack keeps to the pixels of the wall */
function crackPath(level: number, stage: number) {
	const [deck, x0, x1] = BODY[level - 1];
	const size = stage === 1 ? 1.5 : 2;
	let d = "";
	for (const set of CRACKS.slice(0, Math.min(3, stage))) for (const line of set) for (let i = 1; i < line.length; i++) {
		const [ax, ay] = line[i - 1], [bx, by] = line[i];
		const from = [x0 + ax * (x1 - x0), ay * deck], to = [x0 + bx * (x1 - x0), by * deck];
		const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]));
		for (let s = 0; s < steps; s++) {
			const x = Math.round(from[0] + (to[0] - from[0]) * s / steps), y = Math.round(from[1] + (to[1] - from[1]) * s / steps);
			d += `M${x} ${TILE_H - y - size}h${size}v${size}h-${size}z`;
		}
	}
	return d;
}
const hole = (x: number, y: number, rx: number, ry: number) =>
	`M${x - rx} ${y - ry * .3}l${rx * .5} -${ry * .7}h${rx * .6}l${rx * .3} ${ry * .4}l${rx * .5} -${ry * .1}l${rx * .1} ${ry}l-${rx * .5} ${ry * .7}h-${rx * .9}l-${rx * .6} -${ry * .6}z`;
function holes(level: number, stage: number) {
	const [deck, x0, x1] = BODY[level - 1];
	const at = (u: number, v: number) => [x0 + u * (x1 - x0), TILE_H - v * deck] as const;
	const spots: [number, number, number, number][] = stage === 3 ? [[.3, .6, 6, 5], [.72, .3, 5, 6]] : [[.3, .62, 7, 6], [.72, .34, 6, 7], [.42, .16, 9, 6], [.8, .74, 5, 4]];
	return spots.map(([u, v, rx, ry]) => { const [x, y] = at(u, v); return { rim: hole(x, y, rx + 1.5, ry + 1.5), dark: hole(x, y, rx, ry) }; });
}

/** The parts of the tile still standing: left, right, bottom and top of each, in art pixels. */
export function standing(level: number, stage: number): [number, number, number, number][] {
	const [deck, x0] = BODY[level - 1];
	if (stage >= 5) return [];
	if (stage < 2) return [[0, TILE_W, 0, TILE_H]];
	if (stage === 4) {
		// the last wall before the heap is still held: the struck corner is gone and so is all that stood on the deck, not the deck under the archers
		return [[0, x0 + 5, 0, deck * .52], [x0 + 4.5, x0 + 10, 0, deck * .76], [x0 + 9.5, TILE_W, 0, deck + .5]];
	}
	// the band of the battlements (the points of a palisade) with pieces knocked out of it
	const lo = deck, hi = WALL_ROWS[level] + 10, wide = WALL_WIDE[level];
	const gaps = ([[.16, .32], [.52, .74]] as const).slice(stage === 2 ? 1 : 0).map(([from, to]) => [Math.round(x0 + wide * from), Math.round(x0 + wide * to)] as [number, number]);
	const parts: [number, number, number, number][] = [[0, TILE_W, 0, lo + .5], [0, TILE_W, hi, TILE_H]];
	let x = 0;
	for (const [from, to] of gaps) { parts.push([x, from, lo, hi + .5]); x = to; }
	parts.push([x, TILE_W, lo, hi + .5]);
	return parts;
}

type Block = { x: number; y: number; w: number; h: number; turn: number; color: number };
/** The heap a fallen wall leaves: as wide as it was, boards from a palisade, blocks from masonry. */
export function rubble(level: number): Block[] {
	const wood = level <= 2, [, x0, x1] = BODY[level - 1], reach = x1 + 6;
	const rows: [number, number, number][] = [[0, reach, 0], [x0 + 1, x1 + 8, 5], [x0 + 8, x1 - 3, 10], ...(level >= 4 ? [[x0 + 14, x1 - 12, 15] as [number, number, number]] : [])];
	return rows.flatMap(([from, to, y], row) => {
		const wide = wood ? 15 : 10;
		const n = Math.max(1, Math.round((to - from) / wide));
		return Array.from({ length: n }, (_, i) => {
			const r = seeded(i + row * 17, level), w = Math.min(reach, wood ? 12 + r * 8 : 7 + r * 5), h = wood ? 3 : 4 + seeded(i, row + 3) * 3;
			const x = Math.max(0, Math.min(reach - w, from + (to - from) * (i + .5) / n - w / 2 + (r - .5) * 4));
			return { x, y, w, h, turn: (seeded(i + 5, row + level) - .5) * (wood ? 46 : 24), color: (i + row) % 3 };
		});
	});
}

const at = (x: number, y: number, w: number, h: number) => ({ position: "absolute" as const, left: x, top: y, width: w, height: h });

/** A puff of dust: squares that drift apart, swell and fade. */
function Dust({ x, y, scale, wide, color, ms }: { x: number; y: number; scale: number; wide: number; color: string; ms: number }) {
	const t = useSharedValue(0);
	const [done, setDone] = useState(false);
	useEffect(() => {
		t.value = withTiming(1, { duration: ms, easing: Easing.out(Easing.quad) });
		const end = setTimeout(() => setDone(true), ms);
		return () => { clearTimeout(end); cancelAnimation(t); };
	}, [t, ms]);
	if (done) return null;
	return <>{Array.from({ length: 7 }, (_, i) => <Speck key={i} t={t} x={x + (i / 6 - .5) * wide} y={y} dx={(i - 3) * .35} dy={-.6 - seeded(i, 9) * 1.4} size={.45 + seeded(i, 2) * .5} scale={scale} color={color} />)}</>;
}
function Speck({ t, x, y, dx, dy, size, scale, color }: { t: { value: number }; x: number; y: number; dx: number; dy: number; size: number; scale: number; color: string }) {
	const style = useAnimatedStyle(() => ({ opacity: .75 * (1 - t.value), transform: [{ translateX: (x + dx * t.value) * scale }, { translateY: (y + dy * t.value) * scale }, { scale: .6 + t.value }] }));
	return <Animated.View testID="rampart-dust" style={[at(0, 0, size * scale, size * scale), { backgroundColor: color }, style]} />;
}

/** Six chips off the face that was struck. */
function Chips({ x, out, scale, colors }: { x: number; out: number; scale: number; colors: readonly string[] }) {
	const t = useSharedValue(0);
	const [done, setDone] = useState(false);
	useEffect(() => {
		t.value = withTiming(.45, { duration: 450, easing: Easing.linear });
		const end = setTimeout(() => setDone(true), 450);
		return () => { clearTimeout(end); cancelAnimation(t); };
	}, [t]);
	if (done) return null;
	return <>{Array.from({ length: 6 }, (_, i) => <Chip key={i} t={t} i={i} x={x} out={out} scale={scale} color={colors[1 + i % 2]} />)}</>;
}
function Chip({ t, i, x, out, scale, color }: { t: { value: number }; i: number; x: number; out: number; scale: number; color: string }) {
	const style = useAnimatedStyle(() => {
		const s = t.value;
		return { transform: [{ translateX: (x + out * (2 + i) * s - .15) * scale }, { translateY: (GROUND - 1.6 - (4 + i % 3) * s + 12 * s * s) * scale }] };
	});
	return <Animated.View testID="rampart-chip" style={[at(0, 0, .3 * scale, .3 * scale), { backgroundColor: color }, style]} />;
}

/**
 * Six finishes in the atlas, with the platform height shared by defenders and torches. The box is 16x18 cells
 * from the outer foot, so the face the raiders hit and the ground line stay put; the east wall is the west one mirrored.
 * `damage` 0..1 is shown in stages down to a heap.
 */
export function Rampart({ damage = 0, level, look, scale, left, right = false, animate = false, heard = animate }: {
	damage?: number; level: number; look: StyleId; scale: number; left: number; right?: boolean; animate?: boolean;
	/** its blows are sounded even where nothing may move (reduced motion) */ heard?: boolean;
}) {
	const tremor = useSharedValue(0);
	const before = useRef(damage);
	const [blow, setBlow] = useState({ n: 0, fell: 0 });
	const edge = right ? left + 16 : left;
	useEffect(() => {
		const was = before.current;
		before.current = damage;
		if (!level || damage <= was) return;
		const breach = damage >= 1;
		if (heard) emitFx({ t: "wallBlow", x: edge, breach });
		if (!animate) return;
		setBlow(b => ({ n: b.n + 1, fell: breach ? b.fell + 1 : b.fell }));
		emitFx({ t: "shake", px: breach ? 3 : 2 });
		// inwards first: away from whoever struck
		const d = right ? -1 : 1;
		tremor.value = withSequence(withTiming(.5 * d, { duration: 45 }), withTiming(-.3 * d, { duration: 60 }), withTiming(.15 * d, { duration: 55 }), withTiming(0, { duration: 80 }));
	}, [damage, level]);
	useEffect(() => () => cancelAnimation(tremor), [tremor]);

	const a = scale / 6;
	const w = TILE_W * a, h = TILE_H * a;
	const base = right ? (left + 16) * scale - w : left * scale;
	const impact = useAnimatedStyle(() => ({ left: base + tremor.value * scale }));
	const torch = campFlame("classic", 1);
	if (!level) return null;
	const colors = PALETTE[look][level <= 2 ? 0 : 1];
	const stage = wallStage(damage);
	const [deck, x0, x1] = BODY[level - 1];
	const row = STYLE_IDS.indexOf(look);
	// art pixels (x from the outer face, y up from the ground) to the box
	const box = (x: number, y: number, bw: number, bh: number) => at(x * a, h - 2 - (y + bh) * a, bw * a, bh * a);
	const block = (b: { x: number; y: number; w: number; h: number; turn: number; color: number }, key: React.Key, testID?: string) =>
		<View key={key} testID={testID} style={[box(b.x, b.y, b.w, b.h), { backgroundColor: colors[b.color], borderColor: EDGE, borderWidth: Math.max(1, a), transform: [{ rotate: `${b.turn}deg` }] }]} />;
	return (
		<View style={{ position: "absolute", left: 0, top: 0 }} {...siegeTag({ siege: "build" })}>
			<Animated.View testID="rampart" style={[{ position: "absolute", top: GROUND * scale - h + 2, width: w, height: h - 2, overflow: "hidden", transform: [{ scaleX: right ? -1 : 1 }] }, impact]}>
				{standing(level, stage).map(([from, to, lo, hi], i) => {
					const win = box(from, lo, to - from, hi - lo);
					return <View key={i} testID="rampart-wall" style={[win, { overflow: "hidden" }]}>
						<Image source={require("../../assets/camp/ramparts.png")} resizeMode="stretch" style={[at(-(level - 1) * w - from * a, -row * h - 2 - win.top, 6 * w, 6 * h), PIXELATED]} />
					</View>;
				})}
				{stage > 0 && stage < 5 && <View testID="rampart-impact" style={at(0, -2, w, h)}>
					<Svg width={w} height={h} viewBox={`0 0 ${TILE_W} ${TILE_H}`}>
						<Path fill={DARK} d={crackPath(level, stage)} />
						{stage >= 3 && holes(level, stage).map((spot, i) => <React.Fragment key={i}>
							<Path fill={colors[2]} d={spot.rim} />
							<Path fill={DARK} d={spot.dark} />
						</React.Fragment>)}
					</Svg>
				</View>}
				{stage >= 3 && stage < 5 && <>
					{[[x0 - 2, 22, 17], ...(stage === 4 ? [[x1 - 5, 26, -24]] : [])].map(([x, long, turn], i) =>
						<View key={"board" + i} testID="rampart-board" style={[box(x, 0, 3.5, long), { backgroundColor: PALETTE.classic[0][1], borderColor: EDGE, borderWidth: Math.max(1, a * .8), transform: [{ rotate: `${turn}deg` }] }]} />)}
					{rubble(level).filter((b, i) => b.y === 0 && i < (stage === 4 ? 4 : 2)).map((b, i) => block({ ...b, w: b.w * .7, h: b.h * .8 }, "foot" + i))}
				</>}
				{stage === 5 && rubble(level).map((b, i) => block(b, i, i ? "rampart-rubble" : "rampart-impact"))}
				{stage < 4 && torch && level >= 4 && <Flame torch animate={animate} scale={scale} sheet={{ ...torch, x: (x1 - 6.5) / 6 - 1.43, y: 18 - (WALL_ROWS[level] + 5) / 6 - 3.2, w: 2.8, h: 3.6 }} />}
			</Animated.View>
			{animate && blow.n > 0 && <Chips key={"chips" + blow.n} x={edge} out={right ? 1 : -1} scale={scale} colors={colors} />}
			{animate && blow.fell > 0 && stage === 5 && <Dust key={"fall" + blow.fell} x={edge + (right ? -1 : 1) * rampartWidth(level) / 2} y={GROUND - 1} wide={rampartWidth(level)} scale={scale} color={colors[2]} ms={800} />}
		</View>
	);
}
