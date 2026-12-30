"use dom";

// The stand for the ears: every theme and every sound of the Siege behind a button of its own. Only for development, the
// Siege screen opens it (components/SiegeHub.tsx); it is a page of its own on a phone, where the synthesizer needs one.

import React, { useEffect, useRef, useState } from "react";
import type { DOMProps } from "expo/dom";
import type { SiegeFx } from "../fx";
import { siegeAudio, type Ambience, type ThemeId } from "./index";

const CALM: Ambience = { wind: 0, rain: 0, night: 0, season: "summer", cave: false, fire: 0, attack: false, stage: "away", blood: false, lost: false, chase: 0, sea: 0 };
/** the scene that calls for each theme, just as the game tells it */
const THEMES: { id: ThemeId; name: string; about: string; scene: Partial<Ambience> }[] = [
	{ id: "day", name: "День", about: "лютня, флейта, тёплый фон", scene: {} },
	{ id: "dawn", name: "Рассвет", about: "один раз после ночи, потом день", scene: {} },
	{ id: "winter", name: "Зима", about: "музыкальная шкатулка, 3/4", scene: { season: "winter" } },
	{ id: "night", name: "Ночь: тишина перед набегом", about: "арфа в темноте", scene: { night: 1 } },
	{ id: "night", name: "Ночь: набег идёт", about: "барабаны и струнные", scene: { night: 1, stage: "walk" } },
	{ id: "night", name: "Ночь: бой у стены", about: "вступает медь", scene: { night: 1, stage: "attack", attack: true } },
	{ id: "blood", name: "Кровавая луна", about: "колокол, тяжёлые барабаны", scene: { night: 1, stage: "walk", blood: true } },
	{ id: "blood", name: "Кровавая луна: бой", about: "всё сразу", scene: { night: 1, stage: "attack", attack: true, blood: true } },
	{ id: "cave", name: "Пещера", about: "гул и редкие капли", scene: { cave: true, night: 1, stage: "walk" } },
	{ id: "escape", name: "Побег от огня: огонь далеко", about: "галоп", scene: { cave: true, night: 1, stage: "walk", chase: 0.2 } },
	{ id: "escape", name: "Побег от огня: огонь рядом", about: "галоп и рёв пламени", scene: { cave: true, night: 1, stage: "walk", chase: 1 } },
	{ id: "victory", name: "Победа", about: "фанфары, один раз", scene: {} },
	{ id: "defeat", name: "Поражение", about: "один раз", scene: {} },
];

type Try = [name: string, ...events: (SiegeFx | [after: number, event: SiegeFx])[]];
const ride = (surface: "grass" | "stone" | "wood" | "snow" | "cave", gait: "walk" | "trot" | "gallop"): Try[1][] => {
	const gap = gait === "gallop" ? 105 : gait === "trot" ? 230 : 330;
	// three beats and a breath in the gallop
	return Array.from({ length: 12 }, (_, i) => [i * gap + (gait === "gallop" ? Math.floor(i / 3) * 130 : 0), { t: "hoof", x: 0, gait, surface, gain: gait === "walk" ? 0.16 : gait === "trot" ? 0.2 : 0.26 }] as [number, SiegeFx]);
};
const times = (n: number, gap: number, event: (i: number) => SiegeFx) => Array.from({ length: n }, (_, i) => [i * gap, event(i)] as [number, SiegeFx]);

