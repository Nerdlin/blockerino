import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { ImageSprite, SheetSprite } from "./KingdomSprite";
import {
	DAY_SECONDS, KINGDOM_HALF_WORLD, NIGHT_START, POUCH_MAX, STAMINA_MAX, createKingdom, hallLevel, isBuilding, isVisible, nextCost, plotById, stepKingdom,
	type KingdomEvent, type KingdomInput, type KingdomState, type Plot,
} from "@/constants/Kingdom";
import { buildDraws, darkness, hash, mix, plotHeight, skyColors, type Draw } from "@/constants/KingdomDraw";
import { loadBestDay, recordDay } from "@/constants/KingdomRecord";
import { kingdomBoost } from "@/constants/Camp";
import { bonusCamp } from "@/constants/Works";
import { frontAtom } from "@/constants/CampFront";
import { useStore } from "jotai";
import { earnRunStones, loadCamp } from "@/constants/CampStore";
import { useLanguage } from "@/constants/Localization";
import { useSoundSettings } from "@/constants/Sound";
import { useAppState } from "@/hooks/useAppState";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { emitFx } from "@/siege-engine/fx";
import { imageArt } from "./KingdomSprite";

// The themes and the wind of the Siege; a phone's app has no synthesizer outside of the camp's page and keeps its songs.
const siegeAudio = process.env.EXPO_PUBLIC_SIEGE === "1" ? (require("@/siege-engine/audio") as typeof import("@/siege-engine/audio")).siegeAudio : null;

const PIXELATED = { imageRendering: "pixelated" } as object;
const GOLD = "#F6C646";

interface Fx { id: number; kind: "death" | "puff" | "coin"; wx: number; lift: number; age: number; life: number }

