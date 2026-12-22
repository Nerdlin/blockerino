import React, { useEffect, useRef } from "react";
import { View, Text } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Path, Rect } from "react-native-svg";
import { useReducedFx } from "./SkinFx";

function FlyingCoin({ index, size, count, direction, flight }: {
	index: number; size: number; count: SharedValue<number>; direction: SharedValue<number>; flight: SharedValue<number>;
}) {
	const coin = useAnimatedStyle(() => {
		const phase = Math.min(1, Math.max(0, (flight.value - index * 0.15) / (1 - (count.value - 1) * 0.15)));
		const t = direction.value === 1 ? 1 - phase : phase;
		return {
			opacity: index < count.value && phase > 0 && phase < 1 ? 1 : 0,
			transform: [{ translateX: -size * (1.65 + index * 0.16) * t }, { translateY: size * (t * 1.37 - Math.sin(t * Math.PI) * 0.36) }],
		};
	});
	return (
		<Animated.View style={[{ position: "absolute", right: size * 0.4, top: size * 0.41, width: size / 4, height: size / 4, borderRadius: 8, backgroundColor: "#FFCF34", borderWidth: 1, borderColor: "#FFFFAA" }, coin]} />
	);
}

/** An open leather purse. Each visible coin is a unit until the top row fills. */
export default function SiegePurse({ coins, size = 36 }: { coins: number; size?: number }) {
	const reduced = useReducedFx();
	const previous = useRef(coins);
	const flight = useSharedValue(1);
	const count = useSharedValue(1);
	const direction = useSharedValue(1);
	useEffect(() => {
		if (previous.current !== coins && !reduced) {
			count.value = Math.min(3, Math.abs(coins - previous.current));
			direction.value = coins > previous.current ? 1 : -1;
			flight.value = 0;
			flight.value = withTiming(1, { duration: 520 });
		} else flight.value = 1;
		previous.current = coins;
	}, [coins, reduced, direction, count, flight]);
	const style = useAnimatedStyle(() => ({ transform: [{ scale: 1 + Math.sin(flight.value * Math.PI) * direction.value * 0.1 }] }));
	return (
		<View pointerEvents="none" testID="siege-purse" style={{ flexDirection: "row-reverse", alignItems: "center", borderRadius: 9, backgroundColor: "rgba(25,14,29,0.68)" }}>
			<Animated.View style={style}>
				<Svg width={size} height={size} viewBox="0 0 32 32">
					<Path fill="#331D2D" d="M6 2H26V6H23V10H26V13H29V18H31V26H28V29H24V31H8V29H4V26H1V17H3V13H6V10H9V6H6Z" />
					<Path fill="#AD5834" d="M8 4H24V6H21V11H24V15H27V19H29V25H26V28H7V26H4V17H6V14H9V11H11V6H8Z" />
					<Path fill="#69303A" d="M9 5H23V7H9ZM6 17H9V14H23V17H26V24H23V27H9V24H6Z" />
					<Path fill="#F2AD55" d="M7 3H25V5H7ZM8 9H24V11H8ZM5 16H7V23H5ZM9 26H22V28H9Z" />
					{Array.from({ length: Math.min(9, coins) }, (_, i) => {
						const x = 8 + i % 3 * 5 + (Math.floor(i / 3) % 2), y = 22 - Math.floor(i / 3) * 4 - (i % 3 === 1 ? 1 : 0);
						return <React.Fragment key={i}>
							<Rect x={x} y={y} width={5} height={4} rx={1} fill={i % 2 ? "#ED9423" : "#FFBD29"} />
							<Rect x={x} y={y} width={3} height={1} fill="#FFF2A4" />
						</React.Fragment>;
					})}
				</Svg>
			</Animated.View>
			{!reduced && [0, 1, 2].map(index => <FlyingCoin key={index} index={index} size={size} count={count} direction={direction} flight={flight} />)}
			<Text style={{ fontFamily: "SilkscreenBold", color: "#FFE089", fontSize: 14, marginHorizontal: 4 }}>{coins}</Text>
		</View>
	);
}
