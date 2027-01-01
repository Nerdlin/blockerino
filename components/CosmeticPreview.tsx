import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { ShopItem } from "@/constants/Shop";
import {
	BACKGAMMON_SKINS,
	CARD_SKINS,
	CHECKERS_SKINS,
	CHESS_BOARD_COLORS,
	CHESS_PIECE_COLORS,
	isPixelPieceSet,
	MAHJONG_THEMES,
	pixelTile,
	SEA_SKINS,
	SUDOKU_THEMES,
} from "./moregames/cosmetics";
import { pieceColors } from "@/constants/Piece";
import SkinnedBlock from "./SkinnedBlock";
import ShipArt from "./ShipArt";
import { CardBack, CardFace } from "./moregames/CardArt";
import { SkinPreviewFx } from "./SkinFx";
import PixelChessPiece from "./moregames/chess/PixelChessPiece";
import { FlatPoint, PixelPoint } from "./moregames/backgammon/PixelPoint";

// Little scenes that show a shop item the way it looks in its own game: the board and pieces for chess, a radar
// grid for Sea Battle, a card back and face, a sudoku board and a mahjong table. `large` is the version shown in
// the preview window before buying, the small one sits on the shop cards.

function keyOf(item: ShopItem): string {
	return item.id.slice(item.category.length + 1);
}

function pick<T extends Record<string, unknown>>(table: T, key: string): T[keyof T] {
	return (Object.prototype.hasOwnProperty.call(table, key) ? table[key] : Object.values(table)[0]) as T[keyof T];
}

/** animate: a block skin plays its animations (in the large preview; cards and roulette tiles stay still). */
export default function CosmeticPreview({ item, large = false, animate = large }: { item: ShopItem; large?: boolean; animate?: boolean }) {
	const u = large ? 1.8 : 1;
	switch (item.category) {
		case "chess_piece":
			return <ChessPiecePreview item={item} u={u} />;
		case "chess_board":
			return <ChessBoardPreview item={item} u={u} />;
		case "sea_skin":
			return <SeaPreview item={item} u={u} />;
		case "card_skin":
			return <CardPreview item={item} u={u} />;
		case "sudoku_theme":
			return <SudokuPreview item={item} u={u} />;
		case "mahjong_theme":
			return <MahjongPreview item={item} u={u} />;
		case "checkers_skin":
			return <CheckersPreview item={item} u={u} />;
		case "backgammon_skin":
			return <BackgammonPreview item={item} u={u} />;
		default:
			return <BlockerinoPreview item={item} u={u} large={large} animate={animate} />;
	}
}

function Frame({ u, children, bg, height = 46 }: { u: number; children: React.ReactNode; bg?: string; height?: number }) {
	return (
		<View style={[styles.frame, { height: height * u, borderRadius: 6 * Math.min(u, 1.4) }, bg ? { backgroundColor: bg } : null]}>
			{children}
		</View>
	);
}

function ChessBoardPreview({ item, u }: { item: ShopItem; u: number }) {
	const colors = pick(CHESS_BOARD_COLORS, keyOf(item));
	const cell = 11 * u;
	return (
		<Frame u={u}>
			<View style={styles.boardBorder}>
				{[0, 1, 2].map((row) => (
					<View key={row} style={{ flexDirection: "row" }}>
						{[0, 1, 2, 3, 4].map((col) => (
							<View key={col} style={[{ width: cell, height: cell, backgroundColor: (row + col) % 2 === 0 ? colors.light : colors.dark }, "pixel" in colors && pixelTile((row + col) % 2 === 0 ? colors.light : colors.dark, cell)]} />
						))}
					</View>
				))}
			</View>
		</Frame>
	);
}

