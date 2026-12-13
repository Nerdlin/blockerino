import { useEffect } from "react";
import { useSharedValue, type SharedValue } from "react-native-reanimated";
import { createPersistedSetting, parseIntIn } from "./PersistedSetting";

// How far a piece moves for the distance the finger moves, in percent: 100 is exactly under the finger (the way the
// game always was), more is faster and lighter, less is slower and finer. Used by the drag-and-drop provider.
export const DRAG_SENSITIVITY_MIN = 50;
export const DRAG_SENSITIVITY_MAX = 150;
export const DRAG_SENSITIVITY_DEFAULT = 100;

export const dragSensitivitySetting = createPersistedSetting<number>("DRAG_SENSITIVITY", DRAG_SENSITIVITY_DEFAULT, parseIntIn(DRAG_SENSITIVITY_MIN, DRAG_SENSITIVITY_MAX));

/** A Reanimated shared value holding the current drag gain (1 = exactly under the finger). */
export function useDragGain(): SharedValue<number> {
	const percent = dragSensitivitySetting.use();
	const gain = useSharedValue(percent / 100);
	useEffect(() => {
		gain.value = percent / 100;
	}, [percent, gain]);
	return gain;
}
