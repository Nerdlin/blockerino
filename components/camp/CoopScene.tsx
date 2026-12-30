import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { StyleSheet, Text, View } from "react-native";
import { createStore, Provider, useAtomValue, useStore } from "jotai";
import { caveOpen, CAMP_MAX_LEVEL, nextCost, type BuildingId, type CampState } from "@/constants/Camp";
import { frontAtom, techFor, techOf } from "@/constants/CampFront";
import { onFlush } from "@/constants/CampStay";
import { alignCampClock, campAway, campInCompany, campNow, campStopped, holdCamp } from "@/constants/CampTime";
import { BOOTHS, type Booth } from "@/constants/CampWorld";
import { COOP_BEAT, CoopContext, type Frame } from "@/constants/CoopLink";
import { DuoSession, type DuoSave } from "@/constants/DuoSession";
import { duoTopic, writeDuo } from "@/constants/DuoStore";
import { languageAtom, useLanguage } from "@/constants/Localization";
import { RoomChannel } from "@/constants/RoomSocket";
import type { Shop } from "@/siege-engine/phone/shop";
import type CampScene from "../CampScene";
import { PixelFrame } from "./PixelHud";

// The Siege for up to four (constants/DuoSession.ts): the scene of a village that is nobody's own. It stands on a store of its own, so
// the camp of this player is neither shown nor touched, and the room of the village is opened and closed here.

export type DuoEntry = { save: DuoSave; /** by a code he was told */ guest?: boolean };
type Props = React.ComponentProps<typeof CampScene>;
type Bare = Omit<Props, "coop">;
const EVENT = "siege";

function openRoom(entry: DuoEntry, store: ReturnType<typeof createStore>): { duo: DuoSession; close: () => void } {
	const room = new RoomChannel(duoTopic(entry.save.code));
	const mine = campNow();
	// the quickest frame of the last two seconds tells the hour best: the others were longer on their way
	let best = -Infinity, beats = 0;
	let kept: { seat: number; rev: number; d: string | null } | null = null;
	const duo = new DuoSession(entry.save, {
		store, write: writeDuo, now: () => Date.now(),
		clock: () => ({ now: campNow(), held: campStopped() }),
		asleep: campAway,
		align: (now, held) => {
			holdCamp("host", held);
			if (held) { alignCampClock(now); best = -Infinity; beats = 0; return; }
			const ahead = now - Date.now();
			best = Math.max(best, ahead);
			if (beats++ % 25) return;
			alignCampClock(Date.now() + best, beats === 1 ? 0 : 90);
			best = ahead;
		},
		line: {
			send: (frame: Frame) => void room.send({ type: "broadcast", event: EVENT, payload: frame }),
			keep: (rev, village) => room.keep(rev, village),
			giveUp: () => void room.giveUp(),
			renew: () => room.renew(),
		},
	}, entry.guest);
	const seatIn = (key: string) => (/^seat[0-3]$/.test(key) ? Number(key[4]) : -1);
	const others = (seat: number) => Object.keys(room.presenceState()).map(seatIn).filter((it) => it >= 0 && it !== seat);
	room.on("broadcast", { event: EVENT }, ({ payload }: { payload: Frame }) => { if (payload && typeof payload.k === "string" && typeof payload.from === "string") duo.receive(payload); });
	room.on("presence", { event: "join" }, ({ key }: { key: string }) => { const seat = seatIn(key); if (seat >= 0 && seat !== duo.save.seat) duo.seen(seat, true); });
	room.on("presence", { event: "leave" }, ({ key }: { key: string }) => { const seat = seatIn(key); if (seat >= 0 && seat !== duo.save.seat) duo.seen(seat, false); });
	room.onKept = (it) => { kept = it; };
	room.onFull = () => duo.full();
	room.subscribe((status) => {
		if (status === "SUBSCRIBED") {
			// the seat says who he is here: a second device of the same player takes the place of the first
			const seat = kept ? kept.seat : entry.guest ? 1 : duo.save.seat;
			const friends = others(seat);
			void room.trackAs("seat" + seat);
			duo.joined({ kept, friends });
		} else if (status === "CLOSED") duo.replaced();
		else duo.down();
	});
	const beat = globalThis.setInterval(() => duo.tick(), COOP_BEAT), unflush = onFlush(() => duo.flush());
	return { duo, close: () => {
		globalThis.clearInterval(beat);
		unflush();
		duo.end();
		holdCamp("host", false);
		alignCampClock(mine);
		// the last save and the farewell have to leave before the line is cut
		globalThis.setTimeout(() => void room.unsubscribe(), 300);
	} };
}

export function CoopScene({ coop: entry, Scene, ...props }: Bare & { coop: DuoEntry; Scene: React.ComponentType<Props> }) {
	const root = useStore();
	const [open, setOpen] = useState<{ duo: DuoSession; store: ReturnType<typeof createStore> } | null>(null);
	const first = useRef(entry);
	first.current = entry;
	useEffect(() => {
		const store = createStore();
		store.set(languageAtom, root.get(languageAtom));
		campInCompany(true);
		const { duo, close } = openRoom(first.current, store);
		setOpen({ duo, store });
		return () => { close(); campInCompany(false); setOpen(null); };
	}, [entry.save.code, root]);
	const height = (props.rows ?? 33) * (props.worldScale ?? 1);
	return <View style={{ width: props.width, height, backgroundColor: "#141727" }}>
		{open && <Provider store={open.store}><Village duo={open.duo} Scene={Scene} {...props} /><Told duo={open.duo} /></Provider>}
	</View>;
}

