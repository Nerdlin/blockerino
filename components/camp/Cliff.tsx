import React, { useEffect } from "react";
import { Image, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { siegeTag } from "@/siege-engine/tag";
import { GROUND, PIXELATED } from "./parts";

// The rock the island ends in. The last portal of the east is in the foot of it, and the same wall with the same opening is
// what the rider sees from inside the cave on his way out. Pictures: scripts/cliff-art.py, grown to the grid by scripts/grid_pass.py.
const ROCK = { open: require("../../assets/camp/cliff.png"), sealed: require("../../assets/camp/cliff-sealed.png") };
const FOOT = require("../../assets/camp/cliff-foot.png"), PORTAL = require("../../assets/camp/cliff-portal.png");
const W = 747, H = 341, FOOT_H = 27;
/** the middle of the opening in the picture, and the box of one frame of the portal in it */
const MOUTH = 50, GLOW = { x: 29, y: 254, w: 45, h: 87, frames: 8 };
/** cells of rock behind the opening */
export const CLIFF_CELLS = (W - MOUTH) / 8;

/** `x`: the middle of the opening. The rock lies to the right of it, or to the left when it is turned (`flip`). */
export function Cliff({ x, state, flip, scale, quiet, ground = GROUND }: { x: number; state: "portal" | "open" | "sealed"; flip?: boolean; scale: number; quiet: boolean; ground?: number }) {
	const u = scale / 8, live = state === "portal" && !quiet;
	const t = useSharedValue(0);
	useEffect(() => {
		if (!live) return;
		t.value = withRepeat(withTiming(GLOW.frames - .01, { duration: GLOW.frames * 110, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(t);
	}, [live, t]);
	const turn = useAnimatedStyle(() => ({ transform: [{ translateX: -Math.floor(t.value) * GLOW.w * u }] }));
	const side = flip ? { transform: [{ scaleX: -1 }] } : null;
	const at = (from: number, wide: number) => flip ? x * scale - (from + wide - MOUTH) * u : x * scale + (from - MOUTH) * u;
	return <>
		<View testID="camp-cliff" pointerEvents="none" {...siegeTag({ siege: "back", siegeCold: "no" })} style={{ position: "absolute", left: 0, top: 0 }}>
			<View style={[{ position: "absolute", left: at(0, W), top: ground * scale - H * u, width: W * u, height: H * u }, side]}>
				<Image source={state === "sealed" ? ROCK.sealed : ROCK.open} resizeMode="stretch" style={[{ width: W * u, height: H * u }, PIXELATED]} />
			</View>
			{state === "portal" && <View testID="cliff-portal" {...siegeTag({ siegeLight: "rift" })} style={[{ position: "absolute", left: at(GLOW.x, GLOW.w), top: ground * scale - (H - GLOW.y) * u, width: GLOW.w * u, height: GLOW.h * u, overflow: "hidden" }, side]}>
				<Animated.Image source={PORTAL} resizeMode="stretch" style={[{ width: GLOW.w * GLOW.frames * u, height: GLOW.h * u }, PIXELATED, turn]} />
			</View>}
		</View>
		{/* it goes down before the bank and into the water */}
		<View pointerEvents="none" {...siegeTag({ siege: "bank" })} style={[{ position: "absolute", left: at(0, W), top: ground * scale, width: W * u, height: FOOT_H * u }, side]}>
			<Image source={FOOT} resizeMode="stretch" style={[{ width: W * u, height: FOOT_H * u }, PIXELATED]} />
		</View>
	</>;
}
