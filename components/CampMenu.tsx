import { frontAtom, ISLANDS, islandNumber, techFor, techOf } from "@/constants/CampFront";
import { useAtomValue, useSetAtom } from "jotai";
import React, { useState, useRef } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import StylizedButton from "./StylizedButton";
import CampScene, { BuildingThumb } from "./CampScene";
import { STANDS, type Stand } from "@/constants/CampWorld";
import CampFullscreen from "./CampFullscreen";
import CampHeroShop from "./CampHeroShop";
import CampFolkLooks from "./CampFolkLooks";
import { fitFontSize } from "@/constants/FitName";
import { type HeroSlot, heroCost, heroKey } from "@/constants/CampHero";
import { useTheme } from "@/constants/Theme";
import { useLanguage } from "@/constants/Localization";
import { useSoundSettings } from "@/constants/Sound";
import { buzz } from "@/constants/Haptic";
import { track } from "@/constants/Analytics";
import { DISTRICT_ART } from "@/constants/DistrictArt";
import { DISTRICTS, DISTRICT_COST, villagePower, CAVE_HP, caveOpen, BUILDING_IDS, CAMP_MAX_LEVEL, bonusAtLevel, canUpgrade, coinBonusAtLevel, firstGameCoinsAtLevel, medalBonusAtLevel, nextCost, stonePriceAtLevel, dailyBonusAtLevel, STYLE_IDS, ownedKey, styleCost, type BuildingId, type StyleId } from "@/constants/Camp";
import { loseCamp, viewAtom, useCamp } from "@/constants/CampStore";
import { forfeitShopCoins, shopStateAtom, loadShopState, useShopState } from "@/constants/Shop";
import UiIcon from "./UiIcon";
import { CAMP_GRID_H, CAMP_GRID_W } from "@/constants/CampArt";
import { usePhoneCamp } from "@/siege-engine/phone/PhoneCamp";
import { useSiegeEngine } from "@/siege-engine/SiegeStage";
import SegmentedControl from "./SegmentedControl";

const COLORS: Record<BuildingId, string> = { wall: "#B8793B", tower: "#7C8CF8", fire: "#FF8A3D", flag: "#4ADE80" };

