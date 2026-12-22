import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, Platform, StatusBar, View } from "react-native";

/** How much of a view the keyboard covers, in the view's own units (a popup may be drawn enlarged). */
export function keyboardOverlap(viewTop: number, viewHeight: number, keyboardTop: number | null, scale: number = 1): number {
	if (keyboardTop === null || viewHeight <= 0) return 0;
	return Math.max(0, Math.min(viewHeight, viewTop + viewHeight - keyboardTop)) / (scale > 0 ? scale : 1);
}

/**
 * The part of a view that lies under the on-screen keyboard, to be given back as its bottom padding.
 *
 * On Android 15 and newer the window stays full size when the keyboard opens (edge to edge), so an input at the bottom of
 * a popup ends up behind it. Where the system still shrinks the window, the view is measured again after its new layout
 * and the overlap comes out as zero. A browser does all this by itself.
 */
export function useKeyboardOverlap(scale: number = 1) {
	const ref = useRef<View>(null);
	const keyboardTop = useRef<number | null>(null);
	const [overlap, setOverlap] = useState(0);

	const measure = useCallback(() => {
		if (Platform.OS === "web") return;
		if (keyboardTop.current === null) { setOverlap(0); return; }
		// Android counts a view's position from under the status bar, but the keyboard's from the top of the screen.
		const above = Platform.OS === "android" ? StatusBar.currentHeight ?? 0 : 0;
		ref.current?.measureInWindow((_x, y, _width, height) => setOverlap(keyboardOverlap(y + above, height, keyboardTop.current, scale)));
	}, [scale]);

	useEffect(() => {
		if (Platform.OS === "web") return;
		const shown = Keyboard.addListener("keyboardDidShow", (event) => { keyboardTop.current = event.endCoordinates.screenY; measure(); });
		const hidden = Keyboard.addListener("keyboardDidHide", () => { keyboardTop.current = null; measure(); });
		return () => { shown.remove(); hidden.remove(); };
	}, [measure]);

	return { ref, onLayout: measure, overlap };
}
