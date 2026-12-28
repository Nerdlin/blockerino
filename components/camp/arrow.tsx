import { campNow, setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect, useRef } from "react";
import Svg, { Path } from "react-native-svg";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { arrowFlight } from "@/constants/CampWorld";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import type { Rune } from "@/constants/Runes";
import { GROUND, styles } from "./parts";

/** the head of an arrow from a tower with a rune: light, dark */
const HEAD: Partial<Record<Rune, readonly [string, string]>> = { ice: ["#e4f8ff", "#6fb4dc"], bolt: ["#fff6c8", "#a884f4"], gold: ["#ffe58a", "#e0a13c"] };

const REST_MS = 1500;

/**
 * An arrow on its way to `target` (cells): once, or over and over. It tells the world when it leaves the bow and when it lands;
 * `heard` "hit" keeps the release quiet for a caller that sounds it himself, false keeps both (places that are not cells of the world).
 */
export function Arrow({ targetRow = GROUND - 2, fromX, row, scale, delay, dir = -1, target, once = false, flight = 650, heard = true, over = 0, fire = false, rune }: { /** its head burns */ fire?: boolean; /** it comes from a tower with a rune: the light on its head */ rune?: Rune; /** the top of the wall it is shot across, cells over the bow */ over?: number; targetRow?: number; target?: number; fromX: number; row: number; scale: number; delay: number; dir?: number; once?: boolean; flight?: number; heard?: boolean | "hit" }) {
	const t = useSharedValue(0);
	const shot = useRef({ fromX, to: target ?? fromX + dir * 34, heard, magic: !!rune });
	shot.current = { fromX, to: target ?? fromX + dir * 34, heard, magic: !!rune };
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
			if (shot.current.heard) emitFx({ t: "arrowHit", x: shot.current.to, ...(shot.current.magic && { magic: true }) });
			if (!once) timer = setTimeout(loose, REST_MS);
		};
		timer = setTimeout(loose, delay);
		return () => {
			clearTimeout(timer);
			// what it kills takes it off the picture in the very moment it lands: that hit is still heard
			if (due && campNow() >= due - 30 && shot.current.heard) emitFx({ t: "arrowHit", x: shot.current.to, ...(shot.current.magic && { magic: true }) });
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
		<Animated.View testID="siege-arrow" {...(fire ? siegeTag({ siegeLight: "blaze" }) : null)} style={[styles.actor, { top: row * scale, width: 1.5 * scale, height: scale / 2 }, style]}>
			{/* a pixel of the art to a pixel: a shaft as thick as a bowstring, half a man long */}
			<Svg width={1.5 * scale} height={scale / 2} viewBox="0 0 9 3">
				<Path fill="#c99350" d="M2 1h5v1H2z" />
				<Path fill="#f4efe0" d="M0 0h1v1h1v1H1v1H0V2h1V1H0zM7 1h2v1H7z" />
				{fire ? <><Path fill="#ff8a2a" d="M4 0h4v1H4zM4 2h4v1H4zM3 1h1v1H3z" /><Path fill="#ffe08a" d="M5 0h3v1H5zM6 1h3v1H6zM6 2h1v1H6z" /></>
					: rune && HEAD[rune] ? <><Path fill={HEAD[rune]![1]} d="M5 0h2v1H5zM5 2h2v1H5zM4 1h1v1H4z" /><Path fill={HEAD[rune]![0]} d="M7 0h1v1H7zM5 1h4v1H5zM7 2h1v1H7z" /></>
					: <Path fill="#a9b0bd" d="M6 0h1v1H6zM6 2h1v1H6z" />}
			</Svg>
		</Animated.View>
	);
}