function ChessPiecePreview({ item, u }: { item: ShopItem; u: number }) {
	const colors = pick(CHESS_PIECE_COLORS, keyOf(item));
	const board = CHESS_BOARD_COLORS.slate;
	const cell = 30 * u;
	const glyph = { fontSize: 24 * u, fontWeight: colors.heavy ? ("900" as const) : ("400" as const) };
	const key = keyOf(item);
	const pixel = key in CHESS_PIECE_COLORS && isPixelPieceSet(key as keyof typeof CHESS_PIECE_COLORS);
	return (
		<Frame u={u}>
			<View style={{ flexDirection: "row" }}>
				<View style={[styles.cellCenter, { width: cell, height: cell, backgroundColor: board.light }]}>
					{pixel ? <PixelChessPiece type="n" side="b" fill={colors.black} size={cell * 0.86} /> : <Text style={[glyph, { color: colors.black, textShadowColor: "rgba(0,0,0,0.35)", textShadowRadius: 1 }]}>{"♞"}</Text>}
				</View>
				<View style={[styles.cellCenter, { width: cell, height: cell, backgroundColor: board.dark }]}>
					{pixel ? <PixelChessPiece type="n" side="w" fill={colors.white} size={cell * 0.86} /> : <Text style={[glyph, { color: colors.white, textShadowColor: "rgba(0,0,0,0.6)", textShadowRadius: 1 }]}>{"♞"}</Text>}
				</View>
			</View>
		</Frame>
	);
}

function CheckersPreview({ item, u }: { item: ShopItem; u: number }) {
	const skin = pick(CHECKERS_SKINS, keyOf(item));
	const cell = 13 * u;
	const piece = (white: boolean) => {
		const colors = white ? skin.white : skin.black;
		return (
			<View style={{ width: cell * 0.8, height: cell * 0.8, borderRadius: cell, backgroundColor: colors.fill, borderWidth: Math.max(1, u * 1.5), borderColor: colors.rim }} />
		);
	};
	return (
		<Frame u={u}>
			<View style={styles.boardBorder}>
				{[0, 1, 2].map((row) => (
					<View key={row} style={{ flexDirection: "row" }}>
						{[0, 1, 2, 3, 4, 5].map((col) => {
							const dark = (row + col) % 2 === 1;
							return (
								<View key={col} style={[styles.cellCenter, { width: cell, height: cell, backgroundColor: dark ? skin.dark : skin.light }, skin.pixel && pixelTile(dark ? skin.dark : skin.light, cell)]}>
									{dark && row !== 1 ? piece(row === 2) : null}
								</View>
							);
						})}
					</View>
				))}
			</View>
		</Frame>
	);
}

function BackgammonPreview({ item, u }: { item: ShopItem; u: number }) {
	const skin = pick(BACKGAMMON_SKINS, keyOf(item));
	const pw = 11 * u;
	const ph = 17 * u;
	const d = pw * 0.8;
	const checker = (white: boolean, key: number) => {
		const colors = white ? skin.white : skin.black;
		return <View key={key} style={{ width: d, height: d, borderRadius: d, backgroundColor: colors.fill, borderWidth: Math.max(1, u * 1.2), borderColor: colors.rim }} />;
	};
	return (
		<Frame u={u}>
			<View style={{ borderWidth: Math.max(2, u * 1.5), borderColor: skin.frame, backgroundColor: skin.field }}>
				{[true, false].map((top) => (
					<View key={String(top)} style={{ flexDirection: "row", marginTop: top ? 0 : u * 2 }}>
						{[0, 1, 2, 3, 4, 5].map((col) => (
							<View key={col} style={{ width: pw, height: ph, alignItems: "center", justifyContent: top ? "flex-start" : "flex-end" }}>
								<View style={{ position: "absolute", top: 0 }}>
									{skin.pixel
										? <PixelPoint width={pw} height={ph} color={(col + (top ? 0 : 1)) % 2 === 0 ? skin.pointA : skin.pointB} down={top} steps={7} />
										: <FlatPoint width={pw} height={ph} color={(col + (top ? 0 : 1)) % 2 === 0 ? skin.pointA : skin.pointB} down={top} />}
								</View>
								{col === 0 ? checker(top, 0) : col === 5 ? <>{checker(!top, 1)}{checker(!top, 2)}</> : null}
							</View>
						))}
					</View>
				))}
			</View>
		</Frame>
	);
}

