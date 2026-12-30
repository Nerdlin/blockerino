import { memo, useEffect, useState } from "react";
import { useWindowDimensions } from "react-native";
import Animated, { cancelAnimation, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, Easing } from "react-native-reanimated";
import { getRandomPiece } from "@/constants/Piece";
import { PieceView } from "./PieceView";

const FLIGHT_MS = 2000;

/** What makes one drifting figure differ from the next; the place is a share of the screen, so it survives a resize. */
function newFlight() {
	return {
		piece: getRandomPiece(),
		left: Math.random(),
		top: Math.random(),
		rise: 100 + Math.random() * 50,
		pause: Math.random() * 5000,
	};
}

interface PieceParticleProps {
	blockSize?: number;
	maxOpacity?: number;
}

/** A figure that rises behind the menu, lights up on the first half of the way and fades on the second, again and again. */
export const PieceParticle = memo(function PieceParticle({ blockSize = 28, maxOpacity = 1 }: PieceParticleProps) {
	const screen = useWindowDimensions();
	const [flight] = useState(newFlight);
	const progress = useSharedValue(0);

	useEffect(() => {
		progress.value = 0;
		progress.value = withRepeat(withDelay(flight.pause, withTiming(1, { duration: FLIGHT_MS, easing: Easing.linear })), -1);
		return () => cancelAnimation(progress);
	}, [flight.pause, progress]);

	const drift = useAnimatedStyle(() => ({
		opacity: interpolate(progress.value, [0, 0.5, 1], [0, maxOpacity, 0]),
		transform: [{ translateY: -flight.rise * progress.value }],
	}));

	return (
		<Animated.View style={[{ position: "absolute", pointerEvents: "none", left: flight.left * screen.width, top: flight.top * screen.height }, drift]}>
			<PieceView piece={flight.piece} blockSize={blockSize} />
		</Animated.View>
	);
});
