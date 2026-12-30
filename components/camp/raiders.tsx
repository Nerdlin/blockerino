import { useHitFlash } from "./useHitFlash";
import { campNow, setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import { siegeTag, useSiegeEngineOn } from "@/siege-engine/tag";
import { BREATH_BITE_MS, BREATH_BURNS, burnsAt, GLOOM_LAG, GLOOM_PACE, GLOOM_REACH, pounce, POUNCE_DAMAGE, POUNCE_REACH, small } from "@/constants/MountPowers";
import { BOLT_DAMAGE, STONE_REACH, boltReaches, FoesContext, SpellContext, SweepContext, wardPace, WardsContext } from "@/constants/CampFoes";
import { CHILL, rimePace } from "@/constants/Runes";
import { spellPace } from "@/constants/HeroSkill";
import { GRID, GRID_CELL } from "@/constants/GridArt";
import { GridArt } from "./GridArt";
import { blessing, portalX, type Attacker, type Front } from "@/constants/CampFront";
import { hpOf, RAID_MS } from "@/constants/Raids";
import { RAIDER_RUN, SAFE_MS, SEE_CELLS, WINDUP_MS, freshHunt, grabAt, huntStep, landingFor, occupied, sees, touches, vault, type Attack, type Hunt } from "@/constants/HeroHit";
import { Spot } from "./Spot";
import { HeroLoot, heroSafe, nearerPeer, peersAt, peersSafe, setPeer } from "./HeroLoot";
import { CoopContext } from "@/constants/CoopLink";
import { ACT, DEATH, FoeArt, foeBox, type FoeAct } from "./greed";
import { clash, squadPosition } from "@/constants/Frontier";
import React, { useEffect, useRef } from "react";
import { Image, StyleSheet, View } from "react-native";
import { Impact } from "./Volleys";
import Animated, { Easing, cancelAnimation, runOnJS, useAnimatedStyle, useFrameCallback, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import { BREAK_MS, GUST_MS, gustLanding, MARCH_MS, RAID_RUN, leadTarget, MONSTER_SIZE, type Stand } from "@/constants/CampWorld";
import { GREED_STRIDE, strideAt, TURNS } from "@/constants/Stride";
import { emitFx } from "@/siege-engine/fx";
import { GROUND, seeded, PIXELATED, SheetView, styles } from "./parts";
import { Arrow } from "./arrow";
import { CoinArt, Litter, LitterContext, useLoot } from "./drops";


export type GreedStage = "away" | "walk" | "attack" | "die";

/**
 * One of the creatures that come out of the dark at the walls: it walks in and hits the wall until somebody brings it down, with its own
 * sheet for each (greed-walk, greed-attack, greed-death). `stage` is set from outside so a whole raid moves together; nobody dies by
 * the clock: an arrow, a blade, the fire or the morning has to find him (constants/CampFoes.ts is where they look).
 */
export function Greed(it: React.ComponentProps<typeof Raider>) {
	// the guest of a camp for two sees the host's raiders (CoopRiders.tsx); those at a portal are only a picture
	return React.useContext(CoopContext)?.role === "guest" && it.combat ? null : <Raider {...it} />;
}
function Raider({ mount,galloping,disarm, spat = false, aim, combat, contact, kind = "raider", burning = false, quiet, stage, scale, startAt, endAt, delay, march = MARCH_MS, level, doom, loot = 0, slain, plunder, heroX, manual, pickup }: { /** what the rider sits on */ mount?:string;galloping?:SharedValue<number>;/** a blow lands at `x`; `high` is one that reaches the men on the walls. True when it took something from somebody */ disarm?:(x:number,high:boolean)=>boolean|void; /** the brute has just spat it out */ spat?: boolean; aim?:(id:number,at?:number)=>void; combat?: {front:Front; side:"west"|"east"; hit?:(side:"west"|"east")=>void; gate:number; pikes:boolean; night?:number; down?:boolean; /** how high the top of the wall is */ deck?: number; /** where the first archer behind it stands */ archer?: number; /** a stone of the brute strikes the wall */ batter?:(side:"west"|"east")=>void}; contact?: Contact; kind?: Attacker; burning?: boolean; quiet: boolean; manual?: SharedValue<number>; pickup?: () => void; /** the monarch, whom he goes for */ heroX?: SharedValue<number>; stage: GreedStage; scale: number; startAt: number; endAt: number; /** ms after the call before he sets out */ delay: number; /** ms from the call to the wall */ march?: number; /** how seasoned he is (Raids.hpOf) */ level?: number; /** ms into the attack when he falls by himself: only for a scene that has nobody to fight him */ doom?: number; /** coins he drops */ loot?: number; /** he is down */ slain?: (kind: Attacker, x?: number) => void; /** he stands in the yard of the castle: true when there was a coin to take from the banker */ plunder?: () => boolean }) {
	const coop = React.useContext(CoopContext), foeKey = React.useId();
	const seenAs = useRef<{ act: string; tool: string | 0 }>({ act: "walk", tool: 0 });
	const [fallen, setFallen] = React.useState(false);
	const [hits, setHits] = React.useState(0);
	const hp = hpOf(kind, level);
	const leaper = kind === "hunter";
	const strideTime = kind === "hunter" ? delay + (march - delay) * .72 : march;
	// he has what he came for and runs home with it; once there he is gone, and it with him
	const [laden, setLaden] = React.useState(false);
	const [stolenTool, setStolenTool] = React.useState<Stand | null>(null);
	const [home, setHome] = React.useState(false);
	const recoil = useSharedValue(0);
	/** cells the griffin's wings have thrown him from where he would be */
	const blown = useSharedValue(0);
	/** cells the dark of the bone horse, or the skill of the rider, has held him back */
	const dragged = useSharedValue(0);
	const spell = React.useContext(SpellContext);
	/** the wall he goes for (constants/Runes.ts, Doctrines.ts), and until when an arrow of ice holds him back */
	const wards = React.useContext(WardsContext), ward = combat && wards ? wards[combat.side] : undefined, cold = useSharedValue(0);
	/** the skill of the rider has stopped him where he stands: he neither walks nor strikes */
	const numb = useSharedValue(false);
	/** the picture of him that is seen: it stays while he is stopped */
	const seen = useSharedValue(0);
	const chilled = mount === "bone" && small(kind);
	const dirX = endAt > startAt ? 1 : -1;
	const half = MONSTER_SIZE / 2;
	// he has seen the rider and goes for him (constants/HeroHit.ts)
	const hunt = useSharedValue<Hunt>(freshHunt(startAt + half, dirX));
	const face = useSharedValue(dirX);
	const lift = useSharedValue(0);
	// declared before the frame callbacks: a worklet keeps what was there when it was made
	const frame = useSharedValue(0);
	const [pose, setPose] = React.useState<"walk" | "attack" | null>(null);
	const shownPose = useSharedValue<"walk" | "attack" | null>(null);
	/** he has reared back to strike: he snarls once at that */
	const raging = useSharedValue(false);
	// his blow knocked something loose: from then on he is the thief, drawn by HeroLoot
	const id = startAt + delay;
	const robbed = combat?.front.chase?.by === id;
	const [gone, setGone] = React.useState(false);
	const scorched = useRef(false);
	const fallBack = useRef<number[]>([]);
	// the flash of a blow that had no arrow behind it
	const [impact, setImpact] = React.useState<{ key: number; at: number }>();
	// a wall is lost and the next one is far: he runs there on his legs
	const [running, setRunning] = React.useState(false);
	/** where he stood and struck before the wall gave way */
	const stood = useRef<number>(undefined);
	const x = useSharedValue(startAt);
	const fade = useSharedValue(0);
	const [dropX, setDropX] = React.useState<number | null>(null);
	/** where he is seen, not where the clock of the raid has him */
	const seenAt = () => x.value + MONSTER_SIZE / 2 + blown.value + dragged.value;
	const current = useRef({ fallen, stage, hits });
	current.current = { fallen, stage, hits };
	const told = useRef(slain);
	told.current = slain;
	/** Every blow comes through here, whoever deals it. */
	const pulse = useHitFlash(!quiet);
	const hurt = useRef((damage: number) => { void damage; });
	hurt.current = damage => {
		const man = current.current;
		if (man.fallen || home || gone || (man.stage !== "walk" && man.stage !== "attack")) return;
		if (damage > 0) pulse.hit();
		man.hits += damage;
		if (man.hits < hp) { setHits(man.hits); return; }
		man.fallen = true;
		if (coop?.role === "host") coop.fell(foeKey);
		setDropX(seenAt());
		setFallen(true);
		told.current?.(kind, seenAt());
		emitFx({ t: "foeDown", x: seenAt(), big: kind === "brute" });
	};
	const flash = useRef((key: number) => { void key; });
	flash.current = key => {
		if (quiet) return;
		setImpact({ key, at: seenAt() });
		fallBack.current.push(setTimeout(() => setImpact(undefined), 220));
	};
	useEffect(() => {
		if (stage !== "away") return;
		setGone(false); setFallen(false); setHits(0); setLaden(false); setStolenTool(null); setHome(false);
		scorched.current = false;
		recoil.value = 0;
	}, [stage]);
	useEffect(() => {
		if (doom === undefined || stage !== "attack") return;
		const over = setTimeout(() => hurt.current(99), doom);
		return () => clearTimeout(over);
	}, [doom, stage]);
	useEffect(() => {
		if (!burning || current.current.fallen) return;
		// the blast throws him back a step before the fire has him; the big ones it does not kill at once
		scorched.current = true;
		if (!quiet) recoil.value = withTiming(-dirX, { duration: 140, easing: Easing.out(Easing.quad) });
		const bites = [260 + (delay % 5) * 60, 1500, 2800].map((ms, n) => setTimeout(() => hurt.current(n ? 2 : 4), ms));
		return () => bites.forEach(clearTimeout);
	}, [burning]);
	const strikeResident=React.useRef(disarm);
	strikeResident.current=disarm;
	const rob=React.useRef(plunder);
	rob.current=plunder;
	useEffect(()=>{
		// the hunter has eyes for the crown only; whoever has his hands full thinks of nothing but home
		if(fallen||leaper||laden||!strikeResident.current||(stage!=="attack"&&stage!=="walk"))return;
		let idle=0;
		const tick=setInterval(()=>{
			if(fade.value<=.5||numb.value)return;
			if(strikeResident.current?.(x.value+MONSTER_SIZE/2,false)&&kind!=="brute"){setLaden(true);return;}
			// before the castle, and nobody within reach: the chest of the banker
			if(stage!=="attack"||!battle.current?.down||hunt.value.mode!=="idle"||Math.abs(x.value-endAt)>1)idle=0;
			else if((idle+=100)>1600&&kind!=="brute"&&rob.current?.())setLaden(true);
		},100);
		return ()=>clearInterval(tick);
	},[stage,fallen,laden,fade,x,leaper,endAt,kind]);
	const battle = React.useRef(combat);
	battle.current = combat;
	const leave = React.useContext(LitterContext);
	const strikeRider = (at: number) => {
		const c = battle.current;
		if (!c || !contact || !heroX) return;
		const peer = nearerPeer(at, heroX.value);
		const land = landingFor(peer < 0 ? heroX.value : peersAt.value[peer], at, portalX(c.front, c.side), c.gate, !!c.down);
		// another coin is on its way already: this one lies on the road for whoever is first
		void Promise.resolve(contact(at, c.side, { by: id, kind, land, ...(peer < 0 ? {} : { peer }) })).then(loose => { if (loose) leave?.(land); });
	};
	const snarl = (at: number) => { if (!quiet) emitFx({ t: "snarl", x: at }); };
	const after = useSharedValue(startAt), previousDrag = useSharedValue(0);
	const moved = useSharedValue(0);
	const ticked = useSharedValue(0);
	const theft = combat?.front.chase;
	// the crown is off with one of them: what they came for is taken, and the others drop the fight and walk home
	const [routed, setRouted] = React.useState(false);
	useEffect(() => {
		if (!theft?.crown || theft.slain || theft.paused !== undefined) { setRouted(false); return; }
		const taken = setTimeout(() => setRouted(true), Math.max(0, theft.start + grabAt(theft) - campNow()));
		return () => clearTimeout(taken);
	}, [theft]);
	const hunting = !!contact && !!combat && !!manual && !!heroX && !fallen && !gone && !laden && !routed;
	// nothing to take while he sails, rides with the bomb or is already being robbed
	const away = !!(combat?.front.sailing || combat?.front.bomb);
	const portal = combat ? portalX(combat.front, combat.side) : 0;
	const gate = combat?.gate ?? 0;
	const down = !!combat?.down;
	const inward = gate > portal ? 1 : -1;
	// a rider who hides behind the portal is followed there
	const nearPortal = portal - inward * SEE_CELLS;
	const farWall = leaper ? gate + inward * 260 : down ? gate + inward * 30 : gate - inward;
	const deck = down || !leaper ? 0 : combat?.deck ?? 0;
	/** turns of his legs, and whether it is they that carry him: then the picture goes by the ground he covers */
	const legs = useSharedValue(delay / 700 % 1), treading = useSharedValue(false);
	const stride = kind === "brute" ? 6 : leaper ? 5 : GREED_STRIDE;
	useFrameCallback((now) => {
		// by the clock, not by the frame count
		const time = campNow();
		const dt = ticked.value ? Math.min(60, time - ticked.value) : 16;
		ticked.value = time;
		let h = hunt.value;
		const open = (stage === "walk" || stage === "attack") && fade.value > .6;
		const stands = h.mode === "idle" ? x.value + half + dragged.value : h.x;
		const pace = open && !fallen ? spellPace(spell, kind, stands, time) * wardPace(ward, kind, stands, time, cold.value) : 1;
		numb.value = pace === 0;
		if (pace) seen.value = frame.value;
		else if (h.mode !== "idle") return;
		if (hunting && open && pace) {
			const centre = h.mode === "idle" ? x.value + half + dragged.value : h.x;
			// of several riders he goes for the nearest one
			const other = nearerPeer(centre, heroX!.value), rider = other < 0 ? heroX!.value : peersAt.value[other];
			const held = chilled && Math.abs(centre - rider) < GLOOM_REACH;
			const spied = !away && !!manual!.value && sees({ rider, raider: centre, portal, gate, down, hunter: kind === "hunter" });
			const safe = other >= 0 ? time < peersSafe.value[other] : time < heroSafe.value || !!theft && occupied(theft);
			const bumped = !away && !safe && !!manual!.value && touches({ rider, raider: centre, portal, gate, down, big: kind === "brute" });
			if (spied || bumped || h.mode !== "idle") {
				if (h.mode === "idle") {
					cancelAnimation(x);
					h = freshHunt(centre, face.value);
					dragged.value = 0;
				}
				if (bumped) {
					// they have run into each other: the coin flies at once, and he is thrown back a step
					if (other >= 0) setPeer(peersSafe, other, time + SAFE_MS);
					else heroSafe.value = time + SAFE_MS;
					h = { ...h, mode: "back", t: 0, lift: 0, face: rider < centre ? -1 : 1 };
					runOnJS(strikeRider)(centre);
				}
				const step = huntStep(h, dt * pace * (held ? GLOOM_PACE : 1), {
					seen: spied, rider, big: kind === "brute", ready: !safe && !bumped, hunter: kind === "hunter",
					home: endAt + half, late: Math.abs(endAt + half - h.x) > 28 && stage === "attack" ? RAID_RUN : undefined, lo: Math.min(nearPortal, farWall), hi: Math.max(nearPortal, farWall), wall: deck ? { x: gate, deck } : undefined,
				});
				h = step.hunt;
				hunt.value = h;
				const gone = Math.abs(h.x - half - after.value);
				if (gone < 2) legs.value += gone / strideAt(stride, gone * 1000 / dt, TURNS.greed);
				x.value = after.value = h.x - half;
				previousDrag.value = 0;
				lift.value = h.lift;
				face.value = h.face;
				// the sheet follows what he does: a rear back to be read, then the lunge
				frame.value = h.mode === "wind" ? 1 + Math.min(1, Math.floor(h.t / WINDUP_MS * 2)) : h.mode === "lunge" ? (step.hit || Math.abs(h.x - rider) < 1.5 ? 4 : 3) : h.mode === "back" ? (h.t < 130 ? 5 : 6)
					: quiet ? 0 : Math.floor(legs.value % 1 * ACT);
				if (step.hit) {
					if (other >= 0) setPeer(peersSafe, other, campNow() + SAFE_MS);
					else heroSafe.value = campNow() + SAFE_MS;
					runOnJS(strikeRider)(h.x);
				}
				const next = h.mode === "idle" ? null : h.mode === "wind" || h.mode === "lunge" || h.mode === "back" ? "attack" : "walk";
				if (next !== shownPose.value) {
					shownPose.value = next;
					runOnJS(setPose)(next);
				}
				// how he rears back and what he sounds like say it all: nothing hangs over his head
				const raised = h.mode === "wind" || h.mode === "lunge" || h.mode === "back";
				if (raised !== raging.value) {
					raging.value = raised;
					if (raised) runOnJS(snarl)(h.x);
				}
				return;
			}
		} else if (h.mode !== "idle") {
			hunt.value = freshHunt(h.x, dirX);
			lift.value = 0;
			shownPose.value = null;
			raging.value = false;
			runOnJS(setPose)(null);
		}
		// in the dark of the bone horse he falls behind the clock of the raid, and runs to catch up once he is out of it
		if (chilled && heroX && stage === "walk" && !fallen && Math.abs(x.value + half + dragged.value - heroX.value) < GLOOM_REACH)
			dragged.value = -dirX * Math.min(GLOOM_LAG, Math.abs(dragged.value) + Math.abs(endAt - startAt) / strideTime * dt * (1 - GLOOM_PACE));
		else if (pace < 1) { const by = x.value - after.value; if (Math.abs(by) < 2) dragged.value -= by * (1 - pace); }
		else if (dragged.value) dragged.value = Math.sign(dragged.value) * Math.max(0, Math.abs(dragged.value) - RAID_RUN * .4 * dt / 1000);
		// he looks where he goes; standing, he looks at the wall
		const dx = x.value - after.value;
		after.value = x.value;
		// Use the distance actually covered while slowed and while catching up.
		const travel = Math.abs(dx + dragged.value - previousDrag.value);
		previousDrag.value = dragged.value;
		if (treading.value && !quiet) {
			if (travel < 2) legs.value += travel / strideAt(stride, travel * 1000 / dt, TURNS.greed);
			frame.value = Math.floor(legs.value % 1 * ACT);
		}
		if (Math.abs(dx) > .002 && Math.abs(dx) < 2) {
			face.value = dx > 0 ? 1 : -1;
			moved.value = now.timestamp;
		} else if (now.timestamp - moved.value > 120) face.value = dirX;
	});
	useEffect(() => {
		if (!spat || quiet) return;
		lift.value = 5;
		lift.value = withSequence(withTiming(6.2, { duration: 170, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 380, easing: Easing.in(Easing.quad) }));
	}, [spat, quiet, lift]);
	useEffect(() => {
		if (!robbed || gone) return;
		setGone(true);
		setFallen(true);
	}, [robbed]);
	// the bolt of the ballista goes through him and on; the wings of the griffin only throw him back
	const sweep = React.useContext(SweepContext);
	const swept = useRef(sweep?.id);
	const scorch = useRef<number[]>([]);
	useEffect(() => () => { fallBack.current.forEach(clearTimeout); scorch.current.forEach(clearInterval); }, []);
	useEffect(() => {
		if (!sweep || swept.current === sweep.id) return;
		swept.current = sweep.id;
		if (sweep.kind === "fire") {
			// whoever stands in the strip burns, and whoever walks into it while the ground is alight
			const lit = campNow();
			let bitten = 0;
			const burn = setInterval(() => {
				const now = campNow(), man = current.current;
				if (now - lit > sweep.ms + BREATH_BURNS) { clearInterval(burn); return; }
				if (man.fallen || (man.stage !== "walk" && man.stage !== "attack") || fade.value < .5 || now - bitten < BREATH_BITE_MS) return;
				const at = x.value + half + blown.value + dragged.value;
				if (!burnsAt(sweep, at, now - lit)) return;
				bitten = now;
				scorched.current = true;
				hurt.current(1);
			}, 90);
			scorch.current.push(burn);
			return;
		}
		if (fallen || gone || (stage !== "walk" && stage !== "attack") || fade.value < .5) return;
		const at = x.value + half;
		if (sweep.kind === "bolt") {
			const ms = boltReaches(sweep, at);
			if (ms === null) return;
			fallBack.current.push(setTimeout(() => {
				if (current.current.fallen) return;
				flash.current(sweep.id);
				hurt.current(BOLT_DAMAGE);
			}, ms));
			return;
		}
		if (sweep.kind === "stone") {
			fallBack.current.push(setTimeout(() => { if (Math.abs(seenAt() - sweep.x) <= STONE_REACH) hurt.current(STONE_DAMAGE); }, sweep.ms));
			return;
		}
		const land = gustLanding(at, sweep, portal);
		if (land === null) return;
		const h = hunt.value;
		if (h.mode !== "idle") {
			// on the hunt his place is his own: he lands there, and has to see the rider again
			blown.value = at - land;
			hunt.value = freshHunt(land, h.face);
			x.value = land - half;
			blown.value = withTiming(0, { duration: quiet ? 0 : GUST_MS, easing: Easing.out(Easing.quad) });
		} else {
			// the clock of the raid goes on under him: thrown back he runs to catch up with it
			blown.value = withSequence(withTiming(land - at, { duration: quiet ? 0 : GUST_MS, easing: Easing.out(Easing.quad) }), withDelay(700, withTiming(0, { duration: Math.abs(land - at) / RAID_RUN * 1000, easing: Easing.linear })));
		}
		if (!quiet) lift.value = withSequence(withTiming(1.8, { duration: GUST_MS * .4, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: GUST_MS * .6, easing: Easing.in(Easing.quad) }));
	}, [sweep]);
	const teamClock = React.useRef(0);
	const [exchange, setExchange] = React.useState<{from:number;at:number;weapon:string;time:number}>();
	useEffect(()=>{
		if (!combat || fallen || routed || (stage!=="walk" && stage!=="attack")) return;
		const tick = setInterval(()=>{
			const c=battle.current;
			const now=campNow();
			if (!c || now<teamClock.current || fade.value<.6) return;
			const centre=x.value+MONSTER_SIZE/2;
			const duel=clash(c.front,c.side,centre,kind,now);
			const dir=c.side==="west"?-1:1;
			// through the wall: the spearman stands close behind it, so only the foremost is in his reach
			const past=(centre-c.gate)*dir;
			const spear=c.pikes && !c.down && past>-1 && past<3.6;
			const fire=mount==="fire"&&heroX&&Math.abs(heroX.value-centre)<5&&galloping?.value;
			const seen=centre+dragged.value;
			const bite=mount==="wolf"&&heroX&&small(kind)&&Math.abs(heroX.value-seen)<POUNCE_REACH&&galloping?.value&&pounce(seen,seen<heroX.value?-1:1);
			if(!duel && !spear && !fire && !bite) return;
			const from=duel ? squadPosition(c.front.assault!,now) : c.gate-dir*2.2;
			const weapon=bite?"bite":fire?"fire":duel?.weapon ?? "spear";
			// an arrow is loosed ahead of a walker, where it will be when the arrow gets there
			const walk=current.current.stage==="walk" ? (endAt-startAt)/(Math.max(1,strideTime-delay)/1000) : 0;
			const at=weapon==="arrow" ? leadTarget(centre,walk,650,Math.min(startAt,endAt),Math.max(startAt,endAt)+MONSTER_SIZE/2) : centre;
			if(weapon==="blade") c.hit?.(c.side);
			teamClock.current=now+(weapon==="arrow"?1350:660);
			setExchange({from:from-(weapon==="arrow"?dir*5:0),at,weapon,time:now});
		},85);
		return ()=>clearInterval(tick);
	},[!!combat,stage,fallen,routed,kind,x,fade]);
	useEffect(()=>{
		if(!exchange) return;
		const impact=setTimeout(()=>{
			if(exchange.weapon!=="arrow") emitFx({t:"clash",x:exchange.at,by:exchange.weapon==="bite"?"bite":exchange.weapon==="spear"?"spear":"blade"});
			const damage=exchange.weapon==="blade" && battle.current?.front.assault?.squad?.knight ? (blessing(battle.current.front,"charge")?5:3) : exchange.weapon==="spear"?2:exchange.weapon==="bite"?POUNCE_DAMAGE:1;
			hurt.current(damage);
		},exchange.weapon==="arrow"?650:125);
		const clear=setTimeout(()=>setExchange(undefined),exchange.weapon==="arrow"?660:650);
		return ()=>{clearTimeout(impact);clearTimeout(clear);};
	},[exchange]);
	useEffect(() => { if (stage === "away") setDropX(null); }, [stage]);
	// everybody who fights him finds him here (constants/CampFoes.ts)
	const foes = React.useContext(FoesContext);
	const alive = !fallen && !home && !gone && (stage === "walk" || stage === "attack");
	useLoot(alive && !laden && !routed && (kind === "raider" || kind === "mask"),
		() => fade.value >= .5 && !current.current.fallen ? seenAt() : Infinity,
		(tool) => { setLaden(true); if (tool) setStolenTool(tool); });
	useEffect(() => {
		if (!foes || !alive) return;
		foes.set(foeKey, { kind, look: () => [face.value < 0 ? -1 : 1, seenAs.current.act, seenAs.current.tool, lift.value], at: () => (fade.value < .5 ? null : seenAt()), left: () => (current.current.fallen ? 0 : hp - current.current.hits), urgent: () => laden, hurt: n => hurt.current(n), chill: () => { cold.value = campNow() + CHILL.ms; }, cold: () => campNow() < cold.value || (!!ward?.ice && rimePace(kind, (seenAt() - ward.gate) * ward.out) < 1) });
		return () => { foes.delete(foeKey); };
	}, [foes, foeKey, alive, fade, x, laden, cold, ward]);
	const eff: GreedStage = fallen && stage !== "away" ? "die" : stage;
	/** the day has come and he is still on his feet: back into the dark with him */
	const flees = eff === "die" && !fallen;
	const act: "walk" | "attack" | "die" = eff === "attack" ? running || laden || routed ? "walk" : "attack" : eff === "die" && !flees ? "die" : "walk";
	useEffect(()=>{
    if(!aim || eff!=="attack" || routed) return;
    if(running){
      const tick=setInterval(()=>aim(startAt+delay,x.value+MONSTER_SIZE/2),250);
      return ()=>{clearInterval(tick);aim(startAt+delay);};
    }
    aim(startAt+delay,endAt+MONSTER_SIZE/2);
    return ()=>aim(startAt+delay);
  },[aim,eff,startAt,endAt,delay,running,routed,x]);
	// the archers follow a man who has left his spot
	useEffect(() => {
		if (!aim || !pose) return;
		const tick = setInterval(() => aim(id, x.value + MONSTER_SIZE / 2), 250);
		return () => { clearInterval(tick); aim(id); };
	}, [aim, !!pose]);
	const hunted = useRef(false);
	useEffect(() => {
		// back from a hunt: the legs go again
		if (pose) { hunted.current = true; return; }
		if (!hunted.current || quiet || (eff !== "walk" && eff !== "attack")) return;
		hunted.current = false;
		if (treading.value) return;
		frame.value = 0;
		frame.value = withRepeat(withTiming(ACT - 0.01, { duration: ACT * 105, easing: Easing.linear }), -1, false);
	}, [pose]);
	useEffect(() => {
		cancelAnimation(frame);
		treading.value = !quiet && eff !== "away" && act === "walk";
		// on a hunt his place is the hunt's to set, whatever the raid's clock says
		if (hunt.value.mode !== "idle" && (eff === "walk" || eff === "attack")) {
			fade.value = 1;
			return;
		}
		if (quiet) {
			cancelAnimation(x);
			cancelAnimation(fade);
			x.value = endAt;
			fade.value = eff === "attack" ? 1 : 0;
			frame.value = 0;
			return;
		}
		if ((laden || routed) && !fallen && eff !== "away") {
			// with his hands full he runs; with nothing left to fight for he walks
			const ms = Math.abs(x.value - startAt) / (laden ? RAID_RUN : RAIDER_RUN) * 1000;
			hunt.value = freshHunt(x.value + half, -dirX);
			// whatever he was about to strike is forgotten
			shownPose.value = null;
			raging.value = false;
			setPose(null);
			fade.value = 1;
			x.value = withTiming(startAt, { duration: ms, easing: Easing.linear });
			const back = setTimeout(() => { fade.value = 0; setHome(true); }, ms);
			return () => clearTimeout(back);
		}
		if (eff !== "walk" && eff !== "attack") cancelAnimation(x);
		if (eff !== "attack") {
			stood.current = undefined;
			if (running) setRunning(false);
		}
		const stage = eff;
		if (stage === "away") {
			hunt.value = freshHunt(startAt + MONSTER_SIZE / 2, endAt > startAt ? 1 : -1);
			blown.value = dragged.value = 0;
			x.value = startAt;
			fade.value = 0;
			frame.value = 0;
		} else if (stage === "walk") {
			x.value = startAt;
			fade.value = withDelay(delay, withTiming(1, { duration: 400 }));
			x.value = withDelay(delay, withTiming(endAt, { duration: Math.max(1, strideTime - delay), easing: Easing.linear }));
		} else if (stage === "attack") {
			fade.value = 1;
			frame.value = 0;
			const way = Math.abs(x.value - endAt), breach = fade.value > .5 && way > 5;
			if (stood.current !== undefined && Math.abs(stood.current - endAt) >= 28) {
				if (!running) { setRunning(true); return; }
				stood.current = endAt;
				const ms = way / RAID_RUN * 1000;
				x.value = withDelay(BREAK_MS, withTiming(endAt, { duration: ms, easing: Easing.linear }));
				const there = setTimeout(() => setRunning(false), BREAK_MS + ms + 30);
				return () => clearTimeout(there);
			}
			stood.current = endAt;
			if (running) setRunning(false);
			x.value = breach && way < 28 ? withTiming(endAt, {duration: 950, easing: Easing.linear}) : endAt;
			frame.value = withRepeat(withTiming(ACT - 0.01, { duration: ACT * 100, easing: Easing.linear }), -1, false);
		} else if (flees) {
			fade.value = 1;
			x.value = withTiming(x.value - (endAt > startAt ? 1 : -1) * DAWN_RUN, { duration: DAWN_MS, easing: Easing.in(Easing.quad) });
			fade.value = withDelay(DAWN_MS * .55, withTiming(0, { duration: DAWN_MS * .45 }));
		} else {
			frame.value = 0;
			frame.value = withTiming(DEATH - 0.01, { duration: DEATH * 110, easing: Easing.linear });
			fade.value = withDelay(DEATH * 100, withTiming(0, { duration: 500 }));
		}
	}, [quiet, eff, flees, startAt, endAt, delay, strideTime, act, x, frame, fade, running, laden, routed]);
	const style = useAnimatedStyle(() => ({
		opacity: fade.value,
		transform: [{ translateX: (x.value + recoil.value + blown.value + dragged.value) * scale },
			{ translateY: -(deck && eff !== "die" ? Math.max(lift.value, vault(x.value + half, gate, deck)) : lift.value) * scale },
			// a mirror image at once, never squashed on the way round
			{ scaleX: face.value < 0 ? -1 : 1 }],
	}));
	// the brute stops short of the wall: he throws what he finds there and spits out small ones, who stay when he himself falls
	const [brood, setBrood] = React.useState<{ key: number; x: number }[]>([]);
	const [stone, setStone] = React.useState<{ key: number; x: number; to: number; row: number }>();
	const able = useRef(false);
	able.current = !fallen && !gone && !pose && !running && !routed;
	useEffect(() => {
		if (kind !== "brute") return;
		if (stage !== "attack") { if (stage === "away") setBrood([]); setStone(undefined); return; }
		const timers: number[] = [];
		const later = (ms: number, run: () => void) => timers.push(setTimeout(run, ms));
		BRUTE_THROWS.forEach((ms, n) => later(ms, () => {
			const c = battle.current;
			if (!able.current || !c || c.down) return;
			// the first over the wall at the archer behind it, the next at the wall itself
			const to = n % 2 ? c.gate : c.archer ?? c.gate + dirX * 7, row = GROUND - (n % 2 ? (c.deck ?? 0) * .5 : 1.4);
			if (!quiet) setStone({ key: n, x: x.value + half, to, row });
			later(LIFT_MS, () => { if (able.current && !quiet) emitFx({ t: "stoneThrow", x: x.value + half, toX: to, flightMs: STONE_MS }); });
			later(LIFT_MS + STONE_MS, () => {
				setStone(undefined);
				emitFx({ t: "stoneHit", x: to, row });
				if (n % 2 === 0) strikeResident.current?.(to, true);
				else if (battle.current && !battle.current.down) battle.current.batter?.(battle.current.side);
			});
		}));
		BRUTE_SPITS.forEach((ms, n) => later(ms, () => {
			if (!able.current) return;
			emitFx({ t: "spit", x: x.value + half + dirX * 2 });
			setBrood(list => [...list, { key: n, x: x.value + dirX * 2 }]);
		}));
		return () => timers.forEach(clearTimeout);
	}, [kind, stage, quiet, dirX]);
	const before = dirX > 0 ? gate - MONSTER_SIZE : gate;
	// by its key it stays the same brood when he himself is gone from the picture
	const escort = kind === "brute" && stage !== "away" && <React.Fragment key="brood">
		{brood.map(({ key, x: from }) => <Greed key={"brood" + key} spat stage={stage} startAt={from} endAt={down ? endAt + dirX * (key + 1) * 2.4 : before - dirX * (.4 + key * 2.2)} quiet={quiet} scale={scale} delay={key * 7 + 3}
			{...{ level, heroX, manual, pickup, combat, contact, disarm, aim, slain, plunder }} />)}
		{stone && <Stone key={stone.key} x={stone.x} to={stone.to} row={stone.row} scale={scale} />}
	</React.Fragment>;
	if (gone || home) return <>{escort}</>;
	// the mask comes off with the last blow but one: from that picture on he is one of the others
	const skin = kind === "mask" && hits >= hp - 1 ? "raider" : kind;
	// on the hunt it is the hunt that says what he does, whatever the raid is doing
	const shown: FoeAct = fallen ? act : laden && !stolenTool ? "loot" : pose ?? (kind === "brute" && exchange?.weapon === "blade" ? "attack" : act);
	seenAs.current = { act: shown, tool: stolenTool ?? 0 };
	const carried = stolenTool ? GRID["drop-" + stolenTool] : undefined;
	return (
		<>
			<Animated.View testID={dirX === 1 ? "camp-invader-west" : "camp-invader-east"} style={[styles.actor, foeBox(scale), { top: (GROUND - MONSTER_SIZE) * scale }, style]}>
				<View {...siegeTag({ siegeHit: pulse.lit ? "yes" : undefined })} testID={"camp-"+kind}>
					<FoeArt kind={skin} act={shown} scale={scale} frame={fallen ? frame : seen} />
					{laden && !fallen && stolenTool && carried && <View testID={"greed-tool-" + stolenTool} pointerEvents="none" style={[styles.actor, { left: (MONSTER_SIZE * 0.52) * scale, top: (MONSTER_SIZE * 0.32) * scale, width: carried.w * (scale / GRID_CELL), height: carried.h * (scale / GRID_CELL) }]}>
						<GridArt name={"drop-" + stolenTool} frame={0} k={scale / GRID_CELL} />
					</View>}
					{spell?.kind === "frost" && !fallen && kind !== "brute" && <Ice numb={numb} scale={scale} />}
				</View>
			</Animated.View>
			{exchange && !quiet && (exchange.weapon==="arrow" ?
				<Arrow key={exchange.time} once fromX={exchange.from} target={exchange.at} row={21.5} dir={exchange.at>exchange.from?1:-1} scale={scale} delay={0}/> :
				<View testID="melee-impact" style={[styles.actor,{left:(exchange.at-1)*scale,top:21*scale}]}>
					<Impact scale={scale} />
				</View>)}
			{impact && !quiet && <View testID="melee-impact" style={[styles.actor, { left: (impact.at - 1) * scale, top: 21 * scale }]}>
				<Impact scale={scale} />
			</View>}
			{fallen && scorched.current && !quiet && eff === "die" && <Ablaze scale={scale} x={(dropX ?? endAt + MONSTER_SIZE / 2) - 1} />}
			{escort}
			{fallen && eff === "die" && Array.from({ length: Math.max(loot, stolenTool ? 0 : Number(laden)) }, (_, n, all = Math.max(loot, 1)) =>
				<Litter key={n} quiet={quiet} manual={manual} heroX={heroX} pickup={pickup} scale={scale} x={(dropX ?? endAt + half) + (n - (all - 1) / 2) * 1.2} />)}
		</>
	);
}

/** A stone of the catapult, on everybody it comes down on. */
const STONE_DAMAGE = 2;
/** The brute's work before a wall, ms into the attack: he heaves a stone, spits out a small one, and so on until he falls. */
/** how far a raider gets with the first light behind him, and how long it takes */
const DAWN_RUN = 17, DAWN_MS = 1700;
const every = (from: number, step: number, most = 99) => Array.from({ length: Math.min(most, Math.ceil((RAID_MS.blood - from) / step)) }, (_, i) => from + i * step);
const BRUTE_THROWS = every(700, 2700), BRUTE_SPITS = every(1800, 6400, 3);
const LIFT_MS = 420, STONE_MS = 820;
/** The ice about the feet of one who is frozen fast: a pixel of it is a pixel of the grid. */
const ICE = { src: require("../../assets/camp/skill-ice.png"), w: 30, h: 14 };
function Ice({ numb, scale }: { numb: SharedValue<boolean>; scale: number }) {
	const k = scale / GRID_CELL, style = useAnimatedStyle(() => ({ opacity: numb.value ? 1 : 0 }));
	return <Animated.View testID="foe-ice" style={[{ position: "absolute", left: (MONSTER_SIZE * scale - ICE.w * k) / 2, top: MONSTER_SIZE * scale - ICE.h * k, width: ICE.w * k, height: ICE.h * k }, style]}>
		<Image source={ICE.src} resizeMode="stretch" style={[{ width: ICE.w * k, height: ICE.h * k }, PIXELATED]} />
	</Animated.View>;
}
/** A stone over his head, then on its way in a high arc. */
function Stone({ x, to, row, scale }: { x: number; to: number; row: number; scale: number }) {
	const t = useSharedValue(0);
	useEffect(() => {
		t.value = withDelay(LIFT_MS, withTiming(1, { duration: STONE_MS, easing: Easing.linear }));
		return () => cancelAnimation(t);
	}, [t]);
	const from = GROUND - 8.5;
	const fly = useAnimatedStyle(() => {
		const u = t.value;
		return { transform: [{ translateX: (x + (to - x) * u) * scale }, { translateY: (from + (row - from) * u - 24 * u * (1 - u)) * scale }, { rotate: Math.floor(u * 8) * 90 + "deg" }] };
	});
	return <Animated.View testID="brute-stone" style={[styles.actor, { width: 0, height: 0 }, fly]}><Spot name="rock" x={0} floor={.7} scale={scale} /></Animated.View>;
}


/** A burnt raider goes down with a flame still on it. */
function Ablaze({ scale, x }: { scale: number; x: number }) {
	const [out, setOut] = React.useState(false);
	useEffect(() => {
		const timer = setTimeout(() => setOut(true), 800);
		return () => clearTimeout(timer);
	}, []);
	if (out) return null;
	return <View testID="raider-ablaze" style={[styles.actor, { left: x * scale, top: (GROUND - 3) * scale, width: 2 * scale, height: 3 * scale }]}>
		<BurnPatch scale={scale} quiet={false} index={1} />
	</View>;
}

/** The barrel bursting where it lands: a flash, embers thrown high and wide, a jolt of the ground. */
export function Blast({ x, scale }: { x: number; scale: number }) {
	const t = useSharedValue(0);
	const [done, setDone] = React.useState(false);
	const light = useAnimatedStyle(() => ({ opacity: t.value < .4 ? .012 : 0 }));
	useEffect(() => {
		emitFx({ t: "shake", px: 3 });
		t.value = withTiming(1, { duration: 800, easing: Easing.linear });
		const end = setTimeout(() => setDone(true), 800);
		return () => { clearTimeout(end); cancelAnimation(t); };
	}, [t]);
	const flash = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - t.value * 2.6), transform: [{ scale: .5 + Math.min(1, t.value * 4) * .9 }] }));
	const engine = useSiegeEngineOn();
	if (done) return null;
	// the renderer draws the burst itself (effects.ts) and takes from here only the light of it
	if (engine) return <View testID="barrel-blast" style={[styles.actor, { left: x * scale, top: GROUND * scale }]}>
		<Animated.Image {...siegeTag({ siegeLight: "blast" })} source={require("../../scripts/art/siege/blast.png")} style={[{ position: "absolute", left: -5 * scale, top: -8 * scale, width: 10 * scale, height: 10 * scale }, light]} />
	</View>;
	return <View testID="barrel-blast" style={[styles.actor, { left: x * scale, top: GROUND * scale }]}>
		<Animated.Image {...siegeTag({ siegeLight: "blast" })} source={require("../../scripts/art/siege/blast.png")} style={[PIXELATED, { position: "absolute", left: -5 * scale, top: -8 * scale, width: 10 * scale, height: 10 * scale }, flash]} />
		{Array.from({ length: 14 }, (_, i) => <Ember key={i} t={t} i={i} scale={scale} />)}
	</View>;
}
function Ember({ t, i, scale }: { t: SharedValue<number>; i: number; scale: number }) {
	const style = useAnimatedStyle(() => {
		const s = t.value * .8;
		const vx = (i - 6.5) * 1.7, vy = 9 + seeded(i, 5) * 9;
		return { opacity: 1 - t.value * t.value, transform: [{ translateX: vx * s * scale }, { translateY: -Math.max(0, vy * s - 16 * s * s) * scale - scale }] };
	});
	return <Animated.View testID="barrel-ember" style={[{ position: "absolute", left: 0, top: 0, width: (.3 + i % 3 * .12) * scale, height: (.3 + i % 3 * .12) * scale, backgroundColor: ["#FFF0AD", "#FFA62B", "#FF5A1F"][i % 3] }, style]} />;
}

