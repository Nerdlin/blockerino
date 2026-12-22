import React from "react";
import { Image, View } from "react-native";
import { IMAGES, SHEETS, type ImageArt, type SheetArt } from "@/constants/KingdomArt";

const PIXELATED = { imageRendering: "pixelated" } as object;

export const sheetArt = (name: string): SheetArt | undefined => (SHEETS as Record<string, SheetArt>)[name];
export const imageArt = (name: string): ImageArt | undefined => (IMAGES as Record<string, ImageArt>)[name];

interface PlaceProps {
	/** Screen position of the foot (bottom centre) of the sprite. */
	x: number;
	y: number;
	scale: number;
	flip?: boolean;
	opacity?: number;
	lift?: number;
}

/** One frame of a horizontal strip of square frames, standing on (x, y). */
export const SheetSprite = React.memo(function SheetSprite({ name, frame, x, y, scale, flip, opacity = 1, lift = 0 }: PlaceProps & { name: string; frame: number }) {
	const art = sheetArt(name);
	if (!art) return null;
	const size = art.size * scale;
	const f = ((Math.floor(frame) % art.frames) + art.frames) % art.frames;
	return (
		<View
			pointerEvents="none"
			style={{ position: "absolute", left: 0, top: 0, width: size, height: size, overflow: "hidden", opacity, transform: [{ translateX: x - size / 2 }, { translateY: y - size - lift }, { scaleX: flip ? -1 : 1 }] }}
		>
			<Image source={art.src} resizeMode="stretch" style={[{ width: size * art.frames, height: size, marginLeft: -f * size }, PIXELATED]} />
		</View>
	);
});

/** A single image standing on (x, y). */
export const ImageSprite = React.memo(function ImageSprite({ name, x, y, scale, flip, opacity = 1, lift = 0 }: PlaceProps & { name: string }) {
	const art = imageArt(name);
	if (!art) return null;
	return (
		<Image
			source={art.src}
			resizeMode="stretch"
			style={[{ pointerEvents: "none", position: "absolute", left: 0, top: 0, width: art.w * scale, height: art.h * scale, opacity, transform: [{ translateX: x - (art.w * scale) / 2 }, { translateY: y - art.h * scale - lift }, { scaleX: flip ? -1 : 1 }] }, PIXELATED]}
		/>
	);
});