/** The camp: what the nights of Siege have built, and what the stones can still build. */
export default function CampMenu({ onPlaySiege, footer }: { onPlaySiege?: () => void; footer?: React.ReactNode } = {}) {
	const { t } = useLanguage();
	const { currentTheme } = useTheme();
	const { playSfx } = useSoundSettings();
	const front = useAtomValue(frontAtom);
	const { pot, hire, villageAction, camp, meta, collect, upgrade, buy, buyLook, wearLook, buyHeroItem, wearHeroItem } = useCamp();
	const setShop = useSetAtom(shopStateAtom);
	const setCamp = useSetAtom(viewAtom);
	const { commit: commitShopState } = useShopState();
	const { width } = useWindowDimensions();
	const [note, setNote] = useState<string | null>(null);
	const soldAt = useRef<{ id?: BuildingId; time: number }>({ time: 0 });
	const [tab, setTab] = useState<"build" | "looks" | "hero">("build");
	// the building whose details (what the next level gives) are open
	const [expanded, setExpanded] = useState(false);
	const [open, setOpen] = useState<BuildingId | null>(null);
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
	const sceneWidth = phone && (engine || page) ? room : Math.max(CAMP_GRID_W, Math.floor(room / CAMP_GRID_W) * CAMP_GRID_W);
	const sceneRows = phone ? CAMP_GRID_H + 6 : CAMP_GRID_H;

	React.useEffect(() => {
		if (!note) return;
		const gone = setTimeout(() => setNote(null), 4000);
		return () => clearTimeout(gone);
	}, [note]);

	if (!camp) return <View style={styles.wrapper} testID="camp-loading" />;

	// what a building does for the whole game (economy only), at a level
	const globalEffect = (id: BuildingId, level: number) =>
		id === "wall"
			? t("camp.global.wall", { n: firstGameCoinsAtLevel(level) })
			: id === "tower"
				? t("camp.global.tower", { p: medalBonusAtLevel(level) })
				: id === "fire"
					? t("camp.global.fire", { p: coinBonusAtLevel(level) })
					: t("camp.global.flag", { n: stonePriceAtLevel(level), d: dailyBonusAtLevel(level) });

	const effect = (id: BuildingId, level: number) => (id === "flag" ? t("camp.effect.flag") : level <= 0 ? t("camp.effect.none") : t(`camp.effect.${id}`, { n: bonusAtLevel(id, level) }));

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
			soldAt.current = { id, time: Date.now() };
			setNote(null);
			void playSfx("buildDone");
			buzz("success");
			track("camp_upgrade", { building: id, level: result.camp.levels[id] });
			// the step a new player takes first: how many reach it is the number to watch
			if (BUILDING_IDS.reduce((sum, b) => sum + result.camp.levels[b], 0) === 1) track("camp_first_upgrade", { building: id });
		} else {
			// sold a moment ago, here or in the scene: the new level is already on the screen
			if (result.reason === "changed") return false;
			setNote(result.reason === "stones" ? t("camp.notEnough", { n: nextCost(camp, id) ?? 0 }) : result.reason === "offline" ? t("camp.offline") : null);
			void playSfx("invalidPlacement");
		}
		return result.ok;
	};
	// the second click of a double click would find the next level on the same button and buy that too
	const press = (id: BuildingId) => {
		if (soldAt.current.id !== id || Date.now() - soldAt.current.time > 700) void build(id);
	};
	const shop = {
  owned:camp.ownedHero,
		defeatText: t("over.reason.crown"), retryText: t("over.playAgain"),
		defeat: async () => {
			const [reset, cleared] = await Promise.all([loseCamp(), forfeitShopCoins()]);
			setShop(cleared);
			setCamp(current => current ? { ...current, camp: reset } : current);
		},
		hire,
		expedition: {
			pier: t("camp.toPier"), cave: t("camp.toHeart"),
			victory: camp.caveUntil ? t("camp.cleared") + " · " + t("camp.cave.buff", { date: new Date(camp.caveUntil).toLocaleDateString() }) : undefined,
			ready: !camp.caveUntil && camp.caveHits === CAVE_HP && caveOpen(camp),
			finish: () => villageAction(),
			labels: { withdraw: t("camp.collectTrade"), treasure: t("camp.chest"), crystal: t("camp.chest"), vault: t("camp.vault"), sage: t("camp.sage"), tower: t("camp.watch"), shrine: t("camp.shrine"), heart: t("camp.cave.strike"), purse: t("camp.chest"), stocks: t("camp.ship"), ship: t("camp.ship"), bell: t("camp.bell"), boat: t("camp.sail"), mine: t("camp.mine"), sail: t("camp.sail") },
		},
		stationLabels: {
			engine: t("camp.engine"), pikes: t("camp.pikes"), mounted: t("camp.mountLocal"), deposit: t("camp.deposit"), caravan: t("camp.caravan"),
			westShield: t("camp.shield"), eastShield: t("camp.shield"),
			westCoin: t("camp.armour"), eastCoin: t("camp.armour"),
			westFlag: t("camp.assault"), eastFlag: t("camp.assault"),
			forge: t("camp.forgeSword"), barrel: t("camp.barrel"), bomb: t("camp.bomb"),
		},
		recruitLabel: t("camp.hire.recruit"),
		coins: camp.stones,
		pot: pot ?? undefined,
		districts: camp.districts,
		cavern: caveOpen(camp) && !camp.caveUntil,
		sound: playSfx,
		pickup: (own?: boolean) => {
			void collect(!!own);
			void playSfx("coinIn");
		},
		locked: Object.fromEntries((Object.keys(STANDS) as Stand[]).flatMap((stand) => { const why = locked(STANDS[stand].building); return why ? [[stand, why]] : []; })) as Partial<Record<Stand, string>>,
		price: (stand: Stand) => nextCost(camp, STANDS[stand].building),
		buy: (stand: Stand, shown?: number) => build(STANDS[stand].building, shown),
		label: (stand: Stand) => {
			const id = STANDS[stand].building;
			const price = nextCost(camp, id);
			return price === null ? null : `${t(`camp.hire.${stand}`)} · ${t(`camp.building.${id}`)}`;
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
			setNote(result.reason === "stones" ? t("camp.notEnough", { n: styleCost(building, style) }) : result.reason === "offline" ? t("camp.offline") : null);
			void playSfx("invalidPlacement");
		}
	};

	const chooseHero = async (slot: HeroSlot, item: string) => {
		// A part can already match the saved outfit while a legend hides it.
  const custom = slot !== "legend" && camp.hero.legend !== "none";
  if (custom) await wearHeroItem("legend", "none");
  if (item === camp.hero[slot]) return;
  if (heroCost(slot, item) === 0 || camp.ownedHero.includes(heroKey(slot, item))) {
			await wearHeroItem(slot, item);
			setNote(null);
			void playSfx("menuClick");
			return;
		}
		const result = await buyHeroItem(slot, item);
		if (result.ok) {
			setNote(null);
			void playSfx("achievement");
			buzz("success");
			track("camp_buy_hero", { slot, item });
		} else {
			setNote(result.reason === "stones" ? t("camp.notEnough", { n: heroCost(slot, item) }) : result.reason === "offline" ? t("camp.offline") : null);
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
			setNote(result.reason === "daily_limit" ? t("camp.dayLimit") : result.reason === "not_enough_coins" ? t("camp.notEnoughCoins", { n: meta.stonePrice }) : result.reason === "offline" ? t("camp.offline") : null);
			void playSfx("invalidPlacement");
		}
	};

	// what went wrong is said over the page, wherever it is scrolled to, and goes away by itself
	return (
		<View style={styles.page}>
		<ScrollView style={styles.wrapper} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
			<View style={styles.scene}>
				<CampScene levels={camp.levels} earned={camp.earned} styles={camp.styles} width={sceneWidth} rows={sceneRows} hero={camp.hero} wide lively={expanded ? false : undefined} shop={shop} />
				<CampFullscreen shop={shop} onVisibility={setExpanded} levels={camp.levels} earned={camp.earned} styles={camp.styles} hero={camp.hero} />
			</View>
			<View style={{ width: "100%" }}>
				<SegmentedControl
					items={[{ key: "build", label: t("camp.tab.build"), color: "#B8793B" }, { key: "looks", label: t("camp.tab.looks"), color: "#B57CFF" }, { key: "hero", label: t("camp.tab.hero"), color: "#E3B341" }]}
					value={tab}
					onChange={(key) => {
						setTab(key);
						setNote(null);
						void playSfx("menuClick");
					}}
				/>
			</View>
			{tab === "build" && (
				<View testID="camp-cave" style={[styles.card, { borderColor: camp.caveUntil ? "#E3B341" : "#AD67D6" }]}>
					<Image testID="camp-cave-art" source={require("../assets/camp/cave-card.png")} style={{ width: 80, height: 66, borderRadius: 6, opacity: camp.caveUntil ? 0.35 : 1 }} />
					<View style={{ flex: 1, gap: 6 }}>
						<Text style={[styles.cardTitle, { color: "#DC9BFF" }]}>{t("camp.cave.title")}</Text>
						{caveOpen(camp) && !camp.caveUntil && (
							<View style={{ height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: "#372338" }}>
								<View style={{ height: 6, backgroundColor: "#EB52C4", width: `${100 * (1 - (camp.caveHits ?? 0) / CAVE_HP)}%` }} />
							</View>
						)}
						<Text style={[styles.effect, { color: currentTheme.textPrimary }]}>
							{camp.caveUntil ? t("camp.cave.buff", { date: new Date(camp.caveUntil).toLocaleDateString() })
								: !caveOpen(camp) ? t("camp.cave.locked", { n: villagePower(camp) })
								: camp.caveHits !== CAVE_HP ? t("camp.cave.fight", { n: CAVE_HP - (camp.caveHits ?? 0) }) : !front.detonated ? t("camp.cave.convoy") : t("camp.cave.ready")}
						</Text>
						{front.detonated && islandNumber(front.island) === ISLANDS.length && !front.hp.east && camp.caveHits === CAVE_HP && !camp.caveUntil && (
							<Pressable accessibilityRole="button" testID="camp-cave-finish" style={{ padding: 10, borderRadius: 7, backgroundColor: "#F4BA57" }}
								onPress={async () => {
									const won = await villageAction().catch(() => false);
									setNote(won ? null : t("camp.offline"));
									if (won) void playSfx("menuClick");
								}}>
								<Text style={[styles.effect, { color: "#211329", textAlign: "center" }]}>{t("camp.cave.strike")}</Text>
							</Pressable>
						)}
					</View>
				</View>
			)}
			{tab === "build" && BUILDING_IDS.map((id) => {
				const level = camp.levels[id];
				const cost = nextCost(camp, id);
				const lock = locked(id);
				const affordable = !lock && canUpgrade(camp, id);
				const expanded = open === id;
				return (
					<View key={id} testID={`camp-building-${id}`} style={[styles.card, styles.buildingCard, { borderColor: COLORS[id] }]}>
						<View style={styles.cardRow}>
							<BuildingThumb id={id} level={Math.max(1, level)} size={56} />
							<View style={styles.cardMain}>
								<Text style={[styles.cardTitle, { color: COLORS[id] }]}>{t(`camp.building.${id}`)}</Text>
								<View style={styles.pips}>
									{Array.from({ length: CAMP_MAX_LEVEL }, (_, i) => (
										<View key={i} style={[styles.pip, { backgroundColor: i < level ? COLORS[id] : "rgba(255,255,255,0.14)" }]} />
									))}
								</View>
								<Text style={[styles.effect, { color: currentTheme.textPrimary }]} numberOfLines={3}>{effect(id, level)}</Text>
								<Text testID={`camp-global-${id}`} style={[styles.effect, { color: "#FACC15" }]} numberOfLines={3}>{globalEffect(id, level)}</Text>
							</View>
							<View style={styles.cardSide}>
								{cost !== null ? (
									<StylizedButton
										text={t("camp.build", { n: cost })}
										onClick={() => press(id)}
										backgroundColor={affordable ? COLORS[id] : "#3A3F4C"}
										style={styles.buy}
										textStyle={styles.buyText}
									/>
								) : (
									<Text style={[styles.max, { color: COLORS[id] }]}>{t("camp.max")}</Text>
								)}
								{cost !== null && (
									<Pressable accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={t("camp.nextLevel")} onPress={() => setOpen(expanded ? null : id)} hitSlop={8}>
										<Text style={[styles.more, { color: currentTheme.textSecondary }]}>{(expanded ? "▴ " : "▾ ") + t("camp.nextLevel")}</Text>
									</Pressable>
								)}
							</View>
						</View>
						{!!lock && <Text testID={`camp-lock-${id}`} style={[styles.effect, { color: "#9FC3E8" }]}>{lock}</Text>}
						{expanded && cost !== null && (
							<View style={styles.details} testID={`camp-next-${id}`}>
								{id !== "flag" && <Text style={[styles.next, { color: currentTheme.textSecondary }]}>{"→ " + effect(id, level + 1)}</Text>}
								<Text style={[styles.next, { color: currentTheme.textSecondary }]}>{"→ " + globalEffect(id, level + 1)}</Text>
							</View>
						)}
					</View>
				);
			})}
			{tab === "build" && DISTRICTS.map(id => {
				const level = camp.districts?.[id] ?? 0;
				const price = DISTRICT_COST[level];
				return (
					<View key={id} testID={`camp-district-${id}`} style={[styles.card, { borderColor: "#65C9AC" }]}>
						<Image source={DISTRICT_ART[id][Math.max(0, level - 1)]} resizeMode="contain" style={{ width: 56, height: 60 }} />
						<View style={{ flex: 1, gap: 4 }}>
							<Text style={[styles.cardTitle, { color: "#79E6C6" }]}>{t(`camp.district.${id}`)} {level}/3</Text>
							<Text style={[styles.effect, { color: currentTheme.textPrimary }]}>{t(`camp.district.${id}.effect`, { n: level || 1 })}</Text>
						</View>
						{price && <Pressable testID={`camp-expand-${id}`} accessibilityRole="button" disabled={camp.stones < price}
							style={{ padding: 10, borderRadius: 8, backgroundColor: "#65C9AC", opacity: camp.stones < price ? 0.45 : 1 }}
							onPress={async () => {
								const ok = await villageAction(id, price).catch(() => false);
								setNote(ok ? null : t("camp.offline"));
								if (ok) void playSfx("buildDone");
							}}>
							<Text style={styles.effect}>{t("camp.lookPrice", { n: price })}</Text>
						</Pressable>}
					</View>
				);
			})}
			{tab === "build" && meta.signedIn && (
				<View testID="camp-buy-stone" style={[styles.card, { borderColor: "#FACC15" }]}>
					<UiIcon name="coin" size={28} />
					<View style={styles.cardMain}>
						<Text style={[styles.cardTitle, { color: "#FACC15" }]}>{t("camp.buyStone")}</Text>
						<Text style={[styles.effect, { color: currentTheme.textSecondary }]}>{t("camp.buyStoneInfo", { price: meta.stonePrice, left: stonesLeftToday })}</Text>
					</View>
					<StylizedButton
						text={t("camp.buyButton", { price: meta.stonePrice })}
						onClick={() => void buyStone()}
						backgroundColor={stonesLeftToday > 0 ? "#B8860B" : "#3A3F4C"}
						style={styles.buy}
						textStyle={styles.buyText}
					/>
				</View>
			)}
			{tab === "looks" && (
				<View testID="camp-looks" style={styles.looksGrid} onLayout={(event) => setGridWidth(Math.floor(event.nativeEvent.layout.width))}>
					<Text style={[styles.looksBonus, { color: currentTheme.textSecondary }]}>{t("camp.looksBonus", { n: camp.ownedStyles.length })}</Text>
					<View style={styles.levelRow}>
						<Text style={[styles.levelLabel, { color: currentTheme.textSecondary }]}>{t("camp.previewLevel")}</Text>
						{Array.from({ length: CAMP_MAX_LEVEL }, (_, i) => i + 1).map((lv) => (
							<Pressable key={lv} testID={`camp-preview-${lv}`} accessibilityRole="button" accessibilityState={{ selected: previewLevel === lv }} onPress={() => setPreviewLevel(lv)} hitSlop={6} style={[styles.levelChip, previewLevel === lv && styles.levelChipOn]}>
								<Text style={[styles.levelChipText, { color: previewLevel === lv ? "#0B0B14" : currentTheme.textPrimary }]}>{lv}</Text>
							</Pressable>
						))}
					</View>
					{BUILDING_IDS.map((id) => (
						<View key={id} testID={`camp-looks-${id}`} style={[styles.card, styles.buildingLooks, { borderColor: COLORS[id] }]}>
							<Text style={[styles.cardTitle, { color: COLORS[id] }]}>{t(`camp.building.${id}`)}</Text>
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
											style={[styles.look, { borderColor: worn ? COLORS[id] : "rgba(255,255,255,0.18)", width: lookWidth }]}
										>
											<View style={styles.lookPreview}>
												<BuildingThumb id={id} level={previewLevel} style={style} size={Math.max(48, lookWidth - 16)} />
											</View>
											<Text style={[styles.lookName, { color: currentTheme.textPrimary, fontSize: fitFontSize(t(`camp.style.${style}`), lookWidth - 12, 10) }]} numberOfLines={1}>{t(`camp.style.${style}`)}</Text>
											<View style={[styles.lookChip, { backgroundColor: worn ? COLORS[id] : owned ? "rgba(255,255,255,0.12)" : "#B8860B" }]}>
												<Text style={[styles.lookState, { color: worn ? "#0B0B14" : "#FFFFFF" }]} numberOfLines={1}>{stateText}</Text>
											</View>
										</Pressable>
									);
								})}
							</View>
						</View>
					))}
					<CampFolkLooks earned={camp.earned} />
				</View>
			)}
			{tab === "hero" && <CampHeroShop camp={camp} width={Math.min(width - 48, 420)} onChoose={(slot, item) => void chooseHero(slot, item)} />}
			{footer}
			{onPlaySiege && <StylizedButton text={t("camp.play")} onClick={onPlaySiege} backgroundColor="#7C8CF8" style={styles.play} textStyle={styles.buyText} />}
		</ScrollView>
		{note && <View pointerEvents="none" style={styles.toast} testID="camp-note"><Text style={styles.note}>{note}</Text></View>}
		</View>
	);
}

