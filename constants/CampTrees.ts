// The big trees behind the camp: two oaks drawn with SpriteCook (scripts/art/siege/narrow, brought to size by scripts/grid_rest.py),
// placed in cells of the 64 x 34 scene grid, standing behind the wall and the tower (only their crowns show). Each tree sways as one plate in the wind.
import type { ImageSourcePropType } from "react-native";

export type TreePlate = { src: ImageSourcePropType; tree: string; plate: number; x: number; y: number; w: number; h: number };

export const TREE_PLATES: readonly TreePlate[] = [
	{ src: require("../assets/camp/tree-a.png"), tree: "a", plate: 0, x: -3.5, y: 3.2, w: 18.5, h: 12.5 },
	{ src: require("../assets/camp/tree-b.png"), tree: "c", plate: 0, x: 49, y: 3.2, w: 18.5, h: 12.5 },
];
