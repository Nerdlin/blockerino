import { campNow, setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import React, { useEffect, useRef, useState } from "react";
import { Image, View } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import { ASSAULT_MS, DOCK_HP, RIFT_BLOWS, type Assault } from "@/constants/CampFront";
import { GRID, GRID_CELL } from "@/constants/GridArt";
import { BREATH_MS, BREATHS, DOCK_FRAMES, FLARE_MS, isTorn, LASH, lashPose, type LashPose, SINK_MS, squadPose, thrownTo, WHIP_MS, within } from "@/constants/Lash";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { GridThing } from "./GridArt";
import { GROUND, PIXELATED } from "./parts";

// The living portal at the water's edge by the pier (constants/CampFront.ts, DOCK_HP): a hood of dark flesh with one long tentacle
// (constants/Lash.ts). It breathes, whips whoever stands before it, flares when it is hit, tears, sinks, and leaves its remains there
// until a lighthouse is built on them.

/** rows of the picture under the ground line, and the column of its middle (scripts/signature_art.py) */
const UNDER = 5, MIDDLE = 46;
/** rows of its roots under the planks */
const ROOTS_UNDER = 15;
/** how often the scene looks who is near, ms */
const LOOK_MS = 40;

export function DockPortal({ x, left, assault, heroX, rider, throwBack, lit = true, scale, quiet }: {
	x: number; /** blows it still bears */ left: number; /** the squad that has been sent out */ assault?: Assault; heroX: SharedValue<number>;
	/** the rider can be struck now */ rider: boolean; /** the tentacle has caught him: where he lands */ throwBack: (to: number, ms: number) => void; /** the remains are still there: no lighthouse stands on them */ lit?: boolean; scale: number; quiet: boolean;
}) {
	const { src, w, h, frames } = GRID.dock!, k = scale / GRID_CELL, alive = left > 0;
	const [pose, setPose] = useState<LashPose>("rest"), [breath, setBreath] = useState(0), [whips, setWhips] = useState(false);
	const [flare, setFlare] = useState(false), [sinks, setSinks] = useState(false);
	const was = useRef(left), shown = useRef<LashPose>("rest"), near = useRef<number>(undefined);
	useEffect(() => {
		const before = was.current;
		was.current = left;
		if (left >= before || quiet) return;
		setFlare(true);
		const calm = setTimeout(() => setFlare(false), FLARE_MS);
		if (left) return () => clearTimeout(calm);
		setSinks(true);
		const down = setTimeout(() => setSinks(false), FLARE_MS + SINK_MS);
		return () => { clearTimeout(calm); clearTimeout(down); setFlare(false); setSinks(false); };
	}, [left, quiet]);
	useEffect(() => {
		if (!alive || quiet) return;
		const lungs = setInterval(() => setBreath((n) => (n + 1) % BREATHS.length), BREATH_MS);
		return () => clearInterval(lungs);
	}, [alive, quiet]);
	const now = useRef({ rider, throwBack, assault });
	now.current = { rider, throwBack, assault };
	useEffect(() => {
		if (!alive) { shown.current = "rest"; setPose("rest"); return; }
		const look = setInterval(() => {
			const time = campNow(), { rider: there, throwBack: toss, assault: order } = now.current;
			const comes = there && within(heroX.value, x);
			// a round that has begun is ended, whether he has ridden off or not
			if (comes) near.current ??= time;
			else if (near.current !== undefined && lashPose(time - near.current) === "rest") near.current = undefined;
			let next: LashPose = near.current === undefined ? "rest" : lashPose(time - near.current);
			if (next === "rest" && order && order.target !== undefined && within(order.target, x)) next = squadPose(time, order.start + ASSAULT_MS + 2000, RIFT_BLOWS);
			if (next === shown.current) return;
			shown.current = next;
			setPose(next);
			if (next === "wind") emitFx({ t: "growl", x });
			if (next !== "down") return;
			setWhips(true);
			setTimeout(() => setWhips(false), WHIP_MS);
			emitFx({ t: "wallBlow", x: x + LASH.reach - 2, breach: false, tentacle: true, out: 1 });
			emitFx({ t: "shake", px: 3 });
			if (there && within(heroX.value, x)) toss(thrownTo(heroX.value, x), LASH.throwMs);
		}, LOOK_MS);
		return () => clearInterval(look);
	}, [alive, x, heroX]);
	if (!alive && !lit && !sinks) return null;
	const torn = isTorn(left, DOCK_HP), F = DOCK_FRAMES;
	const frame = flare ? F.hurt : !alive ? (sinks ? F.sinks : F.remains) : pose === "wind" ? F.wind : pose === "down" ? (whips ? F.whip : F.down) : torn ? F.torn : F[BREATHS[breath]];
	// the tentacle that has come down lies on the road and not under it: the whole of it heaves up by what is hidden by the grass
	const lift = frame === F.down ? UNDER : 0;
	const part = (from: number, rows: number, tag: object, testID?: string) =>
		<View testID={testID} pointerEvents="none" {...tag} style={{ position: "absolute", left: x * scale - MIDDLE * k, top: GROUND * scale + (from - (h - UNDER) - lift) * k, width: w * k, height: rows * k, overflow: "hidden" }}>
			<Image source={src} resizeMode="stretch" style={[{ position: "absolute", left: -frame * w * k, top: -from * k, width: w * frames * k, height: h * k }, PIXELATED]} />
		</View>;
	return <>
		{/* what it has grown over the planks and down the piles */}
		{(alive || sinks) && <GridThing name="dock-roots" x={x} floor={GROUND + ROOTS_UNDER / GRID_CELL} scale={scale} tag={siegeTag({ siege: "bank" })} />}
		{part(0, h - UNDER, siegeTag({ siege: "build", ...(alive ? { siegeLight: "rift" as const } : {}) }), alive ? "dock-portal-" + (flare ? "hurt" : pose) : "dock-ruins")}
		{/* the slime runs over the edge of the bank */}
		{part(h - UNDER, UNDER, siegeTag({ siege: "bank" }))}
		{alive && left < DOCK_HP && <View testID="dock-portal-hp" style={{ position: "absolute", left: (x - 3) * scale, top: (GROUND - 10) * scale, width: 6 * scale, height: 4, backgroundColor: "#27102E" }}><View style={{ height: 4, width: `${100 * left / DOCK_HP}%`, backgroundColor: "#EE66D6" }} /></View>}
	</>;
}
