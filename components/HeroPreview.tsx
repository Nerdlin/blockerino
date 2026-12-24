import {riderPpc} from "@/constants/SceneScale";
import React from "react";
import { Image, View } from "react-native";
import { PEOPLE } from "@/constants/CampPeople";
import { type HeroWear, heroSheets, saddleOffset } from "@/constants/CampHero";

const PIXELATED = { imageRendering: "pixelated" } as object;

/** The hero standing still (cropped to a part when asked: the rider alone shows a skin better than the whole mount) (the first frame of every layer), `pixel` screen pixels to a pixel of the art. */
export type HeroCrop = { x: number; y: number; w: number; h: number };

export default function HeroPreview({ wear, pixel, crop }: { wear: HeroWear; pixel: number; crop?: HeroCrop }) {
	const names=heroSheets(wear);
 const layers = names.map((name) => PEOPLE[name]);
	const { w, h } = layers[0];
 const ppc=riderPpc(names[0])*.9;
	const f = (pixel * 6) / ppc; // screen pixels to a pixel of the sheet
	const cx = ((crop?.x ?? 0) * ppc) / 6, cy = ((crop?.y ?? 0) * ppc) / 6 + (crop ? saddleOffset(names[0]) : 0); // the window follows the rider down on a low mount
	return (
		<View testID="hero-preview" style={{ width: (crop ? crop.w * pixel : w * f), height: (crop ? crop.h * pixel : h * f), overflow: "hidden" }}>
			{layers.map((layer, i) => (
				<Image key={i} source={layer.src} resizeMode="stretch" style={[{ position: "absolute", left: -cx * f, top: ((i===0?0:saddleOffset(names[0]))-cy) * f, width: layer.w * layer.frames * f, height: layer.h * f }, PIXELATED]} />
			))}
		</View>
	);
}
