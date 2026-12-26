import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";
import { runOnJS, useFrameCallback, useSharedValue } from "react-native-reanimated";

// The scene without WebGL moves hundreds of views by itself. A phone too weak for that did not only stutter: its main thread was
// busy to the last, everything that waited for it (the music, a finger on a button) waited for seconds, and the app stood still.
// So the frames are counted, and where they come too slowly the people of the island keep still, as they do with reduced motion.

/** a frame longer than this, on the average of so many ms, is too slow; the first moment, while everything loads, does not count */
export const SLOW_FRAME_MS = 50, WATCH_MS = 3000, SETTLE_MS = 2000;
/** once found out it stays so for as long as the app runs */
let slow = false;

export function useCalm(on: boolean): boolean {
	const watched = on && Platform.OS !== "web";
	const [calm, setCalm] = useState(slow);
	const spent = useSharedValue(-SETTLE_MS), frames = useSharedValue(0);
	const tell = useCallback(() => { slow = true; setCalm(true); }, []);
	const clock = useFrameCallback(({ timeSincePreviousFrame }) => {
		const ms = timeSincePreviousFrame ?? 16;
		spent.value += ms;
		if (spent.value <= 0) return;
		frames.value += 1;
		if (spent.value < WATCH_MS) return;
		if (spent.value / frames.value > SLOW_FRAME_MS) runOnJS(tell)();
		spent.value = 0;
		frames.value = 0;
	}, false);
	useEffect(() => {
		clock.setActive(watched && !calm);
		return () => clock.setActive(false);
	}, [clock, watched, calm]);
	return watched && calm;
}
