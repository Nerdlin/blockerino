import * as Updates from "expo-updates";
import { runOnJS, runOnUI } from "react-native-reanimated";

// Updates.reloadAsync() destroys the UI runtime on one thread while react-native-worklets may still run an animation
// frame in it on another: WorkletsModule.invalidate() never stops its frame queue (0.5.1), and the app dies with a
// SIGSEGV inside Hermes. So the frames are stopped first, and the app restarts once none is left.

type UiGlobal = { requestAnimationFrame: (callback: (time: number) => void) => number; __frameBeforeRestart?: UiGlobal["requestAnimationFrame"] };

/** The frame asked for before the stop still runs; it cannot ask for another one. */
const LAST_FRAME_MS = 100;
/** A UI thread that does not answer must not keep the player on the old version. */
const STOP_TIMEOUT_MS = 1000;

function stopFrames(): Promise<void> {
	return new Promise((resolve) => {
		const timeout = setTimeout(resolve, STOP_TIMEOUT_MS);
		const stopped = () => {
			clearTimeout(timeout);
			setTimeout(resolve, LAST_FRAME_MS);
		};
		runOnUI(() => {
			"worklet";
			const ui = globalThis as unknown as UiGlobal;
			if (!ui.__frameBeforeRestart) {
				ui.__frameBeforeRestart = ui.requestAnimationFrame;
				ui.requestAnimationFrame = () => 0;
			}
			runOnJS(stopped)();
		})();
	});
}

function resumeFrames() {
	runOnUI(() => {
		"worklet";
		const ui = globalThis as unknown as UiGlobal;
		if (ui.__frameBeforeRestart) {
			ui.requestAnimationFrame = ui.__frameBeforeRestart;
			ui.__frameBeforeRestart = undefined;
		}
	})();
}

let restarting = false;

/** Restarts the app (Android, iOS): a downloaded update starts, or the font of another language loads. */
export async function restartApp(): Promise<void> {
	if (restarting) return;
	restarting = true;
	try {
		await stopFrames();
		await Updates.reloadAsync();
	} catch {
		// no restart (a dev client, for example): the app goes on, so the animations must too
		resumeFrames();
		restarting = false;
	}
}