/** Those who hold the portal while a squad hews at it: they stand before it and give way one by one. */
export function RiftGuards({ portal, dir, n, hits, scale, quiet }: { portal: number; /** the way to the village */ dir: 1 | -1; n: number; /** blows the portal has taken */ hits: number; scale: number; quiet: boolean }) {
	return <View pointerEvents="none" testID="rift-guards" style={StyleSheet.absoluteFill}>
		{Array.from({ length: n }, (_, i) => <Greed key={i} kind={i % 2 ? "raider" : "mask"} stage={hits > i ? "die" : "attack"} quiet={quiet} scale={scale} delay={i * 3}
			startAt={portal - MONSTER_SIZE / 2} endAt={portal + dir * (2.6 - i * 1.3) - MONSTER_SIZE / 2} />)}
	</View>;
}

export function Monster({ index, scale, threat, surge, startAt, endAt, travel = 700 }: { index: number; scale: number; threat: number; surge: number; startAt?: number; endAt?: number; /** how long the walk to the wall takes (ms) */ travel?: number }) {
	const near = useSharedValue(0);
	const lunge = useSharedValue(0);
	const turned = useSharedValue(1);
	const tick = useSharedValue(0);
	const frame = useSharedValue(0);
	useEffect(() => {
		near.value = withTiming(Math.max(0, Math.min(1, threat)), { duration: travel, easing: Easing.inOut(Easing.quad) });
	}, [threat, near, travel]);
	useEffect(() => {
		if (surge <= 0) return;
		lunge.value = withSequence(withTiming(1, { duration: 260, easing: Easing.in(Easing.quad) }), withTiming(0, { duration: 900, easing: Easing.out(Easing.quad) }));
		turned.value = withSequence(withDelay(260, withTiming(-1, { duration: 1 })), withDelay(900, withTiming(1, { duration: 1 })));
	}, [surge, lunge]);
	useEffect(() => {
		tick.value = withDelay(seeded(index, 3) * 300, withRepeat(withTiming(1, { duration: 640, easing: Easing.linear }), -1, false));
		return () => cancelAnimation(tick);
	}, [index, tick]);
	const startX = startAt ?? -6 - index * 4;
	const endX = endAt ?? 2 + index * 3;
	const dirX = endX < startX ? -1 : 1;
	const style = useAnimatedStyle(() => {
		frame.value = Math.min(ACT - 1, Math.floor(tick.value * ACT));
		return {
			opacity: Math.min(1, near.value * 3),
			transform: [{ translateX: (startX + (endX - startX) * near.value + lunge.value * 3 * dirX) * scale }, { scaleX: dirX * turned.value < 0 ? -1 : 1 }],
		};
	});
	return (
		<Animated.View style={[styles.actor, foeBox(scale), { top: (GROUND - MONSTER_SIZE) * scale }, style]}>
			<FoeArt kind="raider" act={surge > 0 ? "attack" : "walk"} scale={scale} frame={frame} />
		</Animated.View>
	);
}