/** The Kingdom mode: a side-scrolling ride across a small realm, from dawn to the greed of the night. */
export default function KingdomGame() {
	const { t } = useLanguage();
	const [, , , popAppState] = useAppState();
	const { playSfx } = useSoundSettings();
	const { width: W, height: H } = useWindowDimensions();
	const S = Math.max(2, Math.min(4, Math.round(H / 480)));
	const ground = Math.round(H * 0.68);

	const state = useRef<KingdomState>(createKingdom());
	const input = useRef<KingdomInput>({ dir: 0, sprint: false, drop: false });
	const held = useRef({ left: false, right: false, run: false, drop: false });
	const keys = useRef({ left: false, right: false, run: false, drop: false });
	const camera = useRef(0);
	const clock = useRef(0);
	const fx = useRef<Fx[]>([]);
	const fxId = useRef(1);
	const lastSfx = useRef<Record<string, number>>({});
	const jotai = useStore();
	const [, setFrame] = useState(0);
	const [paused, setPaused] = useState(true);
	const [intro, setIntro] = useState(true);
	const [banner, setBanner] = useState<{ text: string; tone: "day" | "night" | "blood" } | null>(null);
	const [best, setBest] = useState(0);
	const [newRecord, setNewRecord] = useState(false);
	const [winOpen, setWinOpen] = useState(false);
	const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const recorded = useRef(false);
	const winShown = useRef(false);
	const paid = useRef(false);
	const [stones, setStones] = useState(0);
	const pausedRef = useRef(true);
	pausedRef.current = paused;

	useEffect(() => {
		let alive = true;
		void loadBestDay().then((n) => alive && setBest(n));
		return () => { alive = false; };
	}, []);

	// `?kdebug` on the web exposes the state, so a tester can jump the clock or count things
	useEffect(() => {
		if (Platform.OS === "web" && typeof window !== "undefined" && window.location.search.includes("kdebug")) (window as unknown as { __kingdom: () => KingdomState }).__kingdom = () => state.current;
	}, []);

	// the music follows the hour of the realm
	useEffect(() => {
		if (!siegeAudio) return;
		const seat = {};
		siegeAudio.start(seat);
		siegeAudio.stay(seat);
		const tell = setInterval(() => {
			const s = state.current, night = darkness(s), raid = s.night && !s.won;
			siegeAudio.ambience({
				wind: Math.sin(clock.current * 0.3) * 0.5, rain: 0, night, season: "summer", cave: false, fire: raid ? 0.4 : 0.15,
				attack: raid && s.greed.length > 0, stage: raid ? (s.greed.length ? "attack" : "walk") : "away", blood: s.bloodMoon, lost: s.over,
			}, seat);
		}, 100);
		return () => {
			clearInterval(tell);
			siegeAudio.release(seat);
			siegeAudio.depart(seat);
		};
	}, []);

	/** Pays the stones of the realm once: one per night survived, into the camp. */
	const settle = useCallback(() => {
		const day = state.current.day;
		if (paid.current || day <= 1) return;
		paid.current = true;
		void earnRunStones(day - 1).then(setStones);
	}, []);
	const exit = useCallback(() => { settle(); popAppState(); }, [popAppState, settle]);

	/** A new realm, with the head start the camp's buildings give. */
	const begin = useCallback(async () => {
		const camp = await loadCamp();
		state.current = createKingdom(Math.random, kingdomBoost(bonusCamp(camp, jotai.get(frontAtom))));
		fx.current = [];
		recorded.current = false;
		winShown.current = false;
		paid.current = false;
		setStones(0);
		setNewRecord(false);
		setWinOpen(false);
		camera.current = 0;
		setIntro(false);
		setPaused(false);
	}, []);
	useEscapeKey(() => {
		if (state.current.over) exit();
		else if (!intro) setPaused((p) => !p);
		else exit();
	});

	const say = useCallback((text: string, tone: "day" | "night" | "blood") => {
		setBanner({ text, tone });
		if (bannerTimer.current) clearTimeout(bannerTimer.current);
		bannerTimer.current = setTimeout(() => setBanner(null), 3800);
	}, []);

	const sfx = useCallback((name: Parameters<typeof playSfx>[0], gap = 70) => {
		const now = Date.now();
		if (now - (lastSfx.current[name] ?? 0) < gap) return;
		lastSfx.current[name] = now;
		void playSfx(name);
	}, [playSfx]);

	const onEvents = useCallback((events: KingdomEvent[], s: KingdomState) => {
		for (const e of events) {
			switch (e.type) {
				case "pay": sfx("coinOut", 60); fx.current.push({ id: fxId.current++, kind: "coin", wx: e.x, lift: 40, age: 0, life: 0.5 }); break;
				case "coin": break;
				case "pickup": sfx("coinIn", 50); break;
				case "recruit": sfx("comboX2"); break;
				case "built": sfx("buildDone"); for (let i = 0; i < 4; i++) fx.current.push({ id: fxId.current++, kind: "puff", wx: e.x + (i - 1.5) * 12, lift: 4, age: -i * 0.05, life: 0.6 }); break;
				case "hit": sfx("woodHit"); break;
				case "kill": sfx("woodHit", 40); fx.current.push({ id: fxId.current++, kind: "death", wx: e.x, lift: 0, age: 0, life: 0.85 }); break;
				case "arrow": sfx("bowLoose", 90); break;
				case "wallfall": sfx("comboBreak"); break;
				case "dusk": sfx("siegeHorn"); say(t("kingdom.nightWarn"), "night"); break;
				case "bloodmoon": sfx("siegeHorn"); say(t("kingdom.bloodWarn"), "blood"); break;
				case "dawn": sfx("achievement"); say(t("kingdom.dawn"), "day"); break;
				case "crown": sfx("gameOver"); emitFx({ t: "defeat" }); break;
				case "win": setWinOpen(true); emitFx({ t: "victory" }); break;
			}
		}
		if (s.over && !recorded.current) {
			recorded.current = true;
			settle();
			void recordDay(s.day).then((isBest) => { setNewRecord(isBest); void loadBestDay().then(setBest); });
		}
	}, [sfx, say, t, settle]);

	// the loop: one step of the simulation per frame, one render per frame
	useEffect(() => {
		let raf = 0;
		let last = 0;
		const tick = (now: number) => {
			const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
			last = now;
			const s = state.current;
			if (!pausedRef.current) {
				clock.current += dt;
				const h = held.current;
				const k = keys.current;
				const left = h.left || k.left;
				const right = h.right || k.right;
				input.current = { dir: left === right ? 0 : left ? -1 : 1, sprint: h.run || k.run, drop: h.drop || k.drop };
				const events = stepKingdom(s, dt, input.current);
				if (events.length) onEvents(events, s);
				if (s.won && !winShown.current) { winShown.current = true; }
				for (const f of fx.current) f.age += dt;
				fx.current = fx.current.filter((f) => f.age < f.life);
			}
			const target = s.monarch.x + s.monarch.dir * 34;
			camera.current += (target - camera.current) * Math.min(1, dt * 4.5);
			camera.current = Math.max(-KINGDOM_HALF_WORLD - 60, Math.min(KINGDOM_HALF_WORLD + 60, camera.current));
			setFrame((f) => (f + 1) % 1000000);
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, [onEvents]);

	// keyboard on the web
	useEffect(() => {
		if (Platform.OS !== "web") return;
		const set = (e: KeyboardEvent, down: boolean) => {
			const k = e.key;
			if (k === "ArrowLeft" || k === "a" || k === "A") keys.current.left = down;
			else if (k === "ArrowRight" || k === "d" || k === "D") keys.current.right = down;
			else if (k === "Shift" || k === "ArrowUp" || k === "w" || k === "W") keys.current.run = down;
			else if (k === " " || k === "ArrowDown" || k === "s" || k === "S") { keys.current.drop = down; if (k === " ") e.preventDefault(); }
		};
		const down = (e: KeyboardEvent) => set(e, true);
		const up = (e: KeyboardEvent) => set(e, false);
		window.addEventListener("keydown", down);
		window.addEventListener("keyup", up);
		return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
	}, []);

	const restart = () => { void begin(); };

	const s = state.current;
	const cam = camera.current;
	const tm = clock.current;
	const dark = darkness(s);
	const sky = skyColors(s.time);
	const toX = (wx: number, par = 1) => (wx - cam * par) * S + W / 2;
	const halfView = W / (2 * S);

	const draws = useMemo(() => buildDraws(s, tm, cam - halfView, cam + halfView), [s, tm, cam, halfView]);
	const focusPlot = s.focus?.type === "plot" ? plotById(s, s.focus.id) : null;
	const renderDraw = (d: Draw, mirror: boolean) => {
		const x = toX(d.wx);
		return d.kind === "sheet"
			? <SheetSprite key={(mirror ? "m" : "") + d.key} name={d.name} frame={d.frame} x={x} y={0} scale={S * d.k} flip={d.flip} opacity={mirror ? d.opacity : d.opacity} lift={d.lift * S} />
			: <ImageSprite key={(mirror ? "m" : "") + d.key} name={d.name} x={x} y={0} scale={S * d.k} flip={d.flip} opacity={d.opacity} lift={d.lift * S} />;
	};

	const stripes = 24;
	const timeShare = s.night ? Math.min(1, (s.time - NIGHT_START) / (1 - NIGHT_START)) : s.time / NIGHT_START;
	const sunX = W * (0.08 + timeShare * 0.84);
	const sunY = H * 0.3 - Math.sin(timeShare * Math.PI) * H * 0.18;
	const hillA = mix(sky.bottom, "#2b3b66", 0.55);
	const hillB = mix(sky.bottom, "#1b3b3a", 0.72);

	return (
		<View style={[StyleSheet.absoluteFill, styles.root]} testID="kingdom-game">
			{/* sky */}
			{Array.from({ length: stripes }, (_, i) => (
				<View key={i} style={{ position: "absolute", left: 0, right: 0, top: (ground * i) / stripes, height: ground / stripes + 1, backgroundColor: mix(sky.top, sky.bottom, i / (stripes - 1)) }} />
			))}
			{dark > 0.35 && Array.from({ length: 34 }, (_, i) => (
				<View key={`star${i}`} style={{ position: "absolute", left: hash(i + 3) * W, top: hash(i + 91) * ground * 0.6, width: i % 5 === 0 ? 3 : 2, height: i % 5 === 0 ? 3 : 2, backgroundColor: "#fff", opacity: Math.min(1, (dark - 0.35) * 1.6) * (0.4 + 0.6 * Math.abs(Math.sin(tm * 1.5 + i))) }} />
			))}
			<View style={{ position: "absolute", left: sunX - 22, top: sunY - 22, width: 44, height: 44, borderRadius: 22, backgroundColor: s.night ? (s.bloodMoon ? "#C23B3B" : "#E8EEFF") : "#FFE8A0", opacity: s.night ? 0.95 : 0.9 }} />
			{Array.from({ length: 7 }, (_, i) => {
				const drift = ((tm * (2 + hash(i) * 3) + hash(i + 9) * 3000) % 3000) - 700;
				const x = toX(drift - cam * 0.05 * 0, 0.04);
				const y = ground * (0.12 + hash(i + 21) * 0.38);
				const w = (60 + hash(i + 33) * 60) * S * 0.5;
				const c = mix("#ffffff", sky.bottom, 0.35 + dark * 0.5);
				return (
					<View key={`cl${i}`} pointerEvents="none" style={{ position: "absolute", left: x, top: y, opacity: 0.55 * (1 - dark * 0.6) }}>
						<View style={{ width: w, height: w * 0.22, borderRadius: w * 0.11, backgroundColor: c }} />
						<View style={{ position: "absolute", left: w * 0.2, top: -w * 0.1, width: w * 0.5, height: w * 0.22, borderRadius: w * 0.11, backgroundColor: c }} />
					</View>
				);
			})}
			{/* far hills and the forest line */}
			{Array.from({ length: 14 }, (_, i) => {
				const wx = (i - 7) * 340 + hash(i) * 120;
				const h = 70 + hash(i + 7) * 60;
				const x = toX(wx, 0.12);
				return <View key={`h${i}`} style={{ position: "absolute", left: x - h * 1.3 * S * 0.5, top: ground - h * S * 0.62, width: 0, height: 0, borderLeftWidth: h * 1.3 * S * 0.5, borderRightWidth: h * 1.3 * S * 0.5, borderBottomWidth: h * S * 0.62, borderLeftColor: "transparent", borderRightColor: "transparent", borderBottomColor: hillA }} />;
			})}
			{Array.from({ length: 16 }, (_, i) => {
				const wx = (i - 8) * 280 + hash(i + 40) * 150;
				const h = 55 + hash(i + 17) * 50;
				const x = toX(wx, 0.3);
				return <View key={`hb${i}`} style={{ position: "absolute", left: x - h * 1.1 * S * 0.5, top: ground - h * S * 0.55, width: 0, height: 0, borderLeftWidth: h * 1.1 * S * 0.5, borderRightWidth: h * 1.1 * S * 0.5, borderBottomWidth: h * S * 0.55, borderLeftColor: "transparent", borderRightColor: "transparent", borderBottomColor: hillB }} />;
			})}
			<View style={{ position: "absolute", left: 0, top: 0, width: W, height: ground }}>
				{Array.from({ length: 36 }, (_, i) => {
					const wx = (i - 18) * 120 + hash(i + 5) * 70;
					const x = toX(wx, 0.6);
					if (x < -120 || x > W + 120) return null;
					return <ImageSprite key={`ft${i}`} name={i % 3 === 0 ? "oak" : "pine"} x={x} y={ground - S * 4} scale={S * 0.55} opacity={0.75} />;
				})}
			</View>
			{/* ground and water */}
			<View style={{ position: "absolute", left: 0, right: 0, top: ground, height: 7 * S, backgroundColor: "#3f6a3a" }} />
			<View style={{ position: "absolute", left: 0, right: 0, top: ground, height: 2 * S, backgroundColor: "#5d8f4a" }} />
			<View style={{ position: "absolute", left: 0, right: 0, top: ground + 7 * S, height: 3 * S, backgroundColor: "#5b4330" }} />
			<View style={{ position: "absolute", left: 0, right: 0, top: ground + 10 * S, bottom: 0, backgroundColor: mix("#1b3d6b", sky.bottom, 0.28) }} />
			{/* reflection */}
			<View pointerEvents="none" style={{ position: "absolute", left: 0, top: ground + 10 * S, width: W, height: 1, opacity: 0.3, transform: [{ scaleY: -1 }], ...(Platform.OS === "web" ? ({ transformOrigin: "50% 0%" } as object) : null) }}>
				{draws.filter((d) => d.z >= 8 && d.z < 31 && d.name !== "coin").map((d) => renderDraw(d, true))}
			</View>
			{/* the world: every sprite is placed with its foot on the ground line */}
			<View pointerEvents="none" style={{ position: "absolute", left: 0, top: ground, width: W, height: 1 }}>
				{Array.from({ length: 40 }, (_, i) => {
					const wx = (i - 20) * 90 + hash(i + 55) * 60;
					if (Math.abs(wx) < 1180) return null;
					return <ImageSprite key={`wt${i}`} name={i % 2 ? "pine" : "oak"} x={toX(wx)} y={0} scale={S * (0.9 + hash(i) * 0.3)} />;
				})}
				{Array.from({ length: 26 }, (_, i) => {
					const wx = (i - 13) * 150 + hash(i + 71) * 100;
					return <ImageSprite key={`b${i}`} name="bush" x={toX(wx)} y={0} scale={S} opacity={0.9} />;
				})}
				{draws.map((d) => renderDraw(d, false))}
				{s.arrows.map((a) => (
					<View key={`a${a.id}`} style={{ position: "absolute", left: toX(a.x) - 5 * S, top: -a.y * S, width: 10 * S, height: S, backgroundColor: "#E9D8A6", transform: [{ rotate: `${Math.atan2(-a.vy, a.vx) * -1}rad` }] }} />
				))}
				{fx.current.map((f) => <FxView key={f.id} fx={f} x={toX(f.wx)} S={S} />)}
				{renderPips(s, S, toX, cam)}
			</View>
			{/* night, and the fire's glow */}
			<View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: s.bloodMoon && s.night ? "#2a0510" : "#060a2c", opacity: dark * 0.62 }]} />
			{dark > 0.1 && (
				<View pointerEvents="none" style={{ position: "absolute", left: toX(0) - 60 * S, top: ground - 50 * S, width: 120 * S, height: 70 * S, borderRadius: 60 * S, backgroundColor: "#FF9A3C", opacity: dark * (0.1 + 0.03 * Math.sin(tm * 9)) }} />
			)}
			{/* hud */}
			<Hud S={S} W={W} s={s} best={best} onPause={() => setPaused(true)} t={t} banner={banner} focusPlot={focusPlot} />
			{!intro && !s.over && <Controls held={held} />}
			{intro && (
				<Overlay>
					<Text style={styles.title}>{t("kingdom.title")}</Text>
					<Text style={styles.text}>{t("kingdom.intro")}</Text>
					{Platform.OS === "web" && <Text style={styles.hint}>{t("kingdom.controls")}</Text>}
					<Btn label={t("kingdom.start")} color="#1E9E57" onPress={restart} />
					<Btn label={t("kingdom.exit")} color="#444B66" onPress={exit} />
				</Overlay>
			)}
			{!intro && paused && !s.over && (
				<Overlay>
					<Text style={styles.title}>{t("kingdom.pause")}</Text>
					<Btn label={t("kingdom.resume")} color="#1E9E57" onPress={() => setPaused(false)} />
					<Btn label={t("kingdom.restart")} color="#7C3AED" onPress={restart} />
					<Btn label={t("kingdom.exit")} color="#444B66" onPress={exit} />
				</Overlay>
			)}
			{s.over && (
				<Overlay>
					<Text style={[styles.title, { color: "#F87171" }]}>{t("kingdom.over.title")}</Text>
					<Text style={styles.text}>{t("kingdom.over.text", { days: s.day })}</Text>
					<Text style={styles.hint}>{t("kingdom.stats", { coins: s.stats.coinsSpent, built: s.stats.built, kills: s.stats.kills })}</Text>
					<Text style={[styles.hint, newRecord && { color: GOLD }]}>{t("kingdom.over.best", { n: best })}</Text>
					{stones > 0 && <Text style={[styles.hint, { color: "#7BE3A5" }]}>{t("kingdom.stones", { n: stones })}</Text>}
					<Btn label={t("kingdom.restart")} color="#1E9E57" onPress={restart} />
					<Btn label={t("kingdom.exit")} color="#444B66" onPress={exit} />
				</Overlay>
			)}
			{winOpen && !s.over && (
				<Overlay>
					<Text style={[styles.title, { color: GOLD }]}>{t("kingdom.win.title")}</Text>
					<Text style={styles.text}>{t("kingdom.win.text", { n: s.day })}</Text>
					<Btn label={t("kingdom.win.keep")} color="#1E9E57" onPress={() => setWinOpen(false)} />
					<Btn label={t("kingdom.exit")} color="#444B66" onPress={exit} />
				</Overlay>
			)}
		</View>
	);
}

