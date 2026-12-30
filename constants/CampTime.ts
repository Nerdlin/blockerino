import { AppState, Platform } from "react-native";
import { runOnUI } from "react-native-reanimated";
import { appInFront } from "./Foreground";

// The clock of the Siege. Everything on the island goes by it: the day, the raid, the ship, whatever is being built. While
// the game is not in front it stands still with all its timers, and on the web with the frames of its animations, so the
// day goes on from the very second it was left. The rest of the app keeps the ordinary time.

type Shared = { __campStopped?: number; __campLost?: number };
/** Now, by the clock of the island: ms like Date.now(), less all the time it has stood still. */
export function campNow(): number {
	"worklet";
	const g = globalThis as Shared;
	return (g.__campStopped ?? Date.now()) - (g.__campLost ?? 0);
}

type Timer = { run: () => void; ms: number; due: number; every: boolean; handle?: ReturnType<typeof globalThis.setTimeout> };
const timers = new Map<number, Timer>();
let lastId = 0;
let stopped = false;

function arm(id: number, timer: Timer) {
	timer.handle = globalThis.setTimeout(() => {
		if (timer.every) {
			timer.due = campNow() + timer.ms;
			arm(id, timer);
		} else timers.delete(id);
		timer.run();
	}, Math.max(0, timer.due - campNow()));
}
function start(run: () => void, ms = 0, every: boolean): number {
	const id = ++lastId, timer: Timer = { run, ms, due: campNow() + ms, every };
	timers.set(id, timer);
	if (!stopped) arm(id, timer);
	return id;
}
// They take the place of the global ones in the files of the island: import them under the same names.
export const setTimeout = (run: () => void, ms?: number): number => start(run, ms, false);
export const setInterval = (run: () => void, ms?: number): number => start(run, ms, true);
export function clearTimeout(id?: number): void {
	if (id === undefined) return;
	globalThis.clearTimeout(timers.get(id)?.handle);
	timers.delete(id);
}
export const clearInterval = clearTimeout;

// ---- frames ----------------------------------------------------------------------------------------------------------------
// Reanimated on the web moves things by the time of the frame. A page that comes back after an hour would find every walk
// finished: the time it was away is taken out of that number too.

type Frames = { requestAnimationFrame: (run: FrameRequestCallback) => number; cancelAnimationFrame: (id: number) => void; _getAnimationTimestamp?: () => number };
let framesLost = 0, framesStopped = 0, framed = false;
let request: ((run: FrameRequestCallback) => number) | undefined, cancel: ((id: number) => void) | undefined;
/** The browser's own frames, which come while the island stands still as well: its water and its mist do not freeze behind a menu. */
export const liveFrame = (run: FrameRequestCallback): number => (request ?? requestAnimationFrame)(run);
export const dropFrame = (id: number): void => (cancel ?? cancelAnimationFrame)(id);
const waiting = new Map<number, FrameRequestCallback>();
function takeFrames() {
	if (framed || Platform.OS !== "web" || typeof window === "undefined" || !window.requestAnimationFrame) return;
	framed = true;
	const g = globalThis as unknown as Frames, own = g.requestAnimationFrame.bind(window), ownCancel = g.cancelAnimationFrame.bind(window);
	request = own;
	cancel = ownCancel;
	const moved = new Map<number, number>();
	const run = (id: number, callback: FrameRequestCallback) => own((time) => {
		if (stopped) waiting.set(id, callback);
		else {
			moved.delete(id);
			callback(time - framesLost);
		}
	});
	g.requestAnimationFrame = (callback) => {
		// far from the numbers the browser gives, for whoever cancels a frame of before
		const id = 1e9 + ++lastId;
		if (stopped) waiting.set(id, callback);
		else moved.set(id, run(id, callback));
		return id;
	};
	g.cancelAnimationFrame = (id) => {
		waiting.delete(id);
		ownCancel(moved.get(id) ?? id);
		moved.delete(id);
	};
	if (g._getAnimationTimestamp) g._getAnimationTimestamp = () => (stopped ? framesStopped : performance.now()) - framesLost;
	wake = () => {
		const left = [...waiting];
		waiting.clear();
		for (const [id, callback] of left) moved.set(id, run(id, callback));
	};
}
let wake = () => {};

// ---- standing still ----------------------------------------------------------------------------------------------------------

const listeners = new Set<(stopped: boolean) => void>();
/** Told when the island falls asleep and when it wakes up. */
export function onCampClock(listener: (stopped: boolean) => void): () => void {
	listeners.add(listener);
	return () => void listeners.delete(listener);
}
export const campStopped = () => stopped;

