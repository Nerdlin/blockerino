import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

// The app is upright; only the camp lies on its side, and there the system itself turns the screen, whichever way the phone
// is held. A build made before this module was added has no way to do that: it shows the scene turned inside an upright screen.
type Turner = typeof import("expo-screen-orientation");
const turner: Turner | null = Platform.OS !== "web" && requireOptionalNativeModule("ExpoScreenOrientation") ? require("expo-screen-orientation") : null;

/** Can the system turn the screen for us? */
export const systemTurns = !!turner;

/** Lies down for the camp: both landscape sides, by the sensor, even when the phone's own rotation is switched off. */
export async function lieDown(): Promise<void> {
	try { await turner?.lockAsync(turner.OrientationLock.LANDSCAPE); } catch {}
}

/** Upright again, for everything outside the camp. */
export async function standUp(): Promise<void> {
	try { await turner?.lockAsync(turner.OrientationLock.PORTRAIT_UP); } catch {}
}