function SeaPreview({ item, u }: { item: ShopItem; u: number }) {
	const sea = pick(SEA_SKINS, keyOf(item));
	const cell = 9 * u;
	// 2 = hit, 3 = miss
	const layout = [
		[0, 0, 0, 0, 0, 3],
		[0, 0, 0, 0, 0, 0],
		[3, 0, 2, 0, 0, 0],
		[0, 0, 2, 0, 0, 0],
	];
	const ships = [{ length: 3, x: 1, y: 0, vertical: false }, { length: 2, x: 4, y: 2, vertical: true }];
	return (
		<Frame u={u}>
			<View style={{ borderWidth: 2, borderColor: sea.gridBorder, backgroundColor: sea.gridBg }}>
				{layout.map((row, r) => (
					<View key={r} style={{ flexDirection: "row" }}>
						{row.map((value, c) => (
							<View
								key={c}
								style={{
									width: cell,
									height: cell,
									backgroundColor: value === 2 ? "#EF4444" : value === 3 ? sea.miss : sea.water,
									borderWidth: StyleSheet.hairlineWidth,
									borderColor: sea.cellBorder ?? "rgba(255,255,255,0.08)",
								}}
							/>
						))}
					</View>
				))}
				{ships.map((ship) => (
					<View key={`${ship.x},${ship.y}`} style={{ position: "absolute", left: ship.x * cell, top: ship.y * cell, width: (ship.vertical ? 1 : ship.length) * cell, height: (ship.vertical ? ship.length : 1) * cell }}>
						<ShipArt length={ship.length} orientation={ship.vertical ? "v" : "h"} />
					</View>
				))}
			</View>
		</Frame>
	);
}

function CardPreview({ item, u }: { item: ShopItem; u: number }) {
	const key = keyOf(item);
	const skin = key in CARD_SKINS ? (key as keyof typeof CARD_SKINS) : "classic";
	const w = 42 * u;
	const h = 59 * u;
	return (
		<Frame u={u} height={67}>
			<View style={{ flexDirection: "row", gap: 8 * u }}>
				<CardBack skin={skin} width={w} height={h} />
				<CardFace rank="A" suit="H" skin={skin} width={w} height={h} />
			</View>
		</Frame>
	);
}

function SudokuPreview({ item, u }: { item: ShopItem; u: number }) {
	const theme = pick(SUDOKU_THEMES, keyOf(item));
	const cell = 12 * u;
	const digits = [5, 0, 3, 0, 7, 0, 1, 0, 8];
	const light = !theme.surface ? false : true;
	return (
		<Frame u={u} bg={theme.surface?.bg ?? "rgba(255,255,255,0.04)"}>
			<View style={{ borderWidth: 2, borderColor: theme.boardBorder, backgroundColor: theme.boardBg }}>
				{[0, 1, 2].map((r) => (
					<View key={r} style={{ flexDirection: "row" }}>
						{[0, 1, 2].map((c) => {
							const index = r * 3 + c;
							const selected = index === 4;
							return (
								<View
									key={c}
									style={[
										styles.cellCenter,
										{
											width: cell,
											height: cell,
											backgroundColor: selected ? theme.selected : theme.cellBg,
											borderWidth: StyleSheet.hairlineWidth * 2,
											borderColor: theme.cellBorder,
										},
									]}
								>
									{digits[index] > 0 && (
										<Text style={{ fontSize: 8 * u, fontFamily: "SilkscreenBold", color: ("given" in theme && theme.given) || (light ? "#5B2E14" : "#E2E8F0") }}>
											{digits[index]}
										</Text>
									)}
								</View>
							);
						})}
					</View>
				))}
			</View>
		</Frame>
	);
}

function MahjongPreview({ item, u }: { item: ShopItem; u: number }) {
	const theme = pick(MAHJONG_THEMES, keyOf(item));
	const glyphs = ["中", "發", "三"];
	return (
		<Frame u={u} bg={theme.board}>
			<View style={{ flexDirection: "row", gap: 3 * u }}>
				{glyphs.map((glyph, index) => (
					<View
						key={glyph}
						style={[
							styles.tile,
							{
								width: 17 * u,
								height: 24 * u,
								backgroundColor: theme.tile,
								borderColor: theme.tileBorder,
								marginTop: index === 1 ? -6 * u : 0,
							},
						]}
					>
						<Text style={{ color: theme.text, fontSize: 11 * u }}>{glyph}</Text>
					</View>
				))}
			</View>
		</Frame>
	);
}

