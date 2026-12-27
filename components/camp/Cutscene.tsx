import React, { useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { dropFrame, holdCamp, liveFrame } from "@/constants/CampTime";
import { BLINK_MS, cutAt, SLOW_BY, type Cut } from "@/constants/Cutscene";
import { appInFront } from "@/constants/Foreground";
import { AT_ONCE } from "./PixelHud";
import { eyeJumps, lootGaze } from "./HeroLoot";

/** the bars, a share of the height each */
const BAR = .085;
/** The scene of an island is about what stands high behind it: the whole picture sinks under the upper bar, and the water gives way. */
export const cutSinks = (cut: Cut | null, height: number) => (cut?.held ? Math.round(height * BAR) : 0);
// the island may stand still behind it, and all its animations with it: what moves here is the browser's own business
const glide = (what: string, ms: number) => ({ transitionProperty: what, transitionDuration: ms + "ms", transitionTimingFunction: "ease-out" }) as object;

/** Plays a scene over the picture (constants/Cutscene.ts). It goes by the frames that are really drawn, so behind another app it waits. */
export function Cutscene({ cut, words, detail, height, big, done }: { cut: Cut; words: string; /** a quieter line below them */ detail?: string; height: number; big: boolean; done: (skipped: boolean) => void }) {
	const [look, setLook] = useState({ open: false, dark: false, words: false });
	const finish = useRef(done), ended = useRef(false);
	finish.current = done;
	const end = useRef((_skipped: boolean) => {});
	useEffect(() => {
		let handle = 0, last = 0, t = 0, n = 0, was = "";
		ended.current = false;
		if (cut.held) holdCamp("scene", true);
		const clear = () => {
			dropFrame(handle);
			holdCamp("scene", false);
			holdCamp("slow", false);
			if (cut.from !== undefined) { if (cut.far) eyeJumps.value = true; lootGaze.value = -1; }
		};
		end.current = (skipped) => {
			if (ended.current) return;
			ended.current = true;
			clear();
			finish.current(skipped);
		};
		const turn = (now: number) => {
			handle = liveFrame(turn);
			if (!appInFront()) { last = 0; return; }
			t += last ? Math.min(60, now - last) : 0;
			last = now;
			const at = cutAt(cut, t);
			if (at.over) return end.current(false);
			if (cut.slow) holdCamp("slow", at.slow && ++n % SLOW_BY !== 0);
			if (at.eye >= 0) { if (lootGaze.value < 0 && cut.far) eyeJumps.value = true; lootGaze.value = at.eye; }
			const next = { open: true, dark: at.dark, words: at.words }, key = JSON.stringify(next);
			if (key !== was) { was = key; setLook(next); }
		};
		handle = liveFrame(turn);
		const key = (e: KeyboardEvent) => { if (e.repeat || /^(Shift|Control|Alt|Meta)$/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); end.current(true); };
		const web = Platform.OS === "web" && typeof window !== "undefined";
		if (web) window.addEventListener("keydown", key, true);
		return () => { if (web) window.removeEventListener("keydown", key, true); if (!ended.current) { ended.current = true; clear(); } };
	}, [cut]);
	const bar = Math.round(height * BAR);
	return <Pressable testID={"cut-" + cut.id} accessibilityRole="button" accessibilityLabel={words} {...AT_ONCE} onPressIn={() => end.current(true)} style={[StyleSheet.absoluteFill, { zIndex: 12 }]}>
		<View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#07060C", opacity: look.dark ? 1 : 0 }, glide("opacity", BLINK_MS - 40)]} />
		<View pointerEvents="none" style={[{ position: "absolute", left: 0, right: 0, top: 0, height: look.open ? bar : 0, backgroundColor: "#07060C" }, glide("height", 260)]} />
		<View pointerEvents="none" style={[{ position: "absolute", left: 0, right: 0, bottom: 0, height: look.open ? bar : 0, backgroundColor: "#07060C" }, glide("height", 260)]} />
		<View pointerEvents="none" style={[{ position: "absolute", left: 24, right: 24, bottom: bar + Math.round(height * .055), alignItems: "center", opacity: look.words ? 1 : 0 }, glide("opacity", 320)]}>
			<Text testID="cut-words" numberOfLines={1} adjustsFontSizeToFit style={{ color: "#FFE6A8", fontFamily: "SilkscreenBold", fontSize: big ? 30 : 17, lineHeight: big ? 38 : 22, letterSpacing: 2, textAlign: "center", textShadowColor: "#0B0912", textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 }}>{words}</Text>
			{!!detail && <Text testID="cut-detail" numberOfLines={1} adjustsFontSizeToFit style={{ color: "#E9E2D2", fontFamily: "Silkscreen", fontSize: big ? 16 : 11, lineHeight: big ? 22 : 15, textAlign: "center", textShadowColor: "#0B0912", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 }}>{detail}</Text>}
		</View>
	</Pressable>;
}