function Village({ duo, Scene, held, ...props }: Bare & { duo: DuoSession; Scene: React.ComponentType<Props> }) {
	const version = useSyncExternalStore(duo.subscribe, () => duo.version, () => 0);
	const { t } = useLanguage();
	const front = useAtomValue(frontAtom);
	const { coop } = duo, { camp, purses } = duo.goods, coins = purses[duo.save.seat].coins, together = duo.together;
	// his menu does not stop the hour of the friend
	useEffect(() => { holdCamp("menu", !!held && !together); return () => holdCamp("menu", false); }, [held, together]);
	const base = useRef(props.shop);
	base.current = props.shop;
	const tech = techOf(front, camp.levels), goods = JSON.stringify([camp, coins]);
	const shop = useMemo(() => base.current && duoShop(() => base.current!, duo, camp, coins, tech, !!front.endless, t),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[duo, goods, tech, !!front.endless, t]);
	void version;
	if (duo.phase !== "play" || !coop || (coop.role === "guest" && (!coop.world || !coop.hour || coop.cave))) return null;
	return <CoopContext.Provider value={coop}>
		<Scene key={duo.turn} {...props} levels={camp.levels} earned={camp.earned} styles={camp.styles} districts={camp.districts} shop={shop} />
	</CoopContext.Provider>;
}

function duoShop(base: () => Shop, duo: DuoSession, camp: CampState, coins: number, tech: number, endless: boolean, t: (key: string, args?: Record<string, string | number>) => string): Shop {
	const own = base(), say = (cue: string) => base().sound?.(cue as Parameters<NonNullable<Shop["sound"]>>[0]); // the player of the app knows all its sounds
	const deal = async (method: string, arg?: string) => { const ok = await duo.ask(method, arg); say(ok ? "buildDone" : "invalidPlacement"); return ok; };
	const locked = (id: BuildingId) => { const need = techFor(camp.levels[id] + 1); return camp.levels[id] < CAMP_MAX_LEVEL && need > tech ? t(need === 2 ? "camp.need.iron" : "camp.need.stone") : null; };
	return {
		...own, coins, districts: camp.districts, cavern: caveOpen(camp) && !camp.caveUntil && !endless, sound: say,
		locked: Object.fromEntries((Object.keys(BOOTHS) as Booth[]).flatMap((stand) => { const why = locked(BOOTHS[stand].building); return why ? [[stand, why]] : []; })),
		price: (stand) => nextCost(camp, BOOTHS[stand].building),
		label: (stand) => { const id = BOOTHS[stand].building; return nextCost(camp, id) === null ? null : t("camp.lot", { name: t(`camp.building.${id}`), n: camp.levels[id] + 1 }); },
		buy: (stand, shown) => deal("buy", shown === undefined ? stand : stand + ":" + shown),
		grow: (yard, shown) => deal("grow", yard + ":" + shown),
		hire: (n) => duo.ask("hire", n === undefined ? undefined : String(n)),
		pickup: () => { void duo.ask("pickup"); say("coinIn"); },
		defeat: async () => duo.defeat(),
		...(own.expedition ? { expedition: { ...own.expedition, victory: undefined, ready: !camp.caveUntil && caveOpen(camp) && !endless, finish: async () => duo.finish() } } : {}),
	};
}

/** One line under the sky about the other rider and the crowns, while there is something to say. */
function Told({ duo }: { duo: DuoSession }) {
	const { t } = useLanguage();
	useSyncExternalStore(duo.subscribe, () => duo.version, () => 0);
	const { phase, coop } = duo, { code, met } = duo.save, n = coop ? coop.riders : 1;
	const [news, setNews] = useState("");
	const was = useRef<number | null>(null);
	useEffect(() => {
		if (phase !== "play") return;
		let over: ReturnType<typeof globalThis.setTimeout> | undefined;
		// a change of the leader takes a moment in which nobody is counted right
		const told = globalThis.setTimeout(() => {
			const before = was.current;
			was.current = n;
			if (before === n) return;
			setNews(n > (before ?? 1) ? "came" : before !== null ? (n > 1 ? "fewer" : "gone") : met ? "alone" : "tell");
			over = globalThis.setTimeout(() => setNews(""), n > 1 || before !== null || met ? 5000 : 14000);
		}, was.current === null ? 0 : 1200);
		return () => { globalThis.clearTimeout(told); globalThis.clearTimeout(over); setNews(""); };
	}, [phase, n]);
	const lying = duo.goods.lying;
	const key = phase !== "play" ? phase
		: coop?.role === "guest" && (!coop.world || !coop.hour) ? "seek" : coop?.role === "guest" && coop.cave ? "cave"
		: lying.length ? (lying.some((it) => it.seat === duo.save.seat) ? "fell" : "fellhis") : coop?.bare ? "bare" : coop?.bareFriends ? "friendbare"
		: coop?.role === "guest" && coop.held ? "held" : news;
	if (!key) return null;
	return <View pointerEvents="none" testID="camp-coop-told" style={[styles.told, (phase !== "play" || key === "seek" || key === "cave") && styles.middle]}>
		<PixelFrame style={{ paddingVertical: 7, paddingHorizontal: 14 }}><Text style={styles.text}>{t("camp.coop." + key, { code, n })}</Text></PixelFrame>
	</View>;
}
const styles = StyleSheet.create({
	told: { position: "absolute", left: 60, right: 60, top: 14, alignItems: "center" },
	middle: { top: 0, bottom: 0, justifyContent: "center" },
	text: { color: "#F4E9D2", fontFamily: "Silkscreen", fontSize: 12, lineHeight: 17, textAlign: "center" },
});