// Blockerino's own cosmetics: block skins, backgrounds, music and sound effects.

function seeded(i: number, salt: number): number {
	const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
	return v - Math.floor(v);
}

/**
 * A background as it looks behind the board: the real gradient (top to bottom) and a still frame of the scene that
 * moves in the game (falling blocks, glowing motes, sunset embers, aurora and snow, a neon grid). Nothing here animates.
 */
function BackgroundPreview({ item, u }: { item: ShopItem; u: number }) {
	const scene = item.scene ?? "classic";
	const colors = (item.gradient ?? ["#000000", "#000000", "#000000"]) as [string, string, string];
	const accent = item.accent;
	const at = (i: number, salt: number) => `${Math.round(seeded(i, salt) * 96)}%` as const;
	const dot = (i: number, size: number, color: string, opacity: number, glow = false) => (
		<View
			key={i}
			style={{ position: "absolute", left: at(i, 1), top: at(i, 2), width: size, height: size, borderRadius: size, backgroundColor: color, opacity, ...(glow ? { boxShadow: `0 0 ${size * 2}px ${color}` } : null) }}
		/>
	);
	return (
		<View style={[styles.frame, { height: 64 * u, borderRadius: 6, overflow: "hidden" }]}>
			<LinearGradient colors={colors} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} />
			{scene === "classic" &&
				Array.from({ length: 7 }, (_, i) => (
					<View key={i} style={{ position: "absolute", left: at(i, 3), top: at(i, 4), width: 7 * u, height: 7 * u, backgroundColor: `rgb(${pieceColors[i % pieceColors.length].r}, ${pieceColors[i % pieceColors.length].g}, ${pieceColors[i % pieceColors.length].b})`, opacity: 0.55, borderWidth: 1, borderColor: "rgba(255,255,255,0.35)" }} />
				))}
			{scene === "ender" && Array.from({ length: 16 }, (_, i) => dot(i, (2 + seeded(i, 5) * 3) * u, accent, 0.45 + seeded(i, 6) * 0.5, true))}
			{scene === "sunset" && (
				<>
					<View style={{ position: "absolute", left: "15%", top: "52%", width: "70%", aspectRatio: 1, borderRadius: 999, backgroundColor: accent, opacity: 0.4, boxShadow: `0 0 ${14 * u}px ${accent}` }} />
					{Array.from({ length: 9 }, (_, i) => dot(i, (1.5 + seeded(i, 7) * 2) * u, "#FFB347", 0.9))}
				</>
			)}
			{scene === "ice" && (
				<>
					<View style={{ position: "absolute", left: "-20%", top: "16%", width: "140%", height: "16%", borderRadius: 999, backgroundColor: accent, opacity: 0.32, transform: [{ rotate: "-8deg" }], boxShadow: `0 0 ${8 * u}px ${accent}` }} />
					{Array.from({ length: 12 }, (_, i) => dot(i, (1.5 + seeded(i, 8) * 2) * u, "#F0F9FF", 0.85))}
				</>
			)}
			{scene === "petals" && Array.from({ length: 14 }, (_, i) => (
				<View key={i} style={{ position: "absolute", left: at(i, 1), top: at(i, 2), width: (2.5 + seeded(i, 9) * 2) * u, aspectRatio: 1, backgroundColor: accent, opacity: 0.85, transform: [{ rotate: `${Math.round(seeded(i, 10) * 90)}deg` }] }} />
			))}
			{scene === "rain" && Array.from({ length: 16 }, (_, i) => (
				<View key={i} style={{ position: "absolute", left: at(i, 1), top: at(i, 2), width: Math.max(1, u), height: (6 + seeded(i, 11) * 7) * u, backgroundColor: accent, opacity: 0.6, transform: [{ rotate: "6deg" }] }} />
			))}
			{scene === "bubbles" && Array.from({ length: 11 }, (_, i) => (
				<View key={i} style={{ position: "absolute", left: at(i, 1), top: at(i, 2), width: (4 + seeded(i, 12) * 6) * u, aspectRatio: 1, borderRadius: 999, borderWidth: Math.max(1, u), borderColor: accent, opacity: 0.7 }} />
			))}
			{scene === "cyber" && (
				<>
					{[0, 1, 2, 3].map((r) => <View key={`r${r}`} style={{ position: "absolute", left: 0, right: 0, top: `${18 + r * 22}%`, height: 1, backgroundColor: accent, opacity: 0.3 }} />)}
					{[0, 1, 2, 3, 4, 5].map((c) => <View key={`c${c}`} style={{ position: "absolute", top: 0, bottom: 0, left: `${8 + c * 17}%`, width: 1, backgroundColor: accent, opacity: 0.3 }} />)}
					<View style={{ position: "absolute", left: 0, right: 0, top: "46%", height: 2 * u, backgroundColor: accent, opacity: 0.8, boxShadow: `0 0 ${6 * u}px ${accent}` }} />
				</>
			)}
		</View>
	);
}

