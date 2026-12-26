import { campNow, setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect, useRef } from "react";
import Svg, { Path } from "react-native-svg";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { arrowFlight } from "@/constants/CampWorld";
import { emitFx } from "@/siege-engine/fx";
import { GROUND, styles } from "./parts";

const REST_MS = 1500;

/**
 * An arrow on its way to `target` (cells): once, or over and over. It tells the world when it leaves the bow and when it lands;
 * `heard` "hit" keeps the release quiet for a caller that sounds it himself, false keeps both (places that are not cells of the world).
 */
export function Arrow({ targetRow = GROUND - 2, fromX, row, scale, delay, dir = -1, target, once = false, flight = 650, heard = true, over = 0 }: { /** the top of the wall it is shot across, cells over the bow */ over?: number; targetRow?: number; target?: number; fromX: number; row: number; scale: number; delay: number; dir?: number; once?: boolean; flight?: number; heard?: boolean | "hit" }) {
	const t = useSharedValue(0);
	const shot = useRef({ fromX, to: target ?? fromX + dir * 34, heard });
	shot.current = { fromX, to: target ?? fromX + dir * 34, heard };
	useEffect(() => {
		t.value = 0;
		const fly = withTiming(1, { duration: flight, easing: Easing.linear });
		t.value = withDelay(delay, once ? fly : withRepeat(withSequence(fly, withDelay(REST_MS, withTiming(0, { duration: 0 }))), -1, false));
		return () => cancelAnimation(t);
	}, [t, delay, once, flight]);
	useEffect(() => {
		let timer: number;
		let due = 0;
		const loose = () => {
			const { fromX: x, to: toX, heard: who } = shot.current;
			if (who === true) emitFx({ t: "arrowLoose", x, toX, flightMs: flight });
			due = campNow() + flight;
			timer = setTimeout(land, flight);
		};
		const land = () => {
			due = 0;
			if (shot.current.heard) emitFx({ t: "arrowHit", x: shot.current.to });
			if (!once) timer = setTimeout(loose, REST_MS);
		};
		timer = setTimeout(loose, delay);
		return () => {
			clearTimeout(timer);
			// what it kills takes it off the picture in the very moment it lands: that hit is still heard
			if (due && campNow() >= due - 30 && shot.current.heard) emitFx({ t: "arrowHit", x: shot.current.to });
		};
	}, [delay, once, flight]);
	const style = useAnimatedStyle(() => {
		const point = arrowFlight((target ?? fromX + dir * 34) - fromX, targetRow - row, t.value, over);
		return {
			opacity: t.value > 0 && t.value < 1 ? 1 : 0,
			transform: [{ translateX: (fromX + point.x) * scale }, { translateY: point.y * scale }, { rotate: `${point.degrees}deg` }, { scaleX: dir }],
		};
	});
	return (
		<Animated.View testID="siege-arrow" style={[styles.actor, { top: row * scale, width: 2.8 * scale, height: scale * .7 }, style]}>
			<Svg width={2.8*scale} height={.7*scale} viewBox="0 0 24 6">
        <Path fill="#231626" d="M0 0h5v1h13V0h3v1h2v1h1v2h-1v1h-2v1h-3V5H5v1H0V4h1V2H0z"/>
        <Path fill="#e6ac55" d="M3 2h16v2H3z"/>
        <Path fill="#f9f5e5" d="M1 1h3v1h2v2H4v1H1V4h2V2H1zM19 1h2v1h2v2h-2v1h-2z"/>
      </Svg>
		</Animated.View>
	);
}