const BURNS = { low: { src: require("../../assets/camp/burn-low.png"), w: 26, h: 17 }, high: { src: require("../../assets/camp/burn-high.png"), w: 42, h: 27 } };
export function BurnPatch({ scale, quiet, index }: { scale: number; quiet: boolean; index: number }) {
	const frame = useSharedValue(index % 8);
	useEffect(() => {
		if (quiet) return;
		frame.value = withRepeat(withTiming(index % 8 + 8, { duration: 640 + index * 17, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(frame);
	}, [frame, index, quiet]);
	// painted for the grid by scripts/bake-fire.mjs: a pixel of it is a pixel of the scene
	const art = index % 3 ? BURNS.low : BURNS.high, unit = scale / 8;
	const shift = useAnimatedStyle(() => ({ transform: [{translateX: -art.w * (Math.floor(frame.value) % 8) * unit}]}));
	return <View {...siegeTag({ siege: "fire", ...(index % 3 ? {} : { siegeLight: "fire" as const }) })} style={[styles.actor, {left: (index * 1.38) * scale + (2 * scale - art.w * unit) / 2, bottom: 0, width: art.w * unit, height: art.h * unit, overflow: "hidden"}]}>
		<Animated.Image source={art.src} resizeMode="stretch" style={[{width: art.w * 8 * unit, height: art.h * unit}, PIXELATED, shift]}/>
	</View>;
}

/** The last two before the cave: they come out when the bomb is near, and are cut down by its escort. */
export function CaveGuard({near, heart, ...props}: Pick<React.ComponentProps<typeof Greed>, "quiet" | "manual" | "heroX" | "scale" | "pickup" | "contact"> & {near: boolean; heart: number}) {
	const [age, setAge] = React.useState(0);
	useEffect(() => {
		if (!near) return;
		const timers = [3500, 5300].map(ms => setTimeout(() => setAge(ms), ms));
		return () => timers.forEach(clearTimeout);
	}, [near]);
	if (!near || age >= 5300) return null;
	return <>{(["mask", "brute"] as const).map((kind, i) =>
		<Greed key={kind} {...props} kind={kind} stage={age >= 3500 ? "die" : "attack"}
			startAt={heart - 3} endAt={heart - 29 + 14 * i} delay={0} doom={3600} loot={1}/>
	)}</>;
}

/** A blow has found the rider. Told back: a coin was knocked off him that nobody is after yet. */
export type Contact = (x: number, side: "west" | "east", who?: Attack) => void | Promise<boolean | undefined>;

export { HeroLoot };