function share(stop: number | undefined, lost: number) {
	const g = globalThis as Shared;
	g.__campStopped = stop;
	g.__campLost = lost;
	// the plain scene of a phone counts in the thread of its pictures too
	if (Platform.OS !== "web") runOnUI((s: number | undefined, l: number) => {
		"worklet";
		(globalThis as Shared).__campStopped = s;
		(globalThis as Shared).__campLost = l;
	})(stop, lost);
}
function set(next: boolean) {
	if (next === stopped) return;
	const g = globalThis as Shared;
	if (next) {
		for (const timer of timers.values()) globalThis.clearTimeout(timer.handle);
		framesStopped = typeof performance === "undefined" ? 0 : performance.now();
		share(Date.now(), g.__campLost ?? 0);
		stopped = true;
	} else {
		share(undefined, (g.__campLost ?? 0) + Date.now() - (g.__campStopped ?? Date.now()));
		if (typeof performance !== "undefined") framesLost += performance.now() - framesStopped;
		stopped = false;
		for (const [id, timer] of timers) arm(id, timer);
		wake();
	}
	listeners.forEach((listener) => listener(next));
}

/** Sets the clock of the island to another one's: the guest of a camp for two lives by the hour of his host. */
export function alignCampClock(now: number, slack = 0) {
	const g = globalThis as Shared, lost = (g.__campStopped ?? Date.now()) - now;
	if (Math.abs(lost - (g.__campLost ?? 0)) <= slack) return;
	share(g.__campStopped, lost);
	if (!stopped) for (const [id, timer] of timers) { globalThis.clearTimeout(timer.handle); arm(id, timer); }
}

/** Why it stands still: it goes on when none of these is left. */
const reasons = new Set<string>();
/** A scene of the camp itself (constants/Cutscene.ts) stops the hour, or slows it, but the sea and the music go on. */
const HEARD = new Set(["scene", "slow", "choice"]);
let hushed = false;
const hushers = new Set<(hushed: boolean) => void>();
/** Told when nothing of the island may be heard any more, and when it may again. */
export function onCampHush(listener: (hushed: boolean) => void): () => void {
	hushers.add(listener);
	return () => void hushers.delete(listener);
}
/** Somebody rides with him: a click into another window does not stop the camp of the other. */
let company = false;
/** The game is put away here, whatever else holds the hour. */
export const campAway = () => reasons.has("away") || reasons.has("app");
export function campInCompany(on: boolean) {
	company = on;
	settle();
}
function settle() {
	const held = [...reasons].filter((reason) => !(company && reason === "blur"));
	set(scenes > 0 && held.length > 0);
	const next = scenes > 0 && held.some((reason) => !HEARD.has(reason));
	if (next === hushed) return;
	hushed = next;
	hushers.forEach((listener) => listener(next));
}
export function holdCamp(reason: string, on: boolean) {
	if (reasons.has(reason) === on) return;
	if (on) reasons.add(reason);
	else reasons.delete(reason);
	settle();
}

let scenes = 0;
let stopWatching = () => {};
/**
 * An island is open: from now on its clock follows the app into the background and back. Returns the way to close it.
 * `alone`: the page has no other window to lose its focus to (the phone's app tells it by itself).
 */
export function openCampClock(alone = false): () => void {
	takeFrames();
	if (!scenes++) stopWatching = watch(alone);
	settle();
	return () => {
		if (--scenes) return;
		stopWatching();
		for (const reason of ["away", "blur"]) reasons.delete(reason);
		settle();
	};
}
function watch(alone: boolean): () => void {
	const look = () => holdCamp("away", !appInFront());
	look();
	const app = AppState.addEventListener("change", (state) => holdCamp("away", state !== "active" || !appInFront()));
	if (Platform.OS !== "web" || typeof window === "undefined" || !window.addEventListener) return () => app?.remove?.();
	const gone = () => holdCamp("away", true);
	// a click into another window: the game is still seen, but nobody is at it
	const blur = () => { if (!alone && !document.hasFocus()) holdCamp("blur", true); };
	const back = () => { holdCamp("blur", false); look(); };
	document.addEventListener("visibilitychange", look);
	window.addEventListener("pagehide", gone);
	window.addEventListener("pageshow", back);
	window.addEventListener("blur", blur);
	window.addEventListener("focus", back);
	return () => {
		app?.remove?.();
		document.removeEventListener("visibilitychange", look);
		window.removeEventListener("pagehide", gone);
		window.removeEventListener("pageshow", back);
		window.removeEventListener("blur", blur);
		window.removeEventListener("focus", back);
	};
}
