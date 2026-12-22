import { useEffect } from "react";
import { makeMutable, type SharedValue } from "react-native-reanimated";
import { createPersistedSetting, parseIntIn } from "./PersistedSetting";

// How far a piece moves for the distance the finger moves, in percent: 100 is exactly under the finger (the way the
// game always was), more is faster and lighter, less is slower and finer. Used by the drag-and-drop provider.
export const DRAG_SENSITIVITY_MIN = 50;
export const DRAG_SENSITIVITY_MAX = 150;
export const DRAG_SENSITIVITY_DEFAULT = 100;

export const dragSensitivitySetting = createPersistedSetting<number>("DRAG_SENSITIVITY", DRAG_SENSITIVITY_DEFAULT, parseIntIn(DRAG_SENSITIVITY_MIN, DRAG_SENSITIVITY_MAX));

// One shared value for the whole app, written straight from the setting (not from a React effect: the React Compiler
// leaves mutations of hook results out of effects, which kept the gain at 1 while the slider moved).
const dragGain: SharedValue<number> = makeMutable(DRAG_SENSITIVITY_DEFAULT / 100);
const syncGain = () => {
	dragGain.value = dragSensitivitySetting.get() / 100;
};
dragSensitivitySetting.subscribe(syncGain);

/** A Reanimated shared value holding the current drag gain (1 = exactly under the finger). */
export function useDragGain(): SharedValue<number> {
	useEffect(() => {
		void dragSensitivitySetting.load().then(syncGain);
		syncGain();
	}, []);
	return dragGain;
}
