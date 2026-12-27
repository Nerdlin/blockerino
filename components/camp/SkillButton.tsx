import React from "react";
import { Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { onGlass } from "@/siege-engine/phone/shell";
import type { SkillKind } from "@/constants/HeroSkill";
import type { Supply } from "@/constants/SortieGift";
import { KeyCap } from "./ActionButton";
import { AT_ONCE, PixelFrame, PixelIcon, type HudIconName } from "./PixelHud";

// The skill of the rider under the right thumb: a round medal of pixels, its rim fills as the skill comes back. Beside it, no
// larger than it has to be, the supply that waits for the night.

export const SKILL_ICON: Record<SkillKind, HudIconName> = { cry: "horn", blaze: "flame", frost: "frost", venom: "venom", shade: "shade", dawn: "sun" };
const RIM: Record<SkillKind, readonly [full: string, filling: string]> = {
	cry: ["#FFD469", "#B07A2C"], blaze: ["#FF9A4A", "#A84A28"], frost: ["#A8E6FF", "#4A86B0"], venom: ["#B6E04E", "#5C8A34"], shade: ["#C9A0FF", "#6E48B0"], dawn: ["#FFF0A8", "#C09038"],
};
export const SUPPLY_ICON: Record<Supply, HudIconName> = { arrows: "firearrow", walls: "bricks", volley: "barrel" };

/** pixels of the medal across, and its rings from the outside in */
const SIDE = 24, OUTER = 12, RING = 10.9, FACE = 8.9;
type Dot = { x: number; y: number };
const far = ({ x, y }: Dot) => Math.hypot(x + .5 - SIDE / 2, y + .5 - SIDE / 2);
const DOTS = Array.from({ length: SIDE * SIDE }, (_, i) => ({ x: i % SIDE, y: Math.floor(i / SIDE) }));
const path = (dots: Dot[]) => dots.map(({ x, y }) => `M${x} ${y}h1v1h-1z`).join("");
const FACE_PATH = path(DOTS.filter(d => far(d) < FACE)), EDGE_PATH = path(DOTS.filter(d => (far(d) >= RING && far(d) < OUTER) || (far(d) >= FACE && far(d) < FACE + .01)));
/** the rim, from the top the way a clock goes */
const RIM_DOTS = DOTS.filter(d => far(d) >= FACE && far(d) < RING).map(d => ({ ...d, turn: (Math.atan2(d.x + .5 - SIDE / 2, SIDE / 2 - d.y - .5) / Math.PI / 2 + 1) % 1 })).sort((a, b) => a.turn - b.turn);
/** Steps of the rim: between two of them nothing is drawn anew. */
export const RIM_STEPS = 32;
const rims = new Map<number, string>();
function rim(step: number) {
	let made = rims.get(step);
	if (made === undefined) rims.set(step, made = path(RIM_DOTS.filter(d => d.turn < step / RIM_STEPS)));
	return made;
}

export function SkillButton({ kind, charge, busy, label, onPress, style, px = 3 }: { kind: SkillKind; /** 0..1 */ charge: number; /** it is at work now */ busy: boolean; label: string; onPress: () => void; style: object; /** screen pixels to a pixel of it */ px?: number }) {
	const ready = charge >= 1, size = SIDE * px, [full, filling] = RIM[kind], step = Math.floor(Math.min(1, charge) * RIM_STEPS);
	return <Pressable testID="camp-skill" accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !ready }} accessibilityValue={{ min: 0, max: 100, now: Math.round(charge * 100) }} {...AT_ONCE} hitSlop={8} onPress={onPress} style={{ position: "absolute", ...style }}>
		{({ pressed }) => <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center", opacity: ready || busy || pressed ? 1 : .72, transform: [{ translateY: pressed && ready ? 2 : 0 }] }}>
			<Svg width={size} height={size} viewBox={`0 0 ${SIDE} ${SIDE}`} style={{ position: "absolute", left: 0, top: 0 }}>
				<Path fill={pressed && ready ? "#3B3654" : busy ? "#4A3A2A" : "#1E2134"} fillOpacity={.88} d={FACE_PATH} />
				<Path fill="#171220" d={EDGE_PATH} />
				<Path fill="#4A4462" d={rim(RIM_STEPS)} />
				<Path testID={"skill-rim-" + step} fill={ready ? full : filling} d={rim(step)} />
			</Svg>
			<View style={{ opacity: ready || busy ? 1 : .42 }}><PixelIcon name={SKILL_ICON[kind]} size={9 * px} /></View>
			{!onGlass() && <View style={{ position: "absolute", right: -6, bottom: -4 }}><KeyCap text="E" /></View>}
		</View>}
	</Pressable>;
}

/** What a strong sortie has sent: it lights up in the night it serves in. */
export function SupplyMark({ supply, on, label, onPress, style }: { supply: Supply; on: boolean; label: string; onPress?: () => void; style: object }) {
	return <Pressable testID={"camp-supply-" + supply} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={onPress} style={{ position: "absolute", ...style }}>
		<PixelFrame tone={on ? "gold" : "slate"} style={{ width: 34, height: 34, alignItems: "center", justifyContent: "center" }}><PixelIcon name={SUPPLY_ICON[supply]} size={18} /></PixelFrame>
	</Pressable>;
}
