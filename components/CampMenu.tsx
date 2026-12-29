import { frontAtom, ISLANDS, islandNumber, techFor, techOf } from "@/constants/CampFront";
import { useAtomValue, useSetAtom } from "jotai";
import React, { useState, useRef } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import CampScene, { BuildingThumb } from "./CampScene";
import { BOOTHS, type Booth } from "@/constants/CampWorld";
import CampFullscreen from "./CampFullscreen";
import CampLegends from "./CampLegends";
import CampBonuses, { BUILDING_COLORS, bonusStates, bonusSummary } from "./CampBonuses";
import CampChronicle from "./CampChronicle";
import CampEndless, { endlessNote } from "./CampEndless";
import { beginEndless, endlessOpen, PURSE_LESS, type Vow } from "@/constants/Endless";
import { useEndlessRecord } from "@/constants/EndlessRecord";
import { useLegends, type LegendState } from "@/constants/Legends";
import CampFolkLooks from "./CampFolkLooks";
import { fitFontSize } from "@/constants/FitName";
import { useTheme } from "@/constants/Theme";
import { useLanguage } from "@/constants/Localization";
import { useSoundSettings } from "@/constants/Sound";
import { buzz } from "@/constants/Haptic";
import { track } from "@/constants/Analytics";
import { caveOpen, BUILDING_IDS, CAMP_MAX_LEVEL, nextCost, STYLE_IDS, ownedKey, styleCost, type BuildingId, type District, type StyleId } from "@/constants/Camp";
import { loseCamp, newReign, viewAtom, useCamp } from "@/constants/CampStore";
import { campLoadingAtom, stayAtom } from "@/constants/CampStay";
import { loadShopState, useShopState } from "@/constants/Shop";
import UiIcon from "./UiIcon";
import { CAMP_GRID_H, CAMP_GRID_W } from "@/constants/CampArt";
import { usePhoneCamp } from "@/siege-engine/phone/PhoneCamp";
import { useSiegeEngine } from "@/siege-engine/SiegeStage";
import { ShopButton, ShopPlate } from "./camp/ShopPlate";