function renderPips(s: KingdomState, S: number, toX: (wx: number) => number, cam: number): React.ReactNode {
	const m = s.monarch.x;
	const out: React.ReactNode[] = [];
	for (const p of s.plots) {
		if (!isVisible(s, p) || Math.abs(p.x - m) > 130) continue;
		const cost = nextCost(p);
		if (cost <= 0) continue;
		const building = isBuilding(p);
		const x = toX(p.x);
		const focused = s.focus?.type === "plot" && s.focus.id === p.id;
		const w = 5 * S;
		const gap = S;
		const rowW = cost * (w + gap);
		out.push(
			<View key={`pp${p.id}`} pointerEvents="none" style={{ position: "absolute", left: x - rowW / 2, top: -(plotHeight(p) + (building ? 8 : 12)) * S, flexDirection: "row", gap }}>
				{building
					? <View style={{ width: 22 * S, height: 3 * S, backgroundColor: "#00000088" }}><View style={{ width: `${Math.min(100, (p.progress / (PLOT_WORK_OF(p) || 1)) * 100)}%`, height: "100%", backgroundColor: "#7BE3A5" }} /></View>
					: Array.from({ length: cost }, (_, i) => (
						<View key={i} style={{ width: w, height: w, borderRadius: w / 2, borderWidth: 1, borderColor: focused ? "#FFF3B0" : "#F6C64699", backgroundColor: i < p.paid ? GOLD : "#00000066" }} />
					))}
			</View>,
		);
	}
	void cam;
	return out;
}

