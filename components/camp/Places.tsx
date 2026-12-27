import { campNow, setInterval, clearInterval } from "@/constants/CampTime";
import React, { useEffect } from "react";
import { View } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import type { Front } from "@/constants/CampFront";
import { altarAwake, altarHere, altarX, charged, cleansed, cryptHere, cryptLeft, cryptX, cursed, healerHere, healerX, monolithHere, monolithX, NEST_HP, NESTS } from "@/constants/Isles";
import { emitFx } from "@/siege-engine/fx";
import { siegeTag } from "@/siege-engine/tag";
import { GridThing } from "./GridArt";
import { GROUND } from "./parts";

// What makes the islands different from one another (constants/Isles.ts), as it stands in the world: the altar of two idols, the
// cursed crypt with its nests, the monolith of the runes and the tent of the healer.

const Light = ({ kind, x, up, power, scale }: { kind: "rift" | "lantern" | "gem" | "frost" | "fire"; x: number; up: number; power: number; scale: number }) =>
	<View pointerEvents="none" {...siegeTag({ siegeLight: kind })} style={{ position: "absolute", left: x * scale, top: (GROUND - up) * scale, width: 1, height: 1, opacity: power }} />;
/** cells from the middle of the crypt to each nest; the first to break is the one the rider comes to first */
const NEST_AT = [-8.4, 7.6, -3.2] as const;
/** The crypt breathes: something stirs now and then while the rider is near. */
function Haunt({ x, heroX }: { x: number; heroX: SharedValue<number> }) {
	useEffect(() => {
		let next = 0;
		const tick = setInterval(() => {
			if (campNow() < next || Math.abs(heroX.value - x) > 44) return;
			next = campNow() + 1500 + Math.random() * 2400;
			emitFx({ t: "curse", x: x + (Math.random() - .5) * 18, up: 1 + Math.random() * 9 });
		}, 300);
		return () => clearInterval(tick);
	}, [x, heroX]);
	return null;
}

export const Places = React.memo(function Places({ front, heroX, scale, live }: { front: Pick<Front, "island" | "altar" | "days" | "crypt" | "monolith">; heroX: SharedValue<number>; scale: number; live: boolean }) {
	const awake = altarAwake(front), bad = cursed(front), left = cryptLeft(front), at = cryptX(front.island), full = charged(front);
	return <View pointerEvents="none" {...siegeTag({ siege: "build" })} style={{ position: "absolute", left: 0, top: 0 }}>
		{altarHere(front) && <>
			<GridThing name="altar" testID={awake ? "altar-awake" : "altar-asleep"} frame={Number(awake)} x={altarX} scale={scale} />
			{awake && <><Light kind="rift" x={altarX - 4.6} up={6.4} power={.5} scale={scale} /><Light kind="lantern" x={altarX + 5.2} up={6} power={.9} scale={scale} /></>}
		</>}
		{cryptHere(front) && <>
			<GridThing name="crypt" testID={bad ? "crypt-cursed" : "crypt-clean"} frame={Number(!bad)} x={at} scale={scale} />
			{bad ? <Light kind="rift" x={at + 6.4} up={6} power={.7} scale={scale} /> : <Light kind="lantern" x={at + 1.3} up={1} power={1} scale={scale} />}
			{NEST_AT.map((dx, i) => {
				// the blows go to one after the other
				const hp = Math.max(0, Math.min(NEST_HP, left - (NESTS - 1 - i) * NEST_HP));
				return <React.Fragment key={dx}>
					<GridThing name="nest" testID={hp ? hp < NEST_HP ? "nest-open" : "nest-whole" : "nest-dead"} frame={hp ? Number(hp < NEST_HP) : 2} x={at + dx} floor={GROUND + .1} scale={scale} />
					{hp > 0 && <Light kind="rift" x={at + dx} up={2.4} power={hp < NEST_HP ? .75 : .4} scale={scale} />}
				</React.Fragment>;
			})}
			{live && bad && <Haunt x={at} heroX={heroX} />}
		</>}
		{monolithHere(front) && <>
			<GridThing name="monolith" testID={"monolith-" + Math.min(3, front.monolith ?? 0)} frame={Math.min(3, front.monolith ?? 0)} x={monolithX} scale={scale} />
			{(front.monolith ?? 0) > 0 && <Light kind="fire" x={monolithX - .8} up={2.8} power={.3} scale={scale} />}
			{(front.monolith ?? 0) > 1 && <Light kind="frost" x={monolithX - .2} up={6.6} power={.22} scale={scale} />}
			{full && <Light kind="gem" x={monolithX + .4} up={10} power={.9} scale={scale} />}
		</>}
		{healerHere(front) && cleansed(front) && <><GridThing name="healer-tent" testID="healer-tent" x={healerX} scale={scale} /><Light kind="lantern" x={healerX - .3} up={.8} power={1} scale={scale} /></>}
	</View>;
});