const SOUNDS: { group: string; list: Try[] }[] = [
	{ group: "Монеты", list: [
		["Звон о землю", { t: "coinBounce", x: 0, vel: 1 }, [220, { t: "coinBounce", x: 0, vel: 0.55 }], [360, { t: "coinBounce", x: 0, vel: 0.3 }]],
		["Поднять монету", { t: "coinPick", x: 0 }],
		["В мешок, горсть", ...times(6, 130, (i) => ({ t: "purse", n: i }))],
		["Не хватает монет", { t: "denied", x: 0 }],
		["Оплата по слотам", ...times(6, 170, (i) => ({ t: "coinSlot", x: 0, row: 16, n: i }))],
		["Сундук", { t: "chest", x: 0, row: 20 }],
		["Корона упала", { t: "crownFall", x: 0 }], ["Корона снова на голове", { t: "crownUp", x: 0 }],
	] },
	{ group: "Лошадь", list: [
		["Шаг, трава", ...ride("grass", "walk")], ["Рысь, камень", ...ride("stone", "trot")], ["Галоп, трава", ...ride("grass", "gallop")], ["Галоп, камень", ...ride("stone", "gallop")],
		["Галоп, мостки", ...ride("wood", "gallop")], ["Галоп, снег", ...ride("snow", "gallop")], ["Галоп, пещера", ...ride("cave", "gallop")],
		["Пасётся", ...times(3, 620, () => ({ t: "graze", x: 0 }))], ["Фырканье", { t: "snort", x: 0 }], ["Ржание", { t: "neigh", x: 0 }], ["Рык (волк, крокодил)", { t: "growl", x: 0 }], ["Посадка отшельника", { t: "seat", x: 0 }],
	] },
	{ group: "Оборона", list: [
		["Лук и попадание", { t: "arrowLoose", x: -8, toX: 8, flightMs: 600 }, [600, { t: "arrowHit", x: 8 }]],
		["Залп лучников", ...times(4, 140, (i) => ({ t: "arrowLoose", x: -10 + i * 2, toX: 12, flightMs: 600 }))],
		["Баллиста", { t: "bolt", x: -8, toX: 14, flightMs: 500 }],
		["Катапульта, камень", { t: "catapult", x: -10, toX: 12, flightMs: 900 }, [900, { t: "stoneHit", x: 12 }]],
		["Катапульта, бочка огня", { t: "catapult", x: -10, toX: 12, flightMs: 900 }, [900, { t: "fireBurst", x: 12 }]],
		["Удар в стену", { t: "wallBlow", x: 0, breach: false }], ["Стена рухнула", { t: "wallBlow", x: 0, breach: true }], ["Палисад: удар", { t: "wallBlow", x: 0, breach: false, wood: true }], ["Палисад рухнул", { t: "wallBlow", x: 0, breach: true, wood: true }], ["Копьё сломано", { t: "spearBreak", x: 0 }],
		["Меч по врагу", { t: "clash", x: 0, by: "blade" }], ["Копьё по врагу", { t: "clash", x: 0, by: "spear" }], ["Инструмент выбит из рук", { t: "toolFall", x: 0 }],
		["Рог тревоги", { t: "horn", x: 0 }],
	] },
	{ group: "Работа", list: [
		["Молотки стройки", ...times(8, 260, () => ({ t: "hammer", x: 0, kind: "build" }))], ["Здание растёт", { t: "raise", x: 0, w: 6 }], ["Постройка готова", { t: "built", x: 0 }], ["Телега или бомба катится", ...times(4, 640, () => ({ t: "wheels", x: 0 }))], ["Взяли инструмент", { t: "spark", x: 0 }],
		["Рубка", ...times(6, 420, () => ({ t: "hammer", x: 0, kind: "chop" }))], ["Дерево падает", { t: "treeFall", x: 0, h: 12, way: 1 }],
	] },
	{ group: "Море", list: [["Корабельный колокол", { t: "bell", x: 0 }], ["Отплытие", { t: "castOff", x: 0 }], ["Рыба", { t: "splash", x: 0 }]] },
	{ group: "Скакуны", list: [
		["Грифон: крылья", { t: "wingBeat", x: -3, dir: -1 }, { t: "wingBeat", x: 3, dir: 1 }], ["Огненный конь: щит", { t: "aegis", x: 0 }],
		["Огненный конь: копыта", ...times(12, 130, () => ({ t: "hoofFire", x: 0, dir: 1 }))], ["Руна огня", { t: "rune", kind: "fire", x: 0, set: true }], ["Руна льда", { t: "rune", kind: "ice", x: 0, set: true }], ["Руна молнии", { t: "rune", kind: "bolt", x: 0, set: true }], ["Руна золота", { t: "rune", kind: "gold", x: 0, set: true }], ["Вспышка стены", { t: "flare", x: 0 }], ["Гром рядом", { t: "thunder", x: 0 }], ["Гром вдали", { t: "thunder" }], ["Птицы вспархивают", { t: "flush", x: 0 }], ["Склеп дышит", { t: "curse", x: 0, up: 3 }], ["Гнездо лопается", { t: "curse", x: 0, up: 2, loud: true }], ["Крокодил: струя огня", { t: "breath", x: 0, toX: 20, ms: 520 }], ...([["cry", "клич"], ["blaze", "пламя"], ["frost", "лёд"], ["venom", "яд"], ["shade", "тень"], ["dawn", "рассвет"]] as const).map(([kind, name]): [string, SiegeFx] => ["Навык: " + name, { t: "skill", kind, x: 0, toX: 0, ms: 4000 }]), ...([["alarm", "тревога"], ["archers", "лучники"], ["builders", "строители"], ["rider", "клич героя"], ["greet", "приветствие"], ["chatter", "говор в лагере"]] as const).map(([who, name]): [string, SiegeFx] => ["Голос: " + name, { t: "shout", x: 0, who }]), ["Ремесло: наковальня", { t: "craft", x: 0, kind: "anvil" }], ["Ремесло: коса", { t: "craft", x: 0, kind: "scythe" }], ["Ремесло: лук", { t: "craft", x: 0, kind: "bow" }], ["Волк: прыжок", { t: "pounce", x: 0, dir: 1 }], ["Волк: укус", { t: "clash", x: 0, by: "bite" }], ["Олень убегает", ...times(6, 250, () => ({ t: "bolting", x: 0 }))],
	] },
	{ group: "Враги", list: [
		["Бросок камня", { t: "stoneThrow", x: 0, toX: 10, flightMs: 700 }, [700, { t: "stoneHit", x: 10 }]], ["Плевок", { t: "spit", x: 0 }], ["Летун схватил", { t: "grab", x: 0, row: 12 }],
		["Замахнулся на всадника", { t: "snarl", x: 0 }], ["Мелкий враг убит", { t: "foeDown", x: 0, big: false }], ["Громила убит", { t: "foeDown", x: 0, big: true }], ["Удар по порталу", { t: "riftHit", x: 0 }], ["Телепорт", { t: "teleport", x: 0 }], ["Статуя проснулась", { t: "bless", x: 0 }],
		["Колокол сумерек", { t: "duskBell" }], ["Рёв волны мести", { t: "wrath" }],
		["Наступает ночь", { t: "nightFalls", night: 0, blood: false }], ["Кровавая тревога", { t: "nightFalls", night: 0, blood: true }],
	] },
	{ group: "Пещера", list: [
		["Кокон открылся", { t: "caveOpen", x: 0 }], ["Кокон сломан", { t: "caveBreak", x: 0 }], ["Жижа", { t: "ooze", x: 0 }], ["Фитиль, 1 с", ...times(4, 260, () => ({ t: "fuse", x: 0 }))], ["Взрыв", { t: "caveBlast", x: 0, dir: -1 }], ["Обвал", { t: "collapse", x: 0, w: 16 }],
		["Гул земли, 2 с", { t: "rumble", level: 0.3 }, [2000, { t: "rumble", level: 0 }]],
	] },
];
const AROUND: { name: string; scene: Partial<Ambience> }[] = [
	{ name: "Летнее утро: птицы, ветер", scene: { wind: 0.4 } }, { name: "Берег: волны, чайки", scene: { sea: 1 } }, { name: "Дождь", scene: { rain: 1, wind: 0.8 } }, { name: "Костёр", scene: { fire: 1 } },
	{ name: "Ночь: сверчки, сова", scene: { night: 1 } }, { name: "Пещера: капли", scene: { cave: true } }, { name: "Стена огня рядом", scene: { cave: true, chase: 1 } },
];

