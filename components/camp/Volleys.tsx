import { campNow, setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import React, { useContext, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { FoesContext, SpellContext, type Foe } from "@/constants/CampFoes";
import { RALLY, rallied } from "@/constants/HeroSkill";
import { FIRE_ARROW } from "@/constants/SortieGift";
import { BOUNTY, BURN_BLOW, BURN_MS, CHAIN, chainFrom, type Rune } from "@/constants/Runes";
import { deepBlow } from "@/constants/Colossus";
import { coldFrom, shockBlow, SPARK, type Resonance } from "@/constants/Resonance";
import { RHYTHM } from "@/constants/Doctrines";
import type { SharedValue } from "react-native-reanimated";
import { BLADE_MS, BLADE_REACH, BOW_AIM, BOW_RELOAD_MS } from "@/constants/Raids";
import { KEEP_X } from "@/constants/CampWorld";
import { Arrow } from "./arrow";
import { GROUND, styles } from "./parts";
import type { GreedStage } from "./raiders";
import { emitFx } from "@/siege-engine/fx";
import { useSiegeEngineOn } from "@/siege-engine/tag";

/** One archer: where he stands and shoots from, and how far. */
export type Bow = { id: string; x: number; row: number; /** cells of wall over his bow */ over?: number; side: "west" | "east"; reach: number; /** the rune in his tower */ rune?: Rune; /** what it and the wall of his side make together (Resonance.ts) */ resonance?: Resonance; /** what is left of his pause between two arrows (Camp.towerPace) */ pace?: number };
/** A man with a blade at a wall that is broken. */
export type Blade = { id: string; x: number; side: "west" | "east"; power: number };
type Shot = { key: number; rune?: Rune; from: number; row: number; over?: number; x: number; to: number; ms: number };
type Cut = { key: number; x: number };

/** how often they look round, ms; the longest flight of an arrow */
const LOOK_MS = 110, FLIGHT = [260, 720] as const;
const sideOf = (x: number) => (x < KEEP_X ? "west" : "east");

/**
 * The defence at work: every archer draws, picks the nearest raider in his reach and looses, and some of the arrows miss. Nothing
 * else kills from the walls, so a camp with two bows is a camp with two bows. Kept apart from the raid itself: an arrow in
 * the air must not draw the raiders anew.
 */
export function Volleys({ bows, blades, stage, swift, fiery = false, rhythm, blow = 1, bounty, scale, quiet, random = Math.random }: { bows: Bow[]; blades: Blade[]; stage: GreedStage; /** the blessing of the archers */ swift: boolean; /** their arrows burn tonight */ fiery?: boolean; /** the rider quickens those beside him (Doctrines.ts): where he is */ rhythm?: SharedValue<number>; /** blows of a hit, by a gift of the idols (Isles.ts) */ blow?: number; /** a gilded tower has brought one down: a coin at its foot */ bounty?: (x: number) => void; scale: number; quiet: boolean; random?: () => number }) {
	const foes = useContext(FoesContext), spell = useContext(SpellContext);
	const now = useRef({ bows, blades, swift, fiery, spell, random, rhythm, blow, bounty });
	now.current = { bows, blades, swift, fiery, spell, random, rhythm, blow, bounty };
	const [shots, setShots] = useState<Shot[]>([]);
	const [cuts, setCuts] = useState<Cut[]>([]);
	const fighting = stage === "walk" || stage === "attack";
	useEffect(() => {
		if (!foes || !fighting) return;
		const due = new Map<string, number>(), coming = new Map<string, number>(), was = new Map<string, { x: number; v: number }>();
		const timers = new Set<number>();
		const later = (ms: number, run: () => void) => { const id = setTimeout(() => { timers.delete(id); run(); }, ms); timers.add(id); };
		const loosed = new Map<string, number>();
		let n = 0, paid = 0;
		/** a blow on one of them, whatever it was dealt with; the Colossus feels a rune twice */
		const deal = (foe: Foe, damage: number, rune?: Rune) => foe.hurt(foe.kind === "colossus" ? deepBlow(damage, rune) : damage);
		const place = (foe: Foe) => { const air = foe.air?.(); if (air) return air; const x = foe.at(); return x === null ? null : { x, h: 0 }; };
		const look = () => {
			const { bows: archers, blades: men, swift: fast, fiery: burns, spell: cry, random: roll, rhythm: rider, blow: might } = now.current, time = campNow();
			const field = [...foes].flatMap(([key, foe]) => {
				const at = place(foe);
				if (!at) return [];
				const before = was.get(key), v = before ? before.v * .5 + (at.x - before.x) / LOOK_MS * .5 : 0;
				was.set(key, { x: at.x, v: Math.abs(v) > .03 ? 0 : v });
				return [{ key, foe, ...at, v: was.get(key)!.v }];
			});
			for (const bow of archers) {
				// they do not all draw at once
				if (!due.has(bow.id)) due.set(bow.id, time + roll() * 900);
				// whoever hears the cry of the rider does not wait out the old pause
				const called = rallied(cry, bow.x, time), hot = called ? RALLY.bow : rider && Math.abs(rider.value - bow.x) <= RHYTHM.reach ? RHYTHM.bow : 1;
				if (called) due.set(bow.id, Math.min(due.get(bow.id)!, time + BOW_RELOAD_MS * hot));
				if (due.get(bow.id)! > time) continue;
				const mark = field.filter(({ key, foe, x }) => sideOf(x) === bow.side && Math.abs(x - bow.x) <= bow.reach && (coming.get(key) ?? 0) < foe.left())
					.sort((a, b) => Number(!!b.foe.urgent?.()) - Number(!!a.foe.urgent?.()) || Math.abs(a.x - bow.x) - Math.abs(b.x - bow.x))[0];
				if (!mark) continue;
				due.set(bow.id, time + BOW_RELOAD_MS * (fast ? .75 : 1) * (bow.pace ?? 1) * hot * (.85 + roll() * .3));
				// several of them shoot together, and answer one another now and then (the director lets them rest)
				if (archers.length > 1) emitFx({ t: "shout", x: bow.x, who: "archers" });
				const ms = Math.round(Math.max(FLIGHT[0], Math.min(FLIGHT[1], 220 + Math.abs(mark.x - bow.x) * 13)));
				const hit = roll() < BOW_AIM, stray = hit ? 0 : (roll() < .5 ? -1 : 1) * (1.6 + roll() * 2.4);
				const key = ++n, rune = bow.rune, shot = (loosed.get(bow.id) ?? 0) + 1;
				loosed.set(bow.id, shot);
				if (!quiet) setShots(list => [...list, { key, rune, from: bow.x, row: bow.row, over: bow.over, x: mark.x + mark.v * ms + stray, to: hit ? GROUND - 1.6 - mark.h : GROUND - .2, ms }]);
				if (hit) coming.set(mark.key, (coming.get(mark.key) ?? 0) + 1);
				later(ms, () => {
					setShots(list => list.filter(s => s.key !== key));
					if (!hit) return;
					coming.set(mark.key, (coming.get(mark.key) ?? 1) - 1);
					const foe = foes.get(mark.key);
					if (!foe) return;
					// the part of a blow over one goes by chance
					const whole = (burns ? FIRE_ARROW : 1) * might * shockBlow(foe.kind, bow.resonance), damage = Math.floor(whole + 1e-9) + Number(roll() < whole % 1 - 1e-9), at = place(foe)?.x;
					deal(foe, damage, rune);
					if (!rune || at === undefined) return;
					// the storm spark: what he burns with bursts, and whoever is close to it is hurt with him
					if (bow.resonance === "spark") later(BURN_MS, () => {
						const still = foes.get(mark.key), heart = (still && place(still)?.x) ?? at;
						emitFx({ t: "rune", kind: "fire", x: heart });
						for (const near of [...foes.values()]) { const p = place(near); if (near !== still && p && Math.abs(p.x - heart) <= SPARK.reach) { deal(near, SPARK.blow, "fire"); emitFx({ t: "arc", x: heart, toX: p.x }); } }
					});
					if (rune === "fire") later(BURN_MS, () => { const still = foes.get(mark.key); if (still) { deal(still, BURN_BLOW, rune); const x = place(still)?.x; if (x !== undefined) emitFx({ t: "rune", kind: "fire", x }); } });
					else if (rune === "ice") foe.chill?.();
					if (rune === "bolt" || (rune === "ice" && bow.resonance === "conductor")) {
						if (shot % CHAIN.every === 0) {
							const near = [...foes].flatMap(([k, f]) => { const p = place(f); return p ? [{ key: k, x: p.x, foe: f, cold: !!f.cold?.() }] : []; });
							const chain = rune === "bolt" ? chainFrom(near, mark.key, at) : [], struck = new Set([mark.key, ...chain.map((it) => it.key)]);
							let from = at;
							// the superconductor finds two more of those who are cold
							for (const next of [...chain, ...(bow.resonance === "conductor" ? coldFrom(near, struck, at) : [])]) {
								emitFx({ t: "arc", x: from, toX: next.x });
								deal(next.foe, CHAIN.blow, "bolt");
								from = next.x;
							}
						} else if (rune === "bolt") return;
					} else if (rune === "gold" && foe.left() <= 0 && paid < BOUNTY.most) { paid += BOUNTY.coin; now.current.bounty?.(bow.x); }
					emitFx({ t: "rune", kind: rune, x: at });
				});
			}
			for (const man of men) {
				if ((due.get(man.id) ?? 0) > time) continue;
				const mark = field.filter(({ x, h }) => h < 3 && Math.abs(x - man.x) <= BLADE_REACH).sort((a, b) => Math.abs(a.x - man.x) - Math.abs(b.x - man.x))[0];
				if (!mark) continue;
				due.set(man.id, time + BLADE_MS);
				mark.foe.hurt(man.power);
				emitFx({ t: "clash", x: mark.x, by: "blade" });
				if (quiet) continue;
				const key = ++n;
				setCuts(list => [...list, { key, x: mark.x }]);
				later(200, () => setCuts(list => list.filter(c => c.key !== key)));
			}
		};
		const watch = setInterval(look, LOOK_MS);
		return () => { clearInterval(watch); timers.forEach(clearTimeout); setShots([]); setCuts([]); };
	}, [foes, fighting, quiet]);
	return <>
		{shots.map(s => <Arrow key={s.key} once fire={fiery || s.rune === "fire"} rune={s.rune} flight={s.ms} fromX={s.from} target={s.x} row={s.row} over={s.over} targetRow={s.to} dir={s.x > s.from ? 1 : -1} scale={scale} delay={0} />)}
		{cuts.map(c => <View key={"cut" + c.key} testID="melee-impact" style={[styles.actor, { left: (c.x - 1) * scale, top: 21 * scale }]}><Impact scale={scale} /></View>)}
	</>;
}

/** Where a blow lands. The renderer has a flash of its own for it (effects.ts, "clash"). */
export function Impact({ scale }: { scale: number }) {
	if (useSiegeEngineOn()) return null;
	return <Svg width={3*scale} height={2*scale} viewBox="0 0 12 8"><Path fill="#FFF0AD" d="M1 1h2v2H1zM4 3h3v2H4zM8 1h2v1H8zM8 6h3v1H8zM2 6h1v1H2z"/></Svg>;
}
