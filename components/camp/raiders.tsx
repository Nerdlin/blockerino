import { siegeTag } from "@/siege-engine/tag";
import { BREATH_BITE_MS, BREATH_BURNS, burnsAt, GLOOM_LAG, GLOOM_PACE, GLOOM_REACH, pounce, POUNCE_DAMAGE, POUNCE_REACH, small } from "@/constants/MountPowers";
import { BOLT_DAMAGE, STONE_REACH, boltReaches, FoesContext, SweepContext } from "@/constants/CampFoes";
import { blessing, portalX, type Attacker, type Front } from "@/constants/CampFront";
import { SAFE_MS, WINDUP_MS, freshHunt, huntStep, landingFor, sees, vault, type Attack, type Hunt } from "@/constants/HeroHit";
import { Spot } from "./Spot";
import { Bang, HeroLoot, heroSafe } from "./HeroLoot";
import { GREED, IvoryMask } from "./greed";
import { AbyssCreature } from "../IslandArt";
import { clash, squadPosition } from "@/constants/Frontier";
import React, { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import Animated, { Easing, cancelAnimation, runOnJS, useAnimatedStyle, useFrameCallback, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import { BREAK_MS, GUST_MS, gustLanding, MARCH_MS, RAID_RUN, leadTarget, MONSTER_SIZE } from "@/constants/CampWorld";
import { emitFx } from "@/siege-engine/fx";
import { GROUND, seeded, PIXELATED, SheetView, styles } from "./parts";
import { Arrow } from "./arrow";
import { Litter } from "./drops";

export { GREED, IvoryMask };

export type GreedStage = "away" | "walk" | "attack" | "die";

/**
 * One of the creatures that come out of the dark at the walls: it walks in, hits the wall and is struck down, with its own sheet for each
 * (greed-walk, greed-attack, greed-death). `stage` is set from outside so a whole raid moves together.
 */
export function Greed({ bow, mount,galloping,disarm, spat = false, aim, combat, contact, kind = "raider", burning = false, elapsed = 0, quiet, stage, scale, startAt, endAt, delay, dieAfter, heroX, strike, manual, pickup }: { /** the nearest archer of this flank, who is seen to kill it; without one the blow is shown where it falls */ bow?: { x: number; row: number; over?: number }; /** what the rider sits on */ mount?:string;galloping?:SharedValue<number>;/** a blow lands at `x`; `high` is one that reaches the men on the walls */ disarm?:(x:number,high:boolean)=>void; /** the brute has just spat it out */ spat?: boolean; aim?:(id:number,at?:number)=>void; combat?: {front:Front; side:"west"|"east"; hit?:(side:"west"|"east")=>void; gate:number; pikes:boolean; night?:number; down?:boolean; /** how high the top of the wall is */ deck?: number; /** where the first archer behind it stands */ archer?: number}; contact?: Contact; kind?: Attacker; burning?: boolean; elapsed?: number; quiet: boolean; manual?: SharedValue<number>; pickup?: () => void; strike?: number; /** the monarch: a creature he stands next to in the fight is cut down by him */ heroX?: SharedValue<number>; stage: GreedStage; scale: number; startAt: number; endAt: number; delay: number; /** ms into the attack when it is struck down */ dieAfter: number }) {
	const [fallen, setFallen] = React.useState(false);
	const [hits, setHits] = React.useState(0);
	const hp = kind === "brute" ? 3 : kind === "mask" ? 2 : 1;
	const special=kind==="brute" || kind==="hunter";
	const leaper = kind === "hunter";
  const strideTime = kind === "hunter" ? MARCH_MS * .72 : MARCH_MS;
	const recoil = useSharedValue(0);
	/** cells the griffin's wings have thrown him from where he would be */
	const blown = useSharedValue(0);
	/** cells the dark of the bone horse has held him back */
	const dragged = useSharedValue(0);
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
	const [warn, setWarn] = React.useState(false);
	const shownWarn = useSharedValue(false);
	// his blow knocked something loose: from then on he is the thief, drawn by HeroLoot
	const id = startAt + delay;
	const robbed = combat?.front.chase?.by === id;
	const [gone, setGone] = React.useState(false);
	const scorched = useRef(false);
	useEffect(() => {
		if (!burning || fallen) return;
		// the blast throws it back a step before the fire has it
		scorched.current = true;
		if (!quiet) recoil.value = withTiming(-dirX, { duration: 140, easing: Easing.out(Easing.quad) });
		const timer = setTimeout(() => setFallen(true), 110 + hp * 150);
		return () => clearTimeout(timer);
	}, [burning, hp, fallen]);
	// the arrow in the air, and the flash of a blow that had no bow behind it
	const [shot, setShot] = React.useState<{ key: number; from: number; row: number; over?: number; at: number; flight: number }>();
	const [impact, setImpact] = React.useState<{ key: number; at: number }>();
	const latestBow = useRef(bow);
	latestBow.current = bow;
	const dead = useRef(fallen);
	dead.current = fallen;
	// a wall that gives way moves the spot; the clock below must not start again for it
	const spot = useRef(endAt);
	spot.current = endAt;
	// a wall is lost and the next one is far: he runs there on his legs
	const [running, setRunning] = React.useState(false);
	const run = useRef<{ from: number; to: number; start: number; end: number }>(undefined);
	/** where he stood and struck before the wall gave way */
	const stood = useRef<number>(undefined);
	useEffect(() => {
		if (stage !== "attack") {
			if (stage === "away") { setGone(false); setFallen(false); setHits(0); scorched.current = false; recoil.value = 0; }
			return;
		}
		const timers: ReturnType<typeof setTimeout>[] = [];
		const later = (ms: number, run: () => void) => timers.push(setTimeout(run, Math.max(0, ms)));
		// where it will be that many ms into the attack
		const centre = (ms: number) => MONSTER_SIZE / 2 + (kind === "hunter" || hunt.value.mode !== "idle" ? x.value : runner(Date.now() + 650));
		/** where he will be at that hour, if he is on his way to the next wall */
		const runner = (time: number) => {
			const way = run.current;
			return !way || time >= way.end ? spot.current : way.from + (way.to - way.from) * Math.max(0, (time - way.start) / (way.end - way.start));
		};
		// Its death comes by the clock, as before; an arrow is loosed early enough to land exactly then.
		for (let n = 0; n < hp; n++) {
			const land = dieAfter + n * 720, flight = Math.min(650, land);
			let loosed = false;
			later(land - flight, () => {
				const archer = latestBow.current;
				if (dead.current || quiet || !archer) return;
				loosed = true;
				setShot({ key: n, from: archer.x, row: archer.row, over: archer.over, at: centre(land), flight });
			});
			later(land, () => {
				// cut down or burnt before this one arrived: there is nothing to show
				const already = dead.current;
				if (n === hp - 1) {
					if (kind === "hunter" || Math.abs(x.value - spot.current) > .5) setDropX(x.value + MONSTER_SIZE / 2);
					setFallen(true);
				}
				if (already) return;
				if (n < hp - 1) setHits(v => Math.min(hp - 1, v + 1));
				if (loosed) setShot(undefined);
				else if (!quiet) {
					setImpact({ key: n, at: centre(land) });
					later(220, () => setImpact(undefined));
				}
			});
		}
		return () => { timers.forEach(clearTimeout); setShot(undefined); setImpact(undefined); };
	}, [stage, dieAfter, heroX, hp, kind, quiet]);
	const near = useSharedValue(0);
	useFrameCallback((f) => {
		if (!heroX || manual?.value || stage !== "attack" || fallen) {
			near.value = 0;
			return;
		}
		if (Math.abs(heroX.value - endAt - MONSTER_SIZE / 2) < 8) near.value += f.timeSincePreviousFrame ?? 16;
		else near.value = Math.max(0, near.value - (f.timeSincePreviousFrame ?? 16));
		if (near.value > 500 + dieAfter * 0.3) {
			near.value = 0;
			runOnJS(setFallen)(true);
		}
	});
	const x = useSharedValue(startAt);
	const fade = useSharedValue(0);
 const strikeResident=React.useRef(disarm);
 strikeResident.current=disarm;
 useEffect(()=>{
  // the hunter has eyes for the crown only
  if(fallen||leaper||!strikeResident.current||(stage!=="attack"&&stage!=="walk"))return;
  const tick=setInterval(()=>{
   if(fade.value>.5)strikeResident.current?.(x.value+MONSTER_SIZE/2,false);
  },100);
  return ()=>clearInterval(tick);
 },[stage,fallen,fade,x,leaper]);
	const battle = React.useRef(combat);
	battle.current = combat;
	const strikeRider = (at: number) => {
		const c = battle.current;
		if (!c || !contact || !heroX) return;
		contact(at, c.side, { by: id, kind, land: landingFor(heroX.value, at, portalX(c.front, c.side), c.gate, !!c.down) });
	};
	const after = useSharedValue(startAt);
	const moved = useSharedValue(0);
	const ticked = useSharedValue(0);
	const hunting = !!contact && !!combat && !!manual && !!heroX && !fallen && !gone;
	// nothing to take while he sails, rides with the bomb or is already being robbed
	const away = !!(combat?.front.sailing || combat?.front.bomb);
	const busy = !!combat?.front.chase;
	const portal = combat ? portalX(combat.front, combat.side) : 0;
	const gate = combat?.gate ?? 0;
	const down = !!combat?.down;
	const night = combat?.night ?? 1;
	const inward = gate > portal ? 1 : -1;
	const nearPortal = portal + inward;
	const farWall = leaper ? gate + inward * 260 : down ? gate + inward * 30 : gate - inward;
	const deck = down || !leaper ? 0 : combat?.deck ?? 0;
	useFrameCallback((now) => {
		// by the clock, not by the frame count
		const time = Date.now();
		const dt = ticked.value ? Math.min(60, time - ticked.value) : 16;
		ticked.value = time;
		let h = hunt.value;
		const open = (stage === "walk" || stage === "attack") && fade.value > .6;
		if (hunting && open) {
			const centre = h.mode === "idle" ? x.value + half + dragged.value : h.x;
			const rider = heroX!.value;
			const held = chilled && Math.abs(centre - rider) < GLOOM_REACH;
			const seen = !away && !!manual!.value && sees({ rider, raider: centre, portal, gate, down, night, hunter: kind === "hunter" });
			if (seen || h.mode !== "idle") {
				if (h.mode === "idle") {
					cancelAnimation(x);
					h = freshHunt(centre, face.value);
					dragged.value = 0;
				}
				const step = huntStep(h, held ? dt * GLOOM_PACE : dt, {
					seen, rider, big: kind === "brute", ready: !busy && Date.now() >= heroSafe.value, hunter: kind === "hunter",
					home: endAt + half, late: Math.abs(endAt + half - h.x) > 28 && stage === "attack" ? RAID_RUN : undefined, lo: Math.min(nearPortal, farWall), hi: Math.max(nearPortal, farWall), wall: deck ? { x: gate, deck } : undefined,
				});
				h = step.hunt;
				hunt.value = h;
				x.value = after.value = h.x - half;
				lift.value = h.lift;
				face.value = h.face;
				// the sheet follows what he does: a rear back to be read, then the lunge
				frame.value = h.mode === "wind" ? 1 + Math.min(2, Math.floor(h.t / WINDUP_MS * 3)) : h.mode === "lunge" ? 4 : h.mode === "back" ? 6
					: quiet ? 0 : Math.floor(now.timestamp / (held ? 190 : 100)) % GREED.walk.frames;
				if (step.hit) {
					heroSafe.value = Date.now() + SAFE_MS;
					runOnJS(strikeRider)(h.x);
				}
				const next = h.mode === "idle" ? null : h.mode === "wind" || h.mode === "lunge" || h.mode === "back" ? "attack" : "walk";
				if (next !== shownPose.value) {
					shownPose.value = next;
					runOnJS(setPose)(next);
				}
				// it stays through the step back: the windup alone is too short to catch the eye
				const raised = h.mode === "wind" || h.mode === "lunge" || h.mode === "back";
				if (raised !== shownWarn.value) {
					shownWarn.value = raised;
					runOnJS(setWarn)(raised);
				}
				return;
			}
		} else if (h.mode !== "idle") {
			hunt.value = freshHunt(h.x, dirX);
			lift.value = 0;
			shownPose.value = null;
			shownWarn.value = false;
			runOnJS(setPose)(null);
			runOnJS(setWarn)(false);
		}
		// in the dark of the bone horse he falls behind the clock of the raid, and runs to catch up once he is out of it
		if (chilled && heroX && stage === "walk" && !fallen && Math.abs(x.value + half + dragged.value - heroX.value) < GLOOM_REACH)
			dragged.value = -dirX * Math.min(GLOOM_LAG, Math.abs(dragged.value) + Math.abs(endAt - startAt) / strideTime * dt * (1 - GLOOM_PACE));
		else if (dragged.value) dragged.value = Math.sign(dragged.value) * Math.max(0, Math.abs(dragged.value) - RAID_RUN * .4 * dt / 1000);
		// he looks where he goes; standing, he looks at the wall
		const dx = x.value - after.value;
		after.value = x.value;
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
	const fallBack = useRef<ReturnType<typeof setTimeout>[]>([]);
	const scorch = useRef<ReturnType<typeof setInterval>[]>([]);
	useEffect(() => () => { fallBack.current.forEach(clearTimeout); scorch.current.forEach(clearInterval); }, []);
	useEffect(() => {
		if (!sweep || swept.current === sweep.id) return;
		swept.current = sweep.id;
		if (sweep.kind === "fire") {
			// whoever stands in the strip burns, and whoever walks into it while the ground is alight
			const lit = Date.now();
			let bitten = 0;
			const burn = setInterval(() => {
				const now = Date.now(), man = current.current;
				if (now - lit > sweep.ms + BREATH_BURNS) { clearInterval(burn); return; }
				if (man.fallen || (man.stage !== "walk" && man.stage !== "attack") || fade.value < .5 || now - bitten < BREATH_BITE_MS) return;
				const at = x.value + half + blown.value + dragged.value;
				if (!burnsAt(sweep, at, now - lit)) return;
				bitten = now;
				scorched.current = true;
				if (man.hits + 1 >= hp) { setDropX(at); setFallen(true); clearInterval(burn); }
				else setHits(n => n + 1);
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
				if (current.current.fallen || (current.current.stage !== "walk" && current.current.stage !== "attack")) return;
				if (!quiet) { setImpact({ key: sweep.id, at: x.value + half }); fallBack.current.push(setTimeout(() => setImpact(undefined), 220)); }
				if (current.current.hits + BOLT_DAMAGE >= hp) { setDropX(x.value + half); setFallen(true); }
				else setHits(n => n + BOLT_DAMAGE);
			}, ms));
			return;
		}
		if (sweep.kind === "stone") {
			fallBack.current.push(setTimeout(() => {
				const man = current.current, now = x.value + half + blown.value + dragged.value;
				if (man.fallen || (man.stage !== "walk" && man.stage !== "attack") || Math.abs(now - sweep.x) > STONE_REACH) return;
				if (man.hits + 1 >= hp) { setDropX(now); setFallen(true); } else setHits(n => n + 1);
			}, sweep.ms));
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
	const handled = React.useRef(strike);
	const [dropX, setDropX] = React.useState<number | null>(null);
	useEffect(()=>{
		if (!combat || fallen || (stage!=="walk" && stage!=="attack")) return;
		const tick = setInterval(()=>{
			const c=battle.current;
			const now=Date.now();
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
	},[!!combat,stage,fallen,kind,x,fade]);
	const current=React.useRef({fallen,stage,hits});
  current.current={fallen,stage,hits};
  useEffect(()=>{
		if(!exchange) return;
		const impact=setTimeout(()=>{
			if (current.current.fallen || current.current.stage==="die" || current.current.stage==="away") return;
			const damage=exchange.weapon==="blade" && battle.current?.front.assault?.squad?.knight ? (blessing(battle.current.front,"charge")?5:3) : exchange.weapon==="spear"?2:exchange.weapon==="bite"?POUNCE_DAMAGE:1;
			if(current.current.hits+damage>=hp) {
				setDropX(x.value+MONSTER_SIZE/2);
				setFallen(true);
			} else setHits(v=>v+damage);
		},exchange.weapon==="arrow"?650:125);
		const clear=setTimeout(()=>setExchange(undefined),exchange.weapon==="arrow"?660:650);
		return ()=>{clearTimeout(impact);clearTimeout(clear);};
	},[exchange]);
	useEffect(() => {
		if (stage === "away") setDropX(null);
		if (handled.current === strike) return;
		handled.current = strike;
		if (!heroX || fallen || (stage !== "walk" && stage !== "attack") || fade.value < 0.5) return;
		// where he is seen, not where the clock of the raid has him
		const centre = x.value + blown.value + dragged.value + MONSTER_SIZE / 2;
		if (Math.abs(heroX.value - centre) <= 7) {
			if (hits + 1 < hp) {
				setHits(n => n + 1);
				return;
			}
			setDropX(centre);
			setFallen(true);
		}
	}, [strike, fallen, heroX, stage, x, fade, hp, hits]);
	// the button of the sword is on the screen only while a blow would land (constants/CampFoes.ts)
	const foes = React.useContext(FoesContext);
	const foeKey = React.useId();
	const alive = !!heroX && !fallen && (stage === "walk" || stage === "attack");
	useEffect(() => {
		if (!foes || !alive) return;
		foes.set(foeKey, () => (fade.value < .5 ? null : x.value + blown.value + dragged.value + MONSTER_SIZE / 2));
		return () => { foes.delete(foeKey); };
	}, [foes, foeKey, alive, fade, x]);
	const struck = useRef(0);
	useEffect(() => {
		// every blow that does not finish it knocks it back for a moment; in the style only, the walk goes on
		if (hits > struck.current && !quiet) recoil.value = withSequence(withTiming(-(endAt > startAt ? 1 : -1) * .6, { duration: 45 }), withTiming(0, { duration: 45 }));
		struck.current = hits;
	}, [hits]);
	const eff: GreedStage = fallen && stage !== "away" ? "die" : stage;
	/** the day has come and he is still on his feet: back into the dark with him */
	const flees = eff === "die" && !fallen;
	const sheet = eff === "attack" ? running ? GREED.walk : GREED.attack : eff === "die" && !flees ? GREED.die : GREED.walk;
	useEffect(()=>{
    if(!aim || eff!=="attack") return;
    if(running){
      const tick=setInterval(()=>aim(startAt+delay,x.value+MONSTER_SIZE/2),250);
      return ()=>{clearInterval(tick);aim(startAt+delay);};
    }
    aim(startAt+delay,endAt+MONSTER_SIZE/2);
    return ()=>aim(startAt+delay);
  },[aim,eff,startAt,endAt,delay,running,x]);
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
		frame.value = 0;
		frame.value = withRepeat(withTiming(sheet.frames - 0.51, { duration: sheet.frames * 105, easing: Easing.linear }), -1, false);
	}, [pose]);
	useEffect(() => {
		cancelAnimation(frame);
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
		if (eff !== "walk" && eff !== "attack") cancelAnimation(x);
		if (eff !== "attack") {
			stood.current = run.current = undefined;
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
			const wait = Math.max(0, delay - elapsed);
			x.value = startAt + (endAt - startAt) * Math.max(0, elapsed - delay) / (MARCH_MS - delay);
			fade.value = withDelay(wait, withTiming(1, { duration: 400 }));
			frame.value = withDelay(wait, withRepeat(withTiming(sheet.frames - 0.51, { duration: sheet.frames * 110, easing: Easing.linear }), -1, false));
			x.value = withDelay(wait, withTiming(endAt, { duration: Math.max(1, strideTime - wait - elapsed), easing: Easing.linear }));
		} else if (stage === "attack") {
			fade.value = 1;
			frame.value = 0;
			const way = Math.abs(x.value - endAt), breach = fade.value > .5 && way > 5;
			if (stood.current !== undefined && Math.abs(stood.current - endAt) >= 28) {
				if (!running) { setRunning(true); return; }
				stood.current = endAt;
				const ms = way / RAID_RUN * 1000;
				run.current = { from: x.value, to: endAt, start: Date.now() + BREAK_MS, end: Date.now() + BREAK_MS + ms };
				frame.value = withRepeat(withTiming(sheet.frames - 0.51, { duration: sheet.frames * 70, easing: Easing.linear }), -1, false);
				x.value = withDelay(BREAK_MS, withTiming(endAt, { duration: ms, easing: Easing.linear }));
				const there = setTimeout(() => { run.current = undefined; setRunning(false); }, BREAK_MS + ms + 30);
				return () => clearTimeout(there);
			}
			stood.current = endAt;
			if (running) setRunning(false);
			x.value = breach && way < 28 ? withTiming(endAt, {duration: 950, easing: Easing.linear}) : endAt;
			frame.value = withRepeat(withTiming(sheet.frames - 0.51, { duration: sheet.frames * 100, easing: Easing.linear }), -1, false);
		} else if (flees) {
			fade.value = 1;
			frame.value = withRepeat(withTiming(sheet.frames - 0.51, { duration: sheet.frames * 65, easing: Easing.linear }), -1, false);
			x.value = withTiming(x.value - (endAt > startAt ? 1 : -1) * DAWN_RUN, { duration: DAWN_MS, easing: Easing.in(Easing.quad) });
			fade.value = withDelay(DAWN_MS * .55, withTiming(0, { duration: DAWN_MS * .45 }));
		} else {
			frame.value = 0;
			frame.value = withTiming(sheet.frames - 0.51, { duration: sheet.frames * 110, easing: Easing.linear });
			fade.value = withDelay(sheet.frames * 100, withTiming(0, { duration: 500 }));
		}
	}, [quiet, eff, flees, startAt, endAt, delay, elapsed, strideTime, sheet.frames, x, frame, fade, running]);
	const style = useAnimatedStyle(() => ({
		opacity: fade.value,
		transform: [{ translateX: (x.value + recoil.value + blown.value + dragged.value) * scale },
			{ translateY: -(deck && eff !== "die" ? Math.max(lift.value, vault(x.value + half, gate, deck)) : lift.value) * scale },
			// a mirror image at once, never squashed on the way round
			{ scaleX: face.value < 0 ? -1 : 1 }],
	}));
	const ppc = sheet.ppc ?? 6;
	// the brute stops short of the wall: he throws what he finds there and spits out small ones, who stay when he himself falls
	const [brood, setBrood] = React.useState<{ key: number; x: number }[]>([]);
	const [stone, setStone] = React.useState<{ key: number; x: number; to: number; row: number }>();
	const able = useRef(false);
	able.current = !fallen && !gone && !pose && !running;
	useEffect(() => {
		if (kind !== "brute") return;
		if (stage !== "attack") { if (stage === "away") setBrood([]); setStone(undefined); return; }
		const timers: ReturnType<typeof setTimeout>[] = [];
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
	const escort = kind === "brute" && stage !== "away" && <>
		{brood.map(({ key, x: from }) => <Greed key={"brood" + key} spat bow={bow} stage={stage} startAt={from} endAt={down ? endAt + dirX * (key + 1) * 2.4 : before - dirX * (.4 + key * 2.2)} quiet={quiet} scale={scale} delay={key * 7 + 3} dieAfter={1500 + 350 * key}
			{...{ heroX, strike, manual, pickup, burning, combat, contact, disarm, aim }} />)}
		{stone && <Stone key={stone.key} x={stone.x} to={stone.to} row={stone.row} scale={scale} />}
	</>;
	if (gone) return <>{escort}</>;
	// on the hunt his own sheet, whatever the raid is doing
	const shown = pose && !fallen ? GREED[pose] : sheet;
	const striking = pose && !fallen ? pose === "attack" : eff === "attack";
	return (
		<>
			<Animated.View testID={dirX === 1 ? "camp-invader-west" : "camp-invader-east"} style={[styles.actor, { transformOrigin: "50% 100%", top: (GROUND - sheet.h / ppc) * scale, width: (sheet.w / ppc) * scale, height: (sheet.h / ppc) * scale }, style]}>
				<View testID={"camp-"+kind}>
          {special ? <AbyssCreature kind={kind} scale={scale} frame={frame} attack={striking || exchange?.weapon==="blade"} dying={eff==="die" && !flees}/> :
            <SheetView full sheet={shown} scale={scale} frame={frame}/>}
          {kind==="mask" && !hits && <IvoryMask frame={frame} stage={pose && !fallen ? pose : flees ? "walk" : eff} unit={scale/ppc}/>}
          {warn && !fallen && <View testID="raider-warning" style={{ position: "absolute", left: 1.2 * scale, top: -1.2 * scale }}><Bang scale={scale} /></View>}
				</View>
			</Animated.View>
			{exchange && !quiet && (exchange.weapon==="arrow" ?
				<Arrow key={exchange.time} once fromX={exchange.from} target={exchange.at} row={21.5} dir={exchange.at>exchange.from?1:-1} scale={scale} delay={0}/> :
				<View testID="melee-impact" style={[styles.actor,{left:(exchange.at-1)*scale,top:21*scale}]}>
					<Impact scale={scale} />
				</View>)}
			{shot && !fallen && !quiet && <Arrow key={"shot" + shot.key} once flight={shot.flight} fromX={shot.from} target={shot.at} row={shot.row} over={shot.over} targetRow={GROUND - 2} dir={shot.at > shot.from ? 1 : -1} scale={scale} delay={0} />}
			{impact && !quiet && <View testID="melee-impact" style={[styles.actor, { left: (impact.at - 1) * scale, top: 21 * scale }]}>
				<Impact scale={scale} />
			</View>}
			{fallen && scorched.current && !quiet && eff === "die" && <Ablaze scale={scale} x={(dropX ?? endAt + MONSTER_SIZE / 2) - 1} />}
			{escort}
			{eff === "die" && <Litter quiet={quiet} manual={manual} heroX={heroX} pickup={pickup} scale={scale} x={dropX ?? endAt + sheet.w / ppc / 2} />}
		</>
	);
}

/** The brute's work before a wall, ms into the attack: he heaves a stone, spits out a small one, and so on until he falls. */
/** how far a raider gets with the first light behind him, and how long it takes */
const DAWN_RUN = 17, DAWN_MS = 1700;
const BRUTE_THROWS = [700, 3100, 5500], BRUTE_SPITS = [1700, 4200];
const LIFT_MS = 420, STONE_MS = 820;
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

function Impact({ scale }: { scale: number }) {
	return <Svg width={3*scale} height={2*scale} viewBox="0 0 12 8"><Path fill="#FFF0AD" d="M1 1h2v2H1zM4 3h3v2H4zM8 1h2v1H8zM8 6h3v1H8zM2 6h1v1H2z"/></Svg>;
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
		<BurnPatch scale={scale} quiet={false} index={0} />
	</View>;
}

/** The barrel bursting where it lands: a flash, embers thrown high and wide, a jolt of the ground. */
export function Blast({ x, scale }: { x: number; scale: number }) {
	const t = useSharedValue(0);
	const [done, setDone] = React.useState(false);
	useEffect(() => {
		emitFx({ t: "shake", px: 3 });
		t.value = withTiming(1, { duration: 800, easing: Easing.linear });
		const end = setTimeout(() => setDone(true), 800);
		return () => { clearTimeout(end); cancelAnimation(t); };
	}, [t]);
	const flash = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - t.value * 2.6), transform: [{ scale: .5 + Math.min(1, t.value * 4) * .9 }] }));
	if (done) return null;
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

/** One last sortie from a destroyed rift. Its clock is independent of the regular night cycle. */
export function CounterWave({ portal, since, west, end, ...props }: Pick<React.ComponentProps<typeof Greed>, "quiet" | "manual" | "pickup" | "strike" | "heroX" | "scale"> & { portal: number; since?: number; west: boolean; end: number }) {
	const [elapsed] = React.useState(() => since === undefined ? 0 : Math.max(0, Date.now() - since));
	const [phase, setPhase] = React.useState<GreedStage>(elapsed >= MARCH_MS + 11000 ? "away" : elapsed >= MARCH_MS + 6800 ? "die" : elapsed >= MARCH_MS ? "attack" : "walk");
	useEffect(() => {
		if (elapsed >= MARCH_MS + 11000) return;
		const attack = elapsed < MARCH_MS ? setTimeout(() => setPhase("attack"), MARCH_MS - elapsed) : undefined;
		const retreat = setTimeout(() => setPhase("die"), MARCH_MS + 6800 - elapsed);
		const clear = setTimeout(() => setPhase("away"), MARCH_MS + 11000 - elapsed);
		return () => { clearTimeout(attack); clearTimeout(retreat); clearTimeout(clear); };
	}, [elapsed]);
	if (phase === "away") return null;
	return <View pointerEvents="none" testID="rift-counterwave" style={StyleSheet.absoluteFill}>
		{[0, 1, 2, 3].map(i => <Greed key={i} {...props} stage={phase}
			elapsed={elapsed} delay={120 + 520 * i} dieAfter={2000 + i * 1400}
			startAt={portal - MONSTER_SIZE / 2}
			endAt={west ? end - MONSTER_SIZE - i * 3.7 : end + i * 2.65} />)}
	</View>;
}

export function Monster({ index, scale, threat, surge, startAt, endAt, travel = 700 }: { index: number; scale: number; threat: number; surge: number; startAt?: number; endAt?: number; /** how long the walk to the wall takes (ms) */ travel?: number }) {
	const sheet = surge>0 ? GREED.attack : GREED.walk;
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
		frame.value = Math.min(sheet.frames - 1, Math.floor(tick.value * sheet.frames));
		return {
			opacity: Math.min(1, near.value * 3),
			transform: [{ translateX: (startX + (endX - startX) * near.value + lunge.value * 3 * dirX) * scale }, { scaleX: dirX * turned.value < 0 ? -1 : 1 }],
		};
	});
	return (
		<Animated.View style={[styles.actor, { top: (GROUND - sheet.h / 21) * scale, width: (sheet.w / 21) * scale, height: (sheet.h / 21) * scale }, style]}>
			<SheetView full sheet={sheet} scale={scale} frame={frame} />
		</Animated.View>
	);
}

export function BurnPatch({ scale, quiet, index }: { scale: number; quiet: boolean; index: number }) {
	const frame = useSharedValue(index % 8);
	useEffect(() => {
		if (quiet) return;
		frame.value = withRepeat(withTiming(index % 8 + 8, { duration: 640 + index * 17, easing: Easing.linear }), -1, false);
		return () => cancelAnimation(frame);
	}, [frame, index, quiet]);
	// Crop the transparent padding in the eight-frame campfire strip.
	const unit = scale * (.12 + (index * 7 % 5) * .009);
	const shift = useAnimatedStyle(() => ({ transform: [{translateX: -(30 + 84 * (Math.floor(frame.value) % 8)) * unit}]}));
	return <View {...siegeTag({ siege: "fire", ...(index % 3 ? {} : { siegeLight: "fire" as const }) })} style={[styles.actor, {left: (index * 1.38) * scale, bottom: 0, width: 25 * unit, height: 35 * unit, overflow: "hidden"}]}>
		<Animated.Image source={require("../../assets/camp/flame-classic-1.png")} resizeMode="stretch"
			style={[{width: 672 * unit, height: 108 * unit, top: -62 * unit}, PIXELATED, shift]}/>
	</View>;
}

/** The last two before the cave: they come out when the bomb is near, and are cut down by its escort. */
export function CaveGuard({near, heart, ...props}: Pick<React.ComponentProps<typeof Greed>, "quiet" | "manual" | "heroX" | "scale" | "pickup" | "strike" | "contact"> & {near: boolean; heart: number}) {
	const [age, setAge] = React.useState(0);
	useEffect(() => {
		if (!near) return;
		const timers = [3500, 5300].map(ms => setTimeout(() => setAge(ms), ms));
		return () => timers.forEach(clearTimeout);
	}, [near]);
	if (!near || age >= 5300) return null;
	return <>{(["mask", "brute"] as const).map((kind, i) =>
		<Greed key={kind} {...props} kind={kind} stage={age >= 3500 ? "die" : "attack"}
			startAt={heart - 3} endAt={heart - 29 + 14 * i} delay={0} dieAfter={3600}/>
	)}</>;
}

export type Contact = (x: number, side: "west" | "east", who?: Attack) => void;

export { HeroLoot };