const styles = StyleSheet.create({
	page: { width: "100%", flex: 1 },
	toast: { position: "absolute", left: 12, right: 12, bottom: 12, alignItems: "center", borderRadius: 10, borderWidth: 1, borderColor: "#FF8A8A", backgroundColor: "#2A1420F2", paddingVertical: 9, paddingHorizontal: 12 },
	wrapper: { width: "100%", flexGrow: 1 },
	content: { alignItems: "center", paddingBottom: 24, gap: 10 },
	hint: { fontFamily: "Silkscreen", fontSize: 10, textAlign: "center", paddingHorizontal: 12 },
	scene: { borderRadius: 10, overflow: "hidden", borderWidth: 2, borderColor: "rgba(255,255,255,0.18)" },
	card: { width: "100%", flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 2, borderRadius: 12, padding: 8, backgroundColor: "rgba(0,0,0,0.26)" },
	buildingCard: { flexDirection: "column", alignItems: "stretch", gap: 6 },
	cardRow: { flexDirection: "row", alignItems: "center", gap: 10 },
	cardSide: { alignItems: "center", gap: 6 },
	more: { fontFamily: "Silkscreen", fontSize: 9 },
	details: { gap: 3, paddingTop: 6, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.12)" },
	cardMain: { flex: 1, gap: 3 },
	cardTitle: { fontFamily: "SilkscreenBold", fontSize: 14 },
	pips: { flexDirection: "row", gap: 4 },
	pip: { width: 10, height: 6, borderRadius: 2 },
	effect: { fontFamily: "Silkscreen", fontSize: 10 },
	next: { fontFamily: "Silkscreen", fontSize: 9 },
	max: { fontFamily: "SilkscreenBold", fontSize: 12, width: 78, textAlign: "center" },
	buy: { width: 86, minWidth: 86, height: 40, minHeight: 40, margin: 0, paddingHorizontal: 4 },
	buyText: { fontSize: 11 },
	note: { fontFamily: "Silkscreen", fontSize: 11, textAlign: "center", color: "#FFB3A8" },
	looksGrid: { width: "100%", gap: 8 },
	looksBonus: { fontFamily: "Silkscreen", fontSize: 10, textAlign: "center" },
	lookRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
	buildingLooks: { flexDirection: "column", alignItems: "stretch", gap: 6 },
	levelRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
	levelLabel: { fontFamily: "Silkscreen", fontSize: 10, marginRight: 4 },
	levelChip: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.12)" },
	levelChipOn: { backgroundColor: "#B57CFF" },
	levelChipText: { fontFamily: "SilkscreenBold", fontSize: 12 },
	look: { borderWidth: 2, borderRadius: 10, padding: 4, alignItems: "center", gap: 4, backgroundColor: "rgba(0,0,0,0.26)" },
	lookPreview: { borderRadius: 6, overflow: "hidden", minHeight: 64, justifyContent: "center", alignItems: "center" },
	lookName: { textAlign: "center", fontFamily: "SilkscreenBold", fontSize: 10 },
	lookChip: { alignSelf: "stretch", alignItems: "center", borderRadius: 8, paddingVertical: 5 },
	lookState: { fontFamily: "SilkscreenBold", fontSize: 10 },
	play: { width: 220, height: 44, minHeight: 44, marginTop: 6 },
});