import { PLOT_WORK } from "@/constants/Kingdom";
const PLOT_WORK_OF = (p: Plot) => PLOT_WORK[p.kind][p.level];

function FxView({ fx, x, S }: { fx: Fx; x: number; S: number }) {
	const k = Math.max(0, fx.age) / fx.life;
	if (fx.age < 0) return null;
	if (fx.kind === "death") {
		return <SheetSprite name="greed-death" frame={Math.floor(k * 12)} x={x} y={0} scale={S} flip={false} opacity={1 - k * 0.3} />;
	}
	if (fx.kind === "coin") {
		return <ImageSprite name="coin" x={x} y={0} scale={S * 0.7} lift={(fx.lift - k * 30) * S} opacity={1 - k} />;
	}
	return <View pointerEvents="none" style={{ position: "absolute", left: x - 7 * S, top: -(fx.lift + k * 14) * S - 10 * S, width: 14 * S, height: 10 * S, borderRadius: 6 * S, backgroundColor: "#d8cdb8", opacity: (1 - k) * 0.55, transform: [{ scale: 0.6 + k }] }} />;
}

function Hud({ S, W, s, best, onPause, t, banner, focusPlot }: { S: number; W: number; s: KingdomState; best: number; onPause: () => void; t: (k: string, v?: Record<string, string | number>) => string; banner: { text: string; tone: "day" | "night" | "blood" } | null; focusPlot: Plot | null }) {
	const coin = imageArt("coin");
	const m = s.monarch;
	const dayShare = s.night ? 1 : s.time / NIGHT_START;
	return (
		<View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
			<View style={styles.topLeft}>
				<View style={styles.pouch}>
					{coin && <ImageSprite name="coin" x={14} y={26} scale={1.6} />}
					<Text style={styles.pouchText}>{m.coins}<Text style={styles.pouchMax}>/{POUCH_MAX}</Text></Text>
				</View>
				<View style={styles.bar}><View style={{ width: `${(m.stamina / STAMINA_MAX) * 100}%`, height: "100%", backgroundColor: "#66D0FF" }} /></View>
			</View>
			<View style={styles.topCenter}>
				<Text style={[styles.day, s.night && { color: s.bloodMoon ? "#FF7A7A" : "#B9C6FF" }]}>{s.night ? (s.bloodMoon ? t("kingdom.bloodMoon") : t("kingdom.night", { n: s.day })) : t("kingdom.day", { n: s.day })}</Text>
				<View style={styles.clock}><View style={{ width: `${Math.min(100, dayShare * 100)}%`, height: "100%", backgroundColor: s.night ? "#7C8CF8" : "#FFD66B" }} /></View>
			</View>
			<Pressable accessibilityLabel={t("kingdom.pause")} onPress={onPause} style={styles.pauseBtn}><Text style={styles.pauseText}>II</Text></Pressable>
			{banner && <View style={[styles.banner, banner.tone === "blood" && { borderColor: "#FF7A7A" }]}><Text style={[styles.bannerText, banner.tone === "blood" && { color: "#FF9A9A" }]}>{banner.text}</Text></View>}
			{focusPlot && !isBuilding(focusPlot) && (
				<View style={[styles.hintBox, { top: 120 }]}><Text style={styles.hintText}>{t("kingdom.hint.plot", { have: focusPlot.paid, need: nextCost(focusPlot) })}</Text></View>
			)}
			{s.focus?.type === "vagrant" && <View style={[styles.hintBox, { top: 120 }]}><Text style={styles.hintText}>{t("kingdom.hint.vagrant")}</Text></View>}
			{s.focus?.type === "stand" && <View style={[styles.hintBox, { top: 120 }]}><Text style={styles.hintText}>{t("kingdom.hint.stand")}</Text></View>}
			{best > 0 && W > 700 && <Text style={styles.bestText}>{t("kingdom.over.best", { n: best })}</Text>}
			<View />
		</View>
	);
}