function BlockerinoPreview({ item, u, large, animate }: { item: ShopItem; u: number; large: boolean; animate: boolean }) {
	if (item.category === "background" && item.gradient) return <BackgroundPreview item={item} u={u} />;
	if (item.category === "music") {
		return (
			<Frame u={u}>
				<View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6 * u }}>
					{item.previewColors.map((color, index) => (
						<View key={`${item.id}-${index}`} style={{ width: 11 * u, height: (12 + index * 8) * u, borderRadius: 4, backgroundColor: color }} />
					))}
				</View>
			</Frame>
		);
	}
	if (item.category === "sfx") {
		return (
			<Frame u={u}>
				<View style={{ flexDirection: "row", alignItems: "center", gap: 8 * u }}>
					{item.previewColors.map((color, index) => (
						<View key={`${item.id}-${index}`} style={{ width: 13 * u, height: 13 * u, borderRadius: 7 * u, backgroundColor: color, transform: [{ scale: 1 + index * 0.18 }] }} />
					))}
				</View>
			</Frame>
		);
	}
	if (item.category === "piece_skin") {
		// the same six colors and block style the game draws with this skin
		return (
			<Frame u={u}>
				<View>
					<View style={{ gap: 3 * u }}>
						{[0, 1].map((row) => (
							<View key={row} style={{ flexDirection: "row", gap: 3 * u }}>
								{[0, 1, 2].map((col) => (
									<SkinnedBlock key={col} color={pieceColors[row * 3 + col]} size={18 * u} skinId={item.id} borderWidth={Math.max(2, Math.round(4 * u))} />
								))}
							</View>
						))}
					</View>
					{animate && <SkinPreviewFx skinId={item.id} rows={2} cols={3} blockSize={18 * u} pitch={21 * u} mini={!large} />}
				</View>
			</Frame>
		);
	}
	const colors = item.previewColors.length > 0 ? item.previewColors : ["#888888"];
	return (
		<Frame u={u}>
			<View style={{ gap: 4 * u }}>
				{[0, 1].map((row) => (
					<View key={row} style={{ flexDirection: "row", gap: 4 * u }}>
						{[0, 1, 2, 3].map((col) => (
							<View
								key={col}
								style={{
									width: 16 * u,
									height: 16 * u,
									borderWidth: 3,
									borderColor: "rgba(255,255,255,0.24)",
									backgroundColor: colors[(row * 4 + col) % colors.length],
								}}
							/>
						))}
					</View>
				))}
			</View>
		</Frame>
	);
}

const styles = StyleSheet.create({
	frame: {
		width: "100%",
		borderWidth: 1,
		borderColor: "rgba(255,255,255,0.16)",
		backgroundColor: "rgba(255,255,255,0.04)",
		alignItems: "center",
		justifyContent: "center",
		overflow: "hidden",
	},
	boardBorder: {
		borderWidth: 2,
		borderColor: "rgba(255,255,255,0.3)",
	},
	cellCenter: {
		alignItems: "center",
		justifyContent: "center",
	},
	tile: {
		borderWidth: 2,
		borderRadius: 3,
		alignItems: "center",
		justifyContent: "center",
	},
});