const PAINT = {
	page: { position: "absolute", inset: 0, overflow: "auto", background: "#141727", color: "#E8E4F0", font: "14px/1.35 Silkscreen, monospace", padding: 14, boxSizing: "border-box" } as React.CSSProperties,
	head: { color: "#FACC15", fontSize: 15, margin: "18px 0 8px" } as React.CSSProperties,
	grid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(168px, 1fr))", gap: 8 } as React.CSSProperties,
	button: (on: boolean): React.CSSProperties => ({ font: "inherit", textAlign: "left", color: on ? "#141727" : "#E8E4F0", background: on ? "#FACC15" : "#242843", border: "2px solid " + (on ? "#FFF3B0" : "#3C426B"), borderRadius: 8, padding: "10px 12px", minHeight: 48, cursor: "pointer" }),
};

type Props = { /** the player's volumes: the stand begins with them */ sfx: number; music: number; close: () => Promise<void> | void; claim?: (on: boolean) => Promise<void> | void; dom?: DOMProps };

export default function SoundStand({ sfx, music, close, claim }: Props) {
	const [loud, setLoud] = useState({ sfx: sfx || 0.7, music: music || 0.5 });
	/** what is on: "theme 3", "around 1", or the sound just played */
	const [scene, setScene] = useState<string | null>(null);
	const [now, setNow] = useState("");
	const [state, setState] = useState("");
	const world = useRef<Partial<Ambience> | null>(null);
	const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
	const seat = useRef({}).current;
	const before = useRef({ sfx, music });
	before.current = { sfx, music };

	useEffect(() => {
		siegeAudio.start(seat);
		siegeAudio.stay(seat);
		siegeAudio.only(seat);
		const stop = claim && siegeAudio.onClaim((on) => void claim(on));
		const tell = setInterval(() => {
			if (world.current) siegeAudio.ambience({ ...CALM, ...world.current }, seat);
			const s = siegeAudio.stats;
			setState(`${s.state === "running" ? "звук включён" : "нажмите любую кнопку"} · тема: ${s.theme ?? "нет"} · голосов: ${s.voices}`);
		}, 100);
		return () => {
			clearInterval(tell);
			timers.current.forEach(clearTimeout);
			stop?.();
			siegeAudio.hear({ t: "rumble", level: 0 });
			siegeAudio.only(null);
			siegeAudio.release(seat);
			siegeAudio.depart(seat);
			siegeAudio.setVolume(before.current.sfx);
			siegeAudio.setMusicVolume(before.current.music);
		};
	}, []);
	useEffect(() => {
		siegeAudio.setVolume(loud.sfx);
		siegeAudio.setMusicVolume(loud.music);
	}, [loud]);

	const quiet = () => {
		timers.current.forEach(clearTimeout);
		timers.current = [];
		siegeAudio.hear({ t: "rumble", level: 0 });
		setNow("");
	};
	const silence = () => {
		quiet();
		world.current = null;
		setScene(null);
		siegeAudio.only(seat);
	};
	const show = (key: string, ambience: Partial<Ambience>) => {
		quiet();
		if (scene === key) { silence(); return false; }
		siegeAudio.only(seat);
		setScene(key);
		world.current = ambience;
		return true;
	};
	const theme = (i: number) => {
		const { id, scene: ambience } = THEMES[i];
		// some are played once, by what happened
		const once = id === "victory" || id === "defeat" || id === "dawn";
		if (show("theme " + i, once ? { tune: null } : ambience) && once) siegeAudio.crown(id);
	};
	const around = (i: number) => void show("around " + i, { ...AROUND[i].scene, tune: null });
	const sound = ([name, ...events]: Try, at = 0): number => {
		let last = 0;
		timers.current.push(setTimeout(() => setNow(name), at));
		for (const e of events) {
			const [after, event] = Array.isArray(e) ? e : [0, e] as const;
			last = Math.max(last, after);
			// a new number every time: one night has one call
			const fresh = event.t === "nightFalls" ? { ...event, night: Math.random() } : event;
			if (at + after) timers.current.push(setTimeout(() => siegeAudio.hear(fresh), at + after));
			else siegeAudio.hear(fresh);
		}
		return last;
	};
	const all = () => {
		quiet();
		let at = 100;
		for (const one of SOUNDS.flatMap(({ list }) => list)) at += sound(one, at) + 1500;
	};

	return (
		<div style={PAINT.page} data-testid="siege-sound-stand">
			<div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, position: "sticky", top: -14, background: "#141727", padding: "10px 0", zIndex: 1 }}>
				<button style={PAINT.button(false)} onClick={() => void close()}>Закрыть</button>
				<button style={PAINT.button(false)} onClick={silence}>Тишина</button>
				<button style={PAINT.button(false)} onClick={all}>Все звуки подряд</button>
				<label>Музыка <input type="range" min={0} max={1} step={0.05} value={loud.music} onChange={(e) => setLoud({ ...loud, music: Number(e.target.value) })} /></label>
				<label>Звуки <input type="range" min={0} max={1} step={0.05} value={loud.sfx} onChange={(e) => setLoud({ ...loud, sfx: Number(e.target.value) })} /></label>
				<span data-testid="siege-sound-state" style={{ color: "#9AA3D8" }}>{state}</span>
			</div>
			<div style={PAINT.head}>Музыка</div>
			<div style={PAINT.grid}>{THEMES.map(({ name, about }, i) => <button key={name} data-sound="theme" style={PAINT.button(scene === "theme " + i)} onClick={() => theme(i)}>{name}<br /><small style={{ opacity: 0.75 }}>{about}</small></button>)}</div>
			<div style={PAINT.head}>Вокруг</div>
			<div style={PAINT.grid}>{AROUND.map(({ name }, i) => <button key={name} data-sound="around" style={PAINT.button(scene === "around " + i)} onClick={() => around(i)}>{name}</button>)}</div>
			{SOUNDS.map(({ group, list }) => <React.Fragment key={group}>
				<div style={PAINT.head}>{group}</div>
				<div style={PAINT.grid}>{list.map((one) => <button key={one[0]} data-sound="one" style={PAINT.button(now === one[0])} onClick={() => { quiet(); sound(one); setNow(one[0]); }}>{one[0]}</button>)}</div>
			</React.Fragment>)}
		</div>
	);
}