function Controls({ held }: { held: React.MutableRefObject<{ left: boolean; right: boolean; run: boolean; drop: boolean }> }) {
	const { t } = useLanguage();
	const hold = (key: "left" | "right" | "run" | "drop") => ({
		onPressIn: () => { held.current[key] = true; },
		onPressOut: () => { held.current[key] = false; },
	});
	return (
		<View pointerEvents="box-none" style={styles.controls}>
			<View style={styles.row}>
				<Pressable {...hold("left")} style={({ pressed }) => [styles.pad, pressed && styles.padOn]} accessibilityLabel="left"><Text style={styles.padText}>◀</Text></Pressable>
				<Pressable {...hold("right")} style={({ pressed }) => [styles.pad, pressed && styles.padOn]} accessibilityLabel="right"><Text style={styles.padText}>▶</Text></Pressable>
			</View>
			<View style={styles.row}>
				<Pressable {...hold("run")} style={({ pressed }) => [styles.pad, styles.padSmall, pressed && styles.padOn]}><Text style={styles.padLabel}>{t("kingdom.run")}</Text></Pressable>
				<Pressable {...hold("drop")} style={({ pressed }) => [styles.pad, styles.padCoin, pressed && styles.padCoinOn]}><Text style={styles.coinLabel}>{t("kingdom.coin")}</Text></Pressable>
			</View>
		</View>
	);
}

