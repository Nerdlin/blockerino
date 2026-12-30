import React, { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View, type GestureResponderEvent } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { createReins, onRein, tellRein } from "@/constants/Reins";

/** Is the picture free of plates and buttons? Then it is steered by one finger anywhere on it. */
export const CleanContext = React.createContext(false);
export const useClean = () => React.useContext(CleanContext);

/** The sheet of glass over the scene that feels the finger. It lies under everything that can be pressed. */
export function Reins({ width }: { width: number }) {
	const start = useRef([0, 0]);
	const second = useRef(false);
	const pulse = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const [reins] = useState(() => {
		let since = 0;
		return createReins(rein => {
			if (rein.t === "ride") {
				if (rein.dir && !since) since = Date.now();
				if (!rein.dir) {
					const left = since + 120 - Date.now();
					since = 0;
					if (left > 0) {
						pulse.current = setTimeout(() => { pulse.current = undefined; tellRein(rein); }, left);
						return;
					}
				}
			}
			tellRein(rein);
		});
	});
	const stopPulse = () => {
		if (pulse.current === undefined) return;
		clearTimeout(pulse.current);
		pulse.current = undefined;
		tellRein({ t: "ride", dir: 0, fast: false });
	};
	const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
	const stop = () => clearInterval(timer.current);
	useEffect(() => {
		const lose = () => { stop(); reins.drop(); stopPulse(); };
		const web = Platform.OS === "web" && typeof window !== "undefined";
		if (web) window.addEventListener("blur", lose);
		return () => { if (web) window.removeEventListener("blur", lose); lose(); };
	}, [reins]);
	const at = (e: GestureResponderEvent) => [e.nativeEvent.pageX, e.nativeEvent.pageY] as const;
	return (
		<View
			testID="camp-reins" style={[StyleSheet.absoluteFill, Platform.OS === "web" && { touchAction: "none", userSelect: "none", cursor: "default" } as object]}
			onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
			onResponderGrant={(e) => {
				// the side is told by the place in the scene, the slide by the way over the glass
				stopPulse();
				reins.down(e.nativeEvent.locationX, 0, Date.now(), width);
				second.current = false;
				start.current = [at(e)[0] - e.nativeEvent.locationX, at(e)[1]];
				stop();
				timer.current = setInterval(() => reins.rest(Date.now(), width), 30);
			}}
			onTouchStart={e => {
				if (e.nativeEvent.touches.length === 2 && !second.current) {
					second.current = true;
					tellRein({ t: "tap" });
				}
			}}
			onTouchEnd={e => { if (e.nativeEvent.touches.length < 2) second.current = false; }}
			onResponderMove={(e) => { if (e.nativeEvent.touches?.length > 1) return; const [x, y] = at(e); reins.move(x - start.current[0], y - start.current[1]); }}
			onResponderRelease={() => { stop(); reins.up(Date.now()); }}
			onResponderTerminate={() => { stop(); reins.drop(); stopPulse(); }}
		/>
	);
}


// drawn for the grid of the canvas, two pixels to a stroke
const CHEVRON = ["##.....", ".##....", "..##...", "...##..", "....##.", ".....##", "....##.", "...##..", "..##...", ".##....", "##....."];

/** Beside the rider while the finger leads him: a dot, and one arrow for a trot, two for a gallop. */
export function ReinMark({ width, height, pixel }: { width: number; height: number; pixel: number }) {
	const [mark, set] = useState<{ dir: -1 | 0 | 1; fast: boolean }>({ dir: 0, fast: false });
	useEffect(() => onRein((rein) => { if (rein.t === "ride") set({ dir: rein.dir, fast: rein.fast }); }), []);
	if (!mark.dir) return null;
	const { dir, fast } = mark, top = Math.round(height * 0.42);
	const dot = (key: string, x: number, y: number, w = 1) => <View key={key} style={{ position: "absolute", left: x * pixel, top: y * pixel, width: w * pixel, height: w * pixel, backgroundColor: "#C9CCD2" }} />;
	const arrow = (n: number, dim: boolean) => (
		<View key={n} style={{ position: "absolute", left: width / 2 + dir * (27 + n * 35) * pixel - 3.5 * pixel, top, opacity: dim ? 0.22 : 0.5, transform: [{ scaleX: dir }], width: 7 * pixel, height: 11 * pixel }}>
			{CHEVRON.flatMap((row, y) => [...row].map((c, x) => c === "#" && dot(`${x}:${y}`, x, y)))}
		</View>
	);
	return <View pointerEvents="none" testID="rein-mark" style={StyleSheet.absoluteFill}>
		<View style={{ position: "absolute", left: width / 2 - 2 * pixel, top: top + 4 * pixel, width: 4 * pixel, height: 4 * pixel, backgroundColor: "#C9CCD2", opacity: 0.45 }} />
		{arrow(0, false)}{arrow(1, !fast)}
	</View>;
}

/** What can be done here, in a few words on the water, and then only the rings in the air are left. */
export function Caption({ text, detail, keys, big, stay = false }: { text: string; detail?: string; /** the key that does it, where there is a keyboard */ keys?: string; big?: boolean; stay?: boolean }) {
	const show = useSharedValue(0);
	useEffect(() => {
		show.value = 0;
		show.value = withTiming(1, { duration: 220, easing: Easing.linear }, () => {
			"worklet";
			if (!stay) show.value = withDelay(2600, withTiming(0, { duration: 700 }));
		});
	}, [text, detail, stay, show]);
	const style = useAnimatedStyle(() => ({ opacity: show.value }));
	const line = (words: string, size: number, color: string) => <Text numberOfLines={1} style={{ color, fontFamily: "Silkscreen", fontSize: size, lineHeight: Math.round(size * 1.35), textAlign: "center", textShadowColor: "#0B0912", textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 2 }}>{words}</Text>;
	return <Animated.View testID="camp-caption" pointerEvents="none" style={[{ position: "absolute", left: 24, right: 24, bottom: 14, alignItems: "center" }, style]}>
		<View style={{ backgroundColor: "rgba(11, 9, 18, 0.78)", borderRadius: 4, borderWidth: 1, borderColor: "rgba(180, 150, 100, 0.35)", paddingHorizontal: 10, paddingVertical: 4, alignItems: "center" }}>
			{line(keys ? `[${keys}] ${text}` : text, big ? 15 : 12, "#F2ECE0")}
			{!!detail && line(detail, big ? 12 : 10, "#C7C0D4")}
		</View>
	</Animated.View>;
}
