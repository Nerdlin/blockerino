import { memo } from "react";
import { Image, StyleSheet, View, type ImageSourcePropType } from "react-native";

// The warships of Sea Battle, seen from above: one picture per length and direction (the bow to the left or up), drawn on
// 47 pixels a cell by scripts/moregames_art.py. The gold line of the ship in hand is a picture of its own over the ship.

interface ShipArtProps {
	length: number;
	orientation: "h" | "v";
	selected?: boolean;
}

interface ShipPictures {
	h: ImageSourcePropType;
	v: ImageSourcePropType;
	ringH: ImageSourcePropType;
	ringV: ImageSourcePropType;
}

const SHIPS: Record<number, ShipPictures> = {
	1: { h: require("@/assets/sea/ship-1-h.png"), v: require("@/assets/sea/ship-1-v.png"), ringH: require("@/assets/sea/ship-1-ring-h.png"), ringV: require("@/assets/sea/ship-1-ring-v.png") },
	2: { h: require("@/assets/sea/ship-2-h.png"), v: require("@/assets/sea/ship-2-v.png"), ringH: require("@/assets/sea/ship-2-ring-h.png"), ringV: require("@/assets/sea/ship-2-ring-v.png") },
	3: { h: require("@/assets/sea/ship-3-h.png"), v: require("@/assets/sea/ship-3-v.png"), ringH: require("@/assets/sea/ship-3-ring-h.png"), ringV: require("@/assets/sea/ship-3-ring-v.png") },
	4: { h: require("@/assets/sea/ship-4-h.png"), v: require("@/assets/sea/ship-4-v.png"), ringH: require("@/assets/sea/ship-4-ring-h.png"), ringV: require("@/assets/sea/ship-4-ring-v.png") },
};

function ShipArtComponent({ length, orientation, selected = false }: ShipArtProps) {
	const ship = SHIPS[length] ?? SHIPS[1];
	const vertical = orientation === "v";
	return (
		<View style={styles.box} pointerEvents="none">
			<Image source={vertical ? ship.v : ship.h} style={styles.picture} resizeMode="stretch" fadeDuration={0} />
			{selected ? <Image source={vertical ? ship.ringV : ship.ringH} style={[styles.picture, styles.over]} resizeMode="stretch" fadeDuration={0} /> : null}
		</View>
	);
}

const styles = StyleSheet.create({
	box: { width: "100%", height: "100%" },
	picture: { width: "100%", height: "100%" },
	over: { position: "absolute", left: 0, top: 0 },
});

export default memo(ShipArtComponent);