function Overlay({ children }: { children: React.ReactNode }) {
	return <View style={styles.overlay}><View style={styles.card}>{children}</View></View>;
}

function Btn({ label, color, onPress }: { label: string; color: string; onPress: () => void }) {
	return <Pressable onPress={onPress} style={[styles.btn, { backgroundColor: color }]}><Text style={styles.btnText}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
	root: { backgroundColor: "#000", overflow: "hidden", zIndex: 150 },
	topLeft: { position: "absolute", left: 12, top: 12, gap: 6 },
	pouch: { flexDirection: "row", alignItems: "center", height: 32, paddingLeft: 30, paddingRight: 10, backgroundColor: "#000000A0", borderRadius: 8, borderWidth: 1, borderColor: "#F6C64666" },
	pouchText: { color: GOLD, fontFamily: "SilkscreenBold", fontSize: 16 },
	pouchMax: { color: "#9aa", fontSize: 11 },
	bar: { width: 92, height: 6, backgroundColor: "#00000099", borderRadius: 3, overflow: "hidden" },
	topCenter: { position: "absolute", left: 0, right: 0, top: 12, alignItems: "center", gap: 5 },
	day: { color: "#FFE9A8", fontFamily: "SilkscreenBold", fontSize: 16, textShadowColor: "#000", textShadowRadius: 3 },
	clock: { width: 130, height: 6, backgroundColor: "#00000099", borderRadius: 3, overflow: "hidden" },
	pauseBtn: { position: "absolute", right: 12, top: 12, width: 38, height: 38, borderRadius: 8, backgroundColor: "#000000A0", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#ffffff44" },
	pauseText: { color: "#fff", fontFamily: "SilkscreenBold", fontSize: 14 },
	banner: { position: "absolute", left: 20, right: 20, top: 70, alignSelf: "center", alignItems: "center", paddingVertical: 8, paddingHorizontal: 14, backgroundColor: "#000000B0", borderRadius: 8, borderWidth: 1, borderColor: "#9aa7ff" },
	bannerText: { color: "#E6E9FF", fontFamily: "Silkscreen", fontSize: 13, textAlign: "center" },
	hintBox: { position: "absolute", alignSelf: "center", paddingVertical: 5, paddingHorizontal: 10, backgroundColor: "#000000A0", borderRadius: 6 },
	hintText: { color: "#FFE9A8", fontFamily: "Silkscreen", fontSize: 12 },
	bestText: { position: "absolute", left: 14, top: 84, color: "#ffffffaa", fontFamily: "Silkscreen", fontSize: 11 },
	controls: { position: "absolute", left: 0, right: 0, bottom: 18, paddingHorizontal: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
	row: { flexDirection: "row", gap: 12, alignItems: "flex-end" },
	pad: { width: 72, height: 72, borderRadius: 14, backgroundColor: "#00000088", borderWidth: 2, borderColor: "#ffffff55", alignItems: "center", justifyContent: "center" },
	padOn: { backgroundColor: "#ffffff33" },
	padSmall: { width: 64, height: 52 },
	padCoin: { width: 96, height: 96, borderRadius: 48, backgroundColor: "#7a5a10CC", borderColor: GOLD },
	padCoinOn: { backgroundColor: "#c99a22" },
	padText: { color: "#fff", fontSize: 28 },
	padLabel: { color: "#fff", fontFamily: "SilkscreenBold", fontSize: 12 },
	coinLabel: { color: "#FFF3B0", fontFamily: "SilkscreenBold", fontSize: 15 },
	overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "#000000AA", alignItems: "center", justifyContent: "center", padding: 20 },
	card: { width: "100%", maxWidth: 420, padding: 20, borderRadius: 14, backgroundColor: "#141a33", borderWidth: 2, borderColor: "#7C8CF8", gap: 12, alignItems: "center" },
	title: { color: "#FFE9A8", fontFamily: "SilkscreenBold", fontSize: 26, textAlign: "center" },
	text: { color: "#E6E9FF", fontFamily: "Silkscreen", fontSize: 13, textAlign: "center", lineHeight: 20 },
	hint: { color: "#9aa7ff", fontFamily: "Silkscreen", fontSize: 11, textAlign: "center" },
	btn: { minWidth: 200, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 10, alignItems: "center" },
	btnText: { color: "#fff", fontFamily: "SilkscreenBold", fontSize: 14 },
});