/** The camp: what the nights of Siege have built, and what the stones can still build. */
export default function CampMenu({ sortie, board }: { /** the way to the board, under the way into the camp */ sortie?: React.ReactNode; /** the nights of all the players, in a room of its own */ board?: React.ReactNode } = {}) {
	const enter = useRef<(() => void) | null>(null);
	const { t } = useLanguage();
	const { currentTheme } = useTheme();
	const { playSfx } = useSoundSettings();
	const front = useAtomValue(frontAtom);
	const loading = useAtomValue(campLoadingAtom);
	const { hire, villageAction, camp, meta, collect, upgrade, buy, buyLook, wearLook } = useCamp();
	const { legends, worn, hero, wear } = useLegends();

	const setCamp = useSetAtom(viewAtom), setFront = useSetAtom(frontAtom), setStay = useSetAtom(stayAtom), reigned = useEndlessRecord();
	const { commit: commitShopState } = useShopState();
	const { width, height } = useWindowDimensions();
	const [note, setNote] = useState<string | null>(null);
	const [tab, setTab] = useState<"camp" | "hero" | "chronicle" | "board">("camp");
	const [expanded, setExpanded] = useState(false);
	const [looks, setLooks] = useState(false);
	const [guide, setGuide] = useState(false);
	const [endless, setEndless] = useState(false);
	// the level the looks are shown at, so every level of a look can be seen before buying
	const [previewLevel, setPreviewLevel] = useState(CAMP_MAX_LEVEL);
	// three looks of a building side by side, sized by the room the grid really has
	const [gridWidth, setGridWidth] = useState(0);
	const lookWidth = Math.floor(((gridWidth || Math.min(width - 48, 420)) - 44) / 3);
	// On a phone the scene takes the whole card, edge to edge, and is taller: it is the game, not a picture of it. The
	// renderer finds whole pixels for any width by itself; the plain scene needs a whole multiple of the grid.
	const phone = width < 600;
	const engine = useSiegeEngine(true), page = usePhoneCamp(true);
	const room = Math.min(phone ? Math.floor(width * 0.97) - 24 : width - 48, 420);
	const sceneWidth = engine || (phone && page) ? room : Math.max(CAMP_GRID_W, Math.floor(room / CAMP_GRID_W) * CAMP_GRID_W);
	const sceneRows = phone ? CAMP_GRID_H + 6 : CAMP_GRID_H;

	React.useEffect(() => {
		if (!note) return;
		const gone = setTimeout(() => setNote(null), 4000);
		return () => clearTimeout(gone);
	}, [note]);

	// a camp drawn before its save is read would be a new campaign, written over the old one
	if (!camp || loading) return <View style={styles.wrapper} testID="camp-loading" />;

	// stone and iron are learned in the mines of the second and the fourth island
	const locked = (id: BuildingId) => {
		const need = techFor(camp.levels[id] + 1);
		return camp.levels[id] < CAMP_MAX_LEVEL && need > techOf(front, camp.levels) ? t(need === 2 ? "camp.need.iron" : "camp.need.stone") : null;
	};
	const build = async (id: BuildingId, shown = nextCost(camp, id) ?? undefined) => {
		const lock = locked(id);
		if (lock) {
			setNote(lock);
			void playSfx("invalidPlacement");
			return false;
		}
		const result = await upgrade(id, shown);
		if (result.ok) {
			setNote(null);
			void playSfx("buildDone");
			buzz("success");
			track("camp_upgrade", { building: id, level: result.camp.levels[id] });
			// the step a new player takes first: how many reach it is the number to watch
			if (BUILDING_IDS.reduce((sum, b) => sum + result.camp.levels[b], 0) === 1) track("camp_first_upgrade", { building: id });
		} else {
			// sold a moment ago, here or in the scene: the new level is already on the screen
			if (result.reason === "changed") return false;
			setNote(result.reason === "stones" ? t("camp.notEnough", { n: nextCost(camp, id) ?? 0 }) : null);
			void playSfx("invalidPlacement");
		}
		return result.ok;
	};
	const playSelection = () => {
		setNote(null);
		void playSfx("menuClick");
	};
	const bonuses = bonusStates(front, camp.levels, camp.districts?.mill ?? 0), memo = bonusSummary(bonuses, t);
	const activeBonus = bonuses.find(item => item.active > 0);
	const chooseLegend = (legend: LegendState) => {
		if (legend.id === worn) return;
		if (wear(legend.id)) {
			setNote(null);
			void playSfx("menuClick");
			track("camp_wear_legend", { legend: legend.id });
			return;
		}
		setNote(t(`ach.${legend.deed?.id}.unlock`));
		void playSfx("invalidPlacement");
	};
	/** Bare ground, the vows, and into the saddle. */
	const beginReign = async (vows: Vow[]) => {
		if (!endlessOpen(front)) return;
		const ground = await newReign(vows.includes("purse") ? PURSE_LESS : 0);
		setStay(null);
		setFront((now) => beginEndless(now, vows));
		setCamp((current) => (current ? { ...current, camp: ground } : current));
		void playSfx("achievement");
		track("siege_endless_begin", { vows: vows.length });
		setEndless(false);
		enter.current?.();
	};
	const shop = {
		defeatText: t("over.reason.crown"), retryText: t("over.playAgain"),
		defeat: async () => {
			// the treasury and the village go with the crown; the coins of the shop and everything bought are not the king's to lose
			const reset = await loseCamp();
			setCamp(current => current ? { ...current, camp: reset } : current);
		},
		hire,
		expedition: {
			pier: t("camp.toPier"), cave: t("camp.toHeart"),
			victory: camp.caveUntil ? t("camp.cleared") + " · " + t("camp.cave.buff", { date: new Date(camp.caveUntil).toLocaleDateString() }) : undefined,
			// the bomb of his own smith is all he needs: no shield of the Overmind waits for coins from elsewhere
			ready: !camp.caveUntil && caveOpen(camp) && !front.endless,
			finish: () => villageAction(),
			labels: { mount: t("camp.mountLocal"), withdraw: t("camp.collectTrade"), treasure: t("camp.chest"), crystal: t("camp.chest"), vault: t("camp.vault"), sage: t("camp.sage"), tower: t("camp.watch"), shrine: t("camp.shrine"), heart: t("camp.cave.strike"), purse: t("camp.chest"), stocks: t("camp.ship"), ship: t("camp.ship"), bell: t("camp.bell"), boat: t("camp.sail"), mine: t("camp.mine"), sail: t("camp.sail") },
		},
		stationLabels: {
			engine: t("camp.engine"), pikes: t("camp.pikes"), deposit: t("camp.deposit"), caravan: t("camp.caravan"),
			westShield: t("camp.shield"), eastShield: t("camp.shield"),
			westCoin: t("camp.armour"), eastCoin: t("camp.armour"),
			westFlag: t("camp.assault"), eastFlag: t("camp.assault"),
			forge: t("camp.forgeSword"), barrel: t("camp.barrel"), bomb: t("camp.bomb"),
		},
		recruitLabel: t("camp.hire.recruit"),
		coins: camp.stones,
		districts: camp.districts,
		cavern: caveOpen(camp) && !camp.caveUntil && !front.endless,
		sound: playSfx,
		pickup: () => {
			void collect();
			void playSfx("coinIn");
		},
		locked: Object.fromEntries((Object.keys(BOOTHS) as Booth[]).flatMap((stand) => { const why = locked(BOOTHS[stand].building); return why ? [[stand, why]] : []; })) as Partial<Record<Booth, string>>,
		price: (stand: Booth) => nextCost(camp, BOOTHS[stand].building),
		buy: (stand: Booth, shown?: number) => build(BOOTHS[stand].building, shown),
		grow: async (yard: District, shown: number) => {
			const ok = await villageAction(yard, shown).catch(() => false);
			void playSfx(ok ? "buildDone" : "invalidPlacement");
			return ok;
		},
		label: (stand: Booth) => {
			const id = BOOTHS[stand].building;
			const price = nextCost(camp, id);
			return price === null ? null : t("camp.lot", { name: t(`camp.building.${id}`), n: camp.levels[id] + 1 });
		},
	};

	const chooseLook = async (building: BuildingId, style: StyleId) => {
		if (style === camp.styles[building]) return;
		if (style === "classic" || camp.ownedStyles.includes(ownedKey(building, style))) {
			await wearLook(building, style);
			setNote(null);
			void playSfx("menuClick");
			return;
		}
		const result = await buyLook(building, style);
		if (result.ok) {
			setNote(null);
			void playSfx("achievement");
			buzz("success");
			track("camp_buy_look", { building, style });
		} else {
			setNote(result.reason === "stones" ? t("camp.notEnough", { n: styleCost(building, style) }) : null);
			void playSfx("invalidPlacement");
		}
	};

	// stones for coins (an account only: the coins and the daily limit are the server's)
	const stonesLeftToday = Math.max(0, meta.buyLimit - meta.boughtToday);
	const buyStone = async () => {
		const result = await buy(1);
		if (result.ok) {
			const latest = await loadShopState();
			await commitShopState({ ...latest, balance: result.coins }, []);
			setNote(null);
			void playSfx("achievement");
			buzz("success");
			track("camp_buy_stone", { price: meta.stonePrice, bought_today: result.view.meta.boughtToday });
		} else {
			setNote(result.reason === "daily_limit" ? t("camp.dayLimit") : result.reason === "not_enough_coins" ? t("camp.notEnoughCoins", { n: meta.stonePrice }) : result.reason === "offline" ? t("camp.tradeOffline") : null);
			void playSfx("invalidPlacement");
		}
	};

	// what went wrong is said over the page, wherever it is scrolled to, and goes away by itself
	return (
		<View style={styles.page}>
		<View style={styles.nav}>
			{([["camp", "fire", "camp.tab.camp"], ["hero", "shield", "camp.tab.hero"], ["chronicle", "card", "chronicle.title"], ["board", "crown", "camp.tab.board"]] as const).map(([key, icon, label]) => (
				<Pressable key={key} testID={`camp-tab-${key}`} accessibilityRole="tab" accessibilityState={{ selected: tab === key }}
					style={[styles.tab, tab === key && styles.selected]} onPress={() => { playSelection(); setTab(key); setGuide(false); setLooks(false); setEndless(false); }}>
					<UiIcon name={icon} dimmed={tab !== key} />
					<Text style={[styles.label, tab === key && styles.gold]}>{t(label)}</Text>
				</Pressable>
			))}
		</View>
		<ScrollView key={tab} style={styles.wrapper} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
			{tab === "camp" && <>
			<View style={[styles.scene, { maxHeight: Math.max(84, Math.min(232, height * (phone ? .27 : .22))) }]}>
				<CampScene levels={camp.levels} earned={camp.earned} styles={camp.styles} width={sceneWidth} rows={sceneRows} hero={hero} wide hub lively={expanded ? false : undefined} shop={shop} />
				<CampFullscreen opener={enter} shop={shop} onVisibility={setExpanded} levels={camp.levels} earned={camp.earned} styles={camp.styles} hero={hero} />
			</View>
			<View style={styles.ways}>
				<ShopButton big testID="camp-enter" tone="gold" text={t("camp.enter")} detail={t("camp.journey", { island: islandNumber(front.island), day: (front.days ?? 0) + 1 })} onPress={() => enter.current?.()} />
				{sortie}
			</View>
			<Pressable testID="fold-endless-head" accessibilityRole="button" accessibilityState={{ expanded: endless }} style={styles.line}
				onPress={() => { playSelection(); setEndless(!endless); }}>
				<UiIcon name={endlessOpen(front) ? "crown" : "lock"} />
				<Text style={styles.main}>{t("endless.title")}</Text>
				<Text testID="fold-endless-note" style={styles.label}>{endlessOpen(front) ? t("camp.enter") : t("camp.isleFive")} ›</Text>
			</Pressable>
			{endless && <View testID="fold-endless" style={styles.ways}>
				<Text style={styles.label}>{endlessNote(front, t)}</Text>
				<CampEndless front={front} best={reigned} begin={beginReign} />
			</View>}
			<Pressable testID="fold-memo-head" accessibilityRole="button" style={styles.line} onPress={() => { playSelection(); setGuide(true); setTab("chronicle"); }}>
				<UiIcon name="starGold" />
				<Text testID="fold-memo-note" style={[styles.main, { color: activeBonus ? "#FFE1A0" : memo.tone }]}>{activeBonus ? `${t(`camp.memo.${activeBonus.id}`)}: +${activeBonus.active}` : memo.text.split(" · ")[0]}</Text>
				<Text style={styles.gold}>›</Text>
			</Pressable>
			</>}
			{tab === "board" && board}
			{(tab === "hero" || tab === "chronicle") && <View style={styles.nav}>
				{(tab === "hero" ? ["hero", "looks"] : ["chronicle", "memo"]).map((id, i) => {
					const active = (tab === "hero" ? looks : guide) === !!i;
					return <Pressable key={id} testID={`fold-${id}-head`} accessibilityRole="tab" accessibilityState={{ selected: active }}
						style={[styles.tab, active && styles.selected]} onPress={() => { playSelection(); if (tab === "hero") setLooks(!!i); else setGuide(!!i); }}>
						<Text testID={`fold-${id}-note`} style={[styles.label, active && styles.gold]}>{id === "hero" ? t("camp.tab.hero") + "  " + legends.filter(it => it.open).length + "/" + legends.length
							: t(id === "looks" ? "camp.tab.looks" : id === "memo" ? "camp.memo.title" : "chronicle.title")}</Text>
					</Pressable>;
				})}
			</View>}
			{tab === "chronicle" && (guide ? <View style={styles.ways} testID="fold-memo">
				<CampBonuses states={bonuses} districts={camp.districts} doctrines={front.doctrines} />
			</View> : <View testID="fold-chronicle" style={styles.ways}><CampChronicle front={front} /></View>)}
			{tab === "hero" && !looks && <View testID="fold-hero" style={styles.ways}><CampLegends legends={legends} worn={worn} width={Math.min(width - 48, 420)} onChoose={chooseLegend} /></View>}
			{tab === "hero" && looks && <View testID="fold-looks" style={styles.ways}>
				<View testID="camp-looks" style={styles.looksGrid} onLayout={(event) => setGridWidth(Math.floor(event.nativeEvent.layout.width))}>
					<Text style={styles.label}>{t("camp.looksBonus", { n: camp.ownedStyles.length }).replace(/\([^()]*\)/g, part => part.replace(/ /g, "\u00A0"))}</Text>
					<View style={styles.levelRow}>
						<Text style={[styles.levelLabel, { color: currentTheme.textSecondary }]}>{t("camp.previewLevel")}</Text>
						{Array.from({ length: CAMP_MAX_LEVEL }, (_, i) => i + 1).map((lv) => (
							<Pressable key={lv} testID={`camp-preview-${lv}`} accessibilityRole="button" accessibilityState={{ selected: previewLevel === lv }} onPress={() => { setPreviewLevel(lv); void playSfx("menuClick"); }} hitSlop={6} style={[styles.levelChip, previewLevel === lv && styles.levelChipOn]}>
								<Text style={[styles.levelChipText, { color: previewLevel === lv ? "#0B0B14" : currentTheme.textPrimary }]}>{lv}</Text>
							</Pressable>
						))}
					</View>
					{BUILDING_IDS.map((id) => (
						<ShopPlate key={id} testID={`camp-looks-${id}`} style={[styles.card, styles.buildingLooks]}>
							<Text style={[styles.cardTitle, { color: BUILDING_COLORS[id] }]}>{t(`camp.building.${id}`)}</Text>
							<View style={styles.lookRow}>
								{STYLE_IDS.map((style) => {
									const owned = style === "classic" || camp.ownedStyles.includes(ownedKey(id, style));
									const worn = camp.styles[id] === style;
									const stateText = worn ? t("camp.worn") : owned ? t("camp.wear") : t("camp.lookPrice", { n: styleCost(id, style) });
									return (
										<Pressable
											key={style}
											testID={`camp-look-${id}-${style}`}
											accessibilityRole="button"
											accessibilityLabel={`${t(`camp.building.${id}`)}, ${t(`camp.style.${style}`)}, ${stateText}`}
											accessibilityState={{ selected: worn }}
											onPress={() => void chooseLook(id, style)}
											style={[styles.look, { borderColor: worn ? "#FFD469" : "#5A4636", width: lookWidth }]}
										>
											<View style={styles.lookPreview}>
												<BuildingThumb id={id} level={previewLevel} style={style} size={Math.max(48, lookWidth - 16)} />
											</View>
											<Text style={[styles.lookName, { color: currentTheme.textPrimary, fontSize: fitFontSize(t(`camp.style.${style}`), lookWidth - 12, 10) }]} numberOfLines={1}>{t(`camp.style.${style}`)}</Text>
											<View style={[styles.lookChip, { backgroundColor: worn ? "#FFD469" : owned ? "#3B3654" : "#8A5A20" }]}>
												<Text style={[styles.lookState, { color: worn ? "#0B0B14" : "#FFFFFF" }]} numberOfLines={1}>{stateText}</Text>
											</View>
										</Pressable>
									);
								})}
							</View>
						</ShopPlate>
					))}
					<CampFolkLooks earned={camp.earned} />
				</View>
			</View>}
			{tab === "camp" && <>
			{((caveOpen(camp) && !front.endless) || !!camp.caveUntil) && (
				<ShopPlate testID="camp-cave" tone={camp.caveUntil ? "gold" : "slate"} style={styles.card}>
					<Image testID="camp-cave-art" source={require("../assets/camp/cave-card.png")} style={{ width: 80, height: 66, opacity: camp.caveUntil ? 0.35 : 1 }} />
					<View style={{ flex: 1, gap: 6 }}>
						<Text style={[styles.cardTitle, { color: "#DC9BFF" }]}>{t("camp.cave.title")}</Text>
						<Text style={[styles.effect, { color: currentTheme.textPrimary }]}>
							{camp.caveUntil ? t("camp.cave.buff", { date: new Date(camp.caveUntil).toLocaleDateString() })
								: !front.detonated ? t("camp.cave.convoy") : t("camp.cave.ready")}
						</Text>
						{front.detonated && islandNumber(front.island) === ISLANDS.length && !front.hp.east && caveOpen(camp) && !camp.caveUntil && (
							<ShopButton testID="camp-cave-finish" tone="gold" text={t("camp.cave.strike")}
								onPress={async () => {
									const won = await villageAction().catch(() => false);
									if (won) void playSfx("menuClick");
								}} />
						)}
					</View>
				</ShopPlate>
			)}
			{meta.signedIn && (
				<ShopPlate testID="camp-buy-stone" style={styles.card}>
					<UiIcon name="coin" size={28} />
					<View style={styles.cardMain}>
						<Text style={[styles.cardTitle, { color: "#FACC15" }]}>{t("camp.buyStone")}</Text>
						<Text style={[styles.effect, { color: currentTheme.textSecondary }]}>{t("camp.buyStoneInfo", { price: meta.stonePrice, left: stonesLeftToday })}</Text>
					</View>
					<ShopButton text={t("camp.buyButton", { price: meta.stonePrice })} short={stonesLeftToday <= 0} onPress={() => void buyStone()} />
				</ShopPlate>
			)}
			</>}
		</ScrollView>
		{note && <View pointerEvents="none" style={styles.toast} testID="camp-note"><Text style={styles.note}>{note}</Text></View>}
		</View>
	);
}

