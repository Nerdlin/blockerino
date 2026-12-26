import React from "react";
import { SheetView } from "./camp/parts";
import type { PeopleSheet } from "@/constants/CampPeople";
import { GRID, GRID_CELL } from "@/constants/GridArt";

/** 0 loaded, 1 empty, 2..6 the arm on its way up (scripts/grid_art.py). Drawn one to one. */
export const CATAPULT: PeopleSheet = GRID.catapult ? { ...GRID.catapult, ppc: GRID_CELL } : { src: require("../assets/camp/catapult.png"), frames: 7, w: 136, h: 105, ppc: 69 / 5.4 };
export function SiegeMachine({ scale, frame }: { scale: number; frame: { value: number } }) {
	return <SheetView full sheet={CATAPULT} scale={scale} frame={frame as React.ComponentProps<typeof SheetView>["frame"]} />;
}
