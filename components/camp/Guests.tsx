import { setTimeout, clearTimeout } from "@/constants/CampTime";
import React, { useEffect, useRef, useState } from "react";
import { useSharedValue } from "react-native-reanimated";
import { portalX, type Front } from "@/constants/CampFront";
import type { PeopleSheet } from "@/constants/CampPeople";
import { GRID, GRID_CELL } from "@/constants/GridArt";
import { GUEST_X, guestHere, tidings, type Guest } from "@/constants/Guests";
import { Walker } from "./people";

// The guests of the day (constants/Guests.ts). Each comes out of the wood after the morning, does what he came for, and is gone by dusk.

const sheetOf = (name: string): PeopleSheet => { const { src, w, h, frames } = GRID[name]!; return { src, w, h, frames, ppc: GRID_CELL }; };
const WALKS = { trader: sheetOf("guest-trader-walk"), scout: sheetOf("guest-scout-walk"), minstrel: sheetOf("guest-minstrel-walk") } as const;
const STANDS = { trader: sheetOf("guest-trader"), scout: sheetOf("guest-scout"), minstrel: sheetOf("guest-minstrel") } as const;
/** cells a second: all of them walk, the scout with a longer step */
const PACE: Readonly<Record<Guest, number>> = { trader: 3.2, scout: 4.2, minstrel: 3.2 };
/** ms after the morning that he steps out, and how far from his place that is */
const SETS_OUT_MS = 6000, FROM = 74;

export function DayGuest({ front, day, scale, quiet, here }: {
	front: Front; /** they go home at dusk; only a minstrel who was paid plays on through his night */ day: boolean; scale: number; quiet: boolean;
	/** he has reached his place, or has left it */ here: (id: Guest | null) => void;
}) {
	const visit = guestHere(front), id = visit?.id;
	// he comes from the side he has news of, the others by the western road
	const seen = id === "scout" ? tidings(front)?.side : undefined, east = seen === "east";
	const at = id ? GUEST_X[id] : 0, from = seen ? (portalX(front, seen) + at) / 2 : at - FROM;
	const [out, setOut] = useState(false), [stands, setStands] = useState(false);
	const x = useSharedValue(from), stays = !!visit && (day || (id === "minstrel" && !!visit.paid));
	const tell = useRef(here);
	tell.current = here;
	useEffect(() => {
		setOut(false);
		setStands(false);
		if (!id) return;
		x.value = from;
		const go = setTimeout(() => setOut(true), quiet ? 0 : SETS_OUT_MS);
		return () => clearTimeout(go);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- once for one visit
	}, [id, visit?.day, quiet]);
	useEffect(() => { if (!stays) setStands(false); }, [stays]);
	useEffect(() => {
		tell.current(stands && id ? id : null);
		return () => tell.current(null);
	}, [stands, id]);
	if (!id || !out) return null;
	return <Walker key={visit!.day + id} testID={"guest-" + id} x={x} sheet={WALKS[id]} work={stands ? STANDS[id] : undefined} scale={scale} from={from} to={stays ? at : from} speed={PACE[id]} face={east ? -1 : 1} quiet={quiet}
		onArrive={() => { if (stays) setStands(true); else setOut(false); }} />;
}