const styles = StyleSheet.create({
	page: { width: "100%", flex: 1 },
	toast: { position: "absolute", left: 12, right: 12, bottom: 12, alignItems: "center", borderWidth: 2, borderColor: "#EF9079", backgroundColor: "#2A1420F2", paddingVertical: 9, paddingHorizontal: 12 },
	wrapper: { width: "100%", flexGrow: 1 },
	content: { alignItems: "center", paddingBottom: 6, paddingTop: 8, gap: 6 },
	ways: { width: "100%", gap: 8 },
	scene: { overflow: "hidden", justifyContent: "center" },
	nav: { width: "100%", flexDirection: "row", backgroundColor: "#1B2330" },
	tab: { flex: 1, gap: 4, alignItems: "center", justifyContent: "center", paddingVertical: 8, minHeight: 40, borderBottomWidth: 2, borderColor: "transparent" },
	selected: { backgroundColor: "#38302A", borderColor: "#FFBF56" },
	label: { color: "#C9CED8", fontSize: 12, fontWeight: "600", textAlign: "center" },
	gold: { color: "#FFD279", fontWeight: "bold" },
	main: { flex: 1, color: "#F5E6CA", fontSize: 14, fontWeight: "600" },
	line: { width: "100%", minHeight: 44, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10, backgroundColor: "#202836" },
	card: { flexDirection: "row", alignItems: "center", gap: 10 },
	cardMain: { flex: 1, gap: 3 },
	cardTitle: { fontFamily: "SilkscreenBold", fontSize: 14 },
	effect: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 15 },
	note: { fontFamily: "Silkscreen", fontSize: 11, textAlign: "center", color: "#FFB3A8" },
	looksGrid: { width: "100%", gap: 8 },
	lookRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
	buildingLooks: { flexDirection: "column", alignItems: "stretch", gap: 6 },
	levelRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
	levelLabel: { fontFamily: "Silkscreen", fontSize: 10, marginRight: 4 },
	levelChip: { width: 28, height: 28, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.12)" },
	levelChipOn: { backgroundColor: "#FFD469" },
	levelChipText: { fontFamily: "SilkscreenBold", fontSize: 12 },
	look: { borderWidth: 2, padding: 4, alignItems: "center", gap: 4, backgroundColor: "#14121F" },
	lookPreview: { overflow: "hidden", minHeight: 64, justifyContent: "center", alignItems: "center" },
	lookName: { textAlign: "center", fontFamily: "SilkscreenBold", fontSize: 10 },
	lookChip: { alignSelf: "stretch", alignItems: "center", paddingVertical: 5 },
	lookState: { fontFamily: "SilkscreenBold", fontSize: 10 },
});
