import { campNow, setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { OUTLINES, RAISE_CAP as CAP, RAISE_GAP, RAISE_SHEET, RAISE_SIDE as SIDE, STOREYS, type Outline } from "@/constants/RaiseArt";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { GROUND, PIXELATED } from "./parts";

/** True from the hour `at` on (ms, as Date.now); looked at again when it strikes. */
export function usePast(at: number | undefined) {
	const [past, setPast] = useState(() => at !== undefined && campNow() >= at);
	useEffect(() => {
		const left = at === undefined ? Infinity : at - campNow();
		setPast(left <= 0);
		if (left <= 0 || left === Infinity) return;
		const strike = setTimeout(() => setPast(true), left);
		return () => clearTimeout(strike);
	}, [at]);
	return past;
}

/** How much of a building stands after each step of the work. */
export const RAISED = [0, .38, .72] as const;
/** The step the work is on `age` ms after its first blow, of `ms` in all. */
export const raisedStep = (age: number, ms: number) => age < ms * .25 ? 0 : age < ms * .62 ? 1 : 2;

const SHEET = require("../../assets/kingdom/raise.png");
/** A bay of the scaffold is two cells square, however many pixels the art gives it (constants/RaiseArt.ts); a board is a quarter of it. */
const BAY = 2, BOARD = SIDE / 4;
/** How many bays stand on each other in each column, from the left, over a building `w` x `h` cells of this outline. */
export function storeys(w: number, h: number, shape?: Outline): number[] {
	const cols = Math.max(1, Math.ceil(w / BAY - .2)), tops: readonly number[] = shape ? OUTLINES[shape] : [1], over = (cols * BAY - w) / 2;
	return Array.from({ length: cols }, (_, c) => {
		// the slices of the building that this column stands before
		const from = Math.max(0, Math.floor((c * BAY - over) / w * tops.length + .01)), to = Math.min(tops.length, Math.ceil(((c + 1) * BAY - over) / w * tops.length - .01));
		const top = Math.max(...tops.slice(Math.min(from, tops.length - 1), Math.max(to, from + 1)));
		return Math.min(STOREYS, Math.max(1, Math.ceil(top * h / BAY - .2)));
	});
}
/** What share of the boards is on, `age` ms after the first blow, of `ms` in all. They are always ahead of what grows behind them. */
export function boarded(age: number, ms: number): number {
	const t = age / ms, way = [[.03, 0], [.25, .45], [.62, .8], [.86, 1]] as const;
	if (t <= way[0][0]) return 0;
	for (let i = 1; i < way.length; i++) if (t < way[i][0]) return way[i - 1][1] + (t - way[i - 1][0]) / (way[i][0] - way[i - 1][0]) * (way[i][1] - way[i - 1][1]);
	return 1;
}
/** The boards on column `c` of `rows` bays, in pixels from the ground: storey by storey, and no two columns of a storey at once. */
export const boards = (share: number, c: number, rows: number, most: number) => Math.floor(Math.max(0, Math.min(rows, share * (most + 1) - (c * 5 % 7) / 7)) * SIDE / BOARD) * BOARD;
/** How many times the boards are looked at while the work goes on. */
const LOOKS = 14;
function useBoards(start: number | undefined, ms: number, done: number) {
	const now = () => start === undefined ? boarded(done, Math.max(1, ms)) : boarded(campNow() - start, ms);
	const [share, setShare] = useState(now);
	useEffect(() => {
		setShare(now());
		if (start === undefined) return;
		const timers = Array.from({ length: LOOKS }, (_, i) => start + ms * .9 * (i + 1) / LOOKS - campNow()).filter(left => left > 0).map(left => setTimeout(() => setShare(now()), left));
		return () => timers.forEach(clearTimeout);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [start, ms, done]);
	return share;
}

/** A piece of the sheet: `w` x `h` pixels from (`u`, `v`), its foot `up` pixels over the ground. */
function Piece({ u, v, w, h, x, up, k }: { u: number; v: number; w: number; h: number; x: number; up: number; k: number }) {
	return <View style={{ position: "absolute", left: x * k, bottom: up * k, width: w * k, height: h * k, overflow: "hidden" }}>
		<Image source={SHEET} resizeMode="stretch" style={[{ position: "absolute", left: -u * k, top: -v * k, width: RAISE_SHEET[0] * k, height: RAISE_SHEET[1] * k }, PIXELATED]} />
	</View>;
}
/**
 * The builders' scaffold: a lattice of light timber over the whole outline of what is being built. While the hammers ring boards
 * close it from the ground up; without a `start` nobody is at work, and it stays as far closed as `done` has brought it.
 */
export const Scaffold = React.memo(function Scaffold({ x, w, h, scale, shape, start, done = 0, ms = 0, testID }: { x: number; w: number; h: number; scale: number; /** the building whose outline it follows; a plain block without it */ shape?: Outline; /** the first blow of the hammer; none while nobody is there */ start?: number; /** ms of the work that are done already */ done?: number; ms?: number; testID?: string }) {
	const share = useBoards(start, ms, done), k = BAY * scale / SIDE;
	const rows = React.useMemo(() => storeys(w, h, shape), [w, h, shape]), most = Math.max(...rows), foot = STOREYS * SIDE;
	const wide = rows.length * BAY * scale, high = most * BAY * scale + CAP * k;
	return <View testID={testID} pointerEvents="none" {...siegeTag({ siege: "build", siegeCold: "no" })} style={{ position: "absolute", left: x * scale - wide / 2, top: GROUND * scale - high, width: wide + 2 * k, height: high }}>
		{rows.map((n, c) => {
			const at = c * SIDE, kind = c % 2 * RAISE_GAP, tall = n * SIDE, closed = boards(share, c, n, most), next = (rows[c + 1] ?? 0) * SIDE;
			return <React.Fragment key={c}>
				<Piece u={kind} v={foot - tall} w={SIDE} h={tall} x={at} up={0} k={k} />
				{closed > 0 && <Piece u={2 * RAISE_GAP + kind} v={foot - closed} w={SIDE} h={closed} x={at} up={0} k={k} />}
				<Piece u={kind} v={foot + 2} w={SIDE} h={CAP} x={at} up={tall} k={k} />
				{/* the pole at its open side, where the next column is lower */}
				{next < tall && <Piece u={4 * RAISE_GAP} v={foot - tall} w={2} h={tall - next} x={at + SIDE} up={next} k={k} />}
			</React.Fragment>;
		})}
	</View>;
});

/**
 * What is being built rises from the ground in steps, `h` cells high in the end; every step throws up dust. `start` is the first
 * blow of the hammer, `ms` the length of the work. The children keep their places in the world.
 */
export function Raise({ x, w, h, start, done = 0, ms, scale, quiet, least = 0, children }: { x: number; w: number; h: number; /** none while no builder is there */ start?: number; done?: number; ms: number; /** what stands from the first: something was here before */ least?: number; scale: number; quiet: boolean; children: React.ReactNode }) {
	const at = () => raisedStep(start === undefined ? done : campNow() - start, ms);
	const [step, setStep] = useState(at);
	useEffect(() => {
		setStep(at());
		if (start === undefined) return;
		const timers = [.25, .62].map((part, i) => [start + ms * part - campNow(), i + 1] as const).filter(([left]) => left > 0)
			.map(([left, next]) => setTimeout(() => { setStep(next); if (!quiet) emitFx({ t: "raise", x, w: w * .7 }); }, left));
		// a hair before the scaffold is taken away together with this
		const over = start + ms - campNow() - 40;
		if (over > 0 && !quiet) timers.push(setTimeout(() => emitFx({ t: "built", x }), over));
		return () => timers.forEach(clearTimeout);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [start, done, ms, x, w, quiet]);
	const part = Math.max(least, RAISED[step]);
	if (!part) return null;
	const left = (x - w) * scale, top = (GROUND - h * part) * scale;
	return <View testID="camp-raising" pointerEvents="none" style={{ position: "absolute", left, top, width: 2 * w * scale, height: h * part * scale, overflow: "hidden" }}>
		<View style={{ position: "absolute", left: -left, top: -top, width: 1, height: 1 }}>{children}</View>
	</View>;
}
