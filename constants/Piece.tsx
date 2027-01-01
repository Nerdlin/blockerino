import { Platform } from "react-native";
import { clampChannel, Color, colorToHex } from "./Color";
import { countBlocks, isEasyShape, isHardShape, pickByWeight, Shape, SHAPES } from "./Shapes";
import { YEAR_PIECES } from "./SeasonYear";

/** A figure in the hand: a shape that got its colour. */
export interface PieceData extends Shape {
	color: Color;
}

export const piecesData = SHAPES;

/** The six colours of the blocks. Saved games and skins count them by index: the order stays. */
export const pieceColors: Color[] = [[227, 143, 16], [186, 19, 38], [16, 158, 40], [20, 56, 184], [101, 19, 148], [31, 165, 222]]
	.map(([r, g, b]) => ({ r, g, b }));

/** Figures of the bomb: a cell of 2 blows up instead of filling the board. */
export const bombPiecesData: Shape[] = [
	{ matrix: [[2]], distributionPoints: 1 },
	{ matrix: [[2, 2], [2, 2]], distributionPoints: 0.5 },
];

export function getBlockCount(piece: PieceData): number {
	"worklet";
	return countBlocks(piece.matrix);
}

export function isClassicRescuePiece(piece: Pick<Shape, "matrix">): boolean {
	"worklet";
	return isEasyShape(piece.matrix);
}

export function isClassicComplexPiece(piece: Pick<Shape, "matrix">): boolean {
	"worklet";
	return isHardShape(piece.matrix);
}

/** How likely a shape is now. `difficulty` (0..1, RunGoals.getDifficulty) brings the hard ones closer and pushes the easy ones away. */
function dealWeight(shape: Shape, classic: boolean, difficulty: number): number {
	"worklet";
	const base = shape.distributionPoints;
	if (isHardShape(shape.matrix)) return classic ? Math.max(0.25, base * (0.25 + 0.75 * difficulty)) : base * (1 + 0.6 * difficulty);
	return difficulty > 0 && isEasyShape(shape.matrix) ? base * (1 - 0.6 * difficulty) : base;
}

export function getRandomPieceColor(): Color {
	"worklet";
	return pieceColors[Math.floor(Math.random() * pieceColors.length)];
}

/** Deals one figure. `rescueOnly` asks for an easy one, `excludeComplex` keeps the hard ones out. */
export function getRandomPiece(gameMode?: string, rescueOnly = false, excludeComplex = false, difficulty = 0): PieceData {
	"worklet";
	const classic = gameMode === "classic";
	const weights = SHAPES.map((shape) => {
		if (rescueOnly) return isEasyShape(shape.matrix) ? dealWeight(shape, classic, 0) : 0;
		if (excludeComplex && isHardShape(shape.matrix)) return 0;
		return dealWeight(shape, classic, difficulty);
	});
	const index = pickByWeight(weights, Math.random());
	const shape = SHAPES[index < 0 ? SHAPES.length - 1 : index];
	return { matrix: shape.matrix, distributionPoints: shape.distributionPoints, color: getRandomPieceColor() };
}

function getPieceColorPaletteIndex(color: Color): number {
	"worklet";
	let closestIndex = 0;
	let closestDistance = Number.MAX_SAFE_INTEGER;
	for (let i = 0; i < pieceColors.length; i++) {
		const candidate = pieceColors[i];
		const distance =
			Math.abs(candidate.r - color.r) +
			Math.abs(candidate.g - color.g) +
			Math.abs(candidate.b - color.b);
		if (distance < closestDistance) {
			closestDistance = distance;
			closestIndex = i;
		}
	}
	return closestIndex;
}

function getPieceSkinFamily(pieceSkinId: string): string {
	"worklet";
	if (pieceSkinId.startsWith("piece_minecraft")) return "piece_minecraft";
	if (pieceSkinId.startsWith("piece_crystal")) return "piece_crystal";
	if (pieceSkinId.startsWith("piece_lava")) return "piece_lava";
	if (pieceSkinId.startsWith("piece_circuit")) return "piece_circuit";
	return "piece_classic";
}

/** The block colours of the pass skins of 2027. It stands before the worklet that reads it. */
const YEAR_PALETTES: Record<string, Color[]> = Object.fromEntries(YEAR_PIECES.map((piece) => [piece.id, piece.palette.map((hex) => {
	const n = parseInt(hex.slice(1), 16);
	return { r: n >> 16, g: (n >> 8) & 255, b: n & 255 };
})]));

function getExactPieceSkinPalette(pieceSkinId: string): Color[] | null {
	"worklet";
	const ofYear = YEAR_PALETTES[pieceSkinId];
	if (ofYear) return ofYear;
	switch (pieceSkinId) {
		// the variants of the four skin families keep the family's block shape but have their own colors
		case "piece_minecraft_moss":
			return [
				{ r: 77, g: 139, b: 49 },
				{ r: 107, g: 191, b: 69 },
				{ r: 167, g: 201, b: 87 },
				{ r: 148, g: 185, b: 131 },
				{ r: 166, g: 217, b: 143 },
				{ r: 202, g: 223, b: 154 },
			];
		case "piece_minecraft_deepslate":
			return [
				{ r: 104, g: 111, b: 116 },
				{ r: 123, g: 132, b: 142 },
				{ r: 44, g: 206, b: 210 },
				{ r: 130, g: 133, b: 135 },
				{ r: 146, g: 150, b: 154 },
				{ r: 128, g: 226, b: 228 },
			];
		case "piece_minecraft_gold":
			return [
				{ r: 212, g: 160, b: 23 },
				{ r: 176, g: 137, b: 104 },
				{ r: 107, g: 191, b: 69 },
				{ r: 229, g: 198, b: 116 },
				{ r: 208, g: 184, b: 164 },
				{ r: 166, g: 217, b: 143 },
			];
		case "piece_minecraft_nether":
			return [
				{ r: 163, g: 71, b: 49 },
				{ r: 226, g: 67, b: 23 },
				{ r: 255, g: 77, b: 0 },
				{ r: 137, g: 109, b: 102 },
				{ r: 185, g: 120, b: 102 },
				{ r: 255, g: 148, b: 102 },
			];
		case "piece_minecraft_prismarine":
			return [
				{ r: 0, g: 109, b: 119 },
				{ r: 72, g: 202, b: 228 },
				{ r: 144, g: 190, b: 109 },
				{ r: 102, g: 167, b: 173 },
				{ r: 145, g: 223, b: 239 },
				{ r: 188, g: 216, b: 167 },
			];
		case "piece_crystal_aqua":
			return [
				{ r: 125, g: 235, b: 255 },
				{ r: 162, g: 210, b: 255 },
				{ r: 189, g: 224, b: 254 },
				{ r: 90, g: 169, b: 184 },
				{ r: 117, g: 151, b: 184 },
				{ r: 136, g: 161, b: 183 },
			];
		case "piece_crystal_amethyst":
			return [
				{ r: 163, g: 63, b: 255 },
				{ r: 157, g: 78, b: 221 },
				{ r: 224, g: 170, b: 255 },
				{ r: 156, g: 116, b: 194 },
				{ r: 196, g: 149, b: 235 },
				{ r: 236, g: 204, b: 255 },
			];
		case "piece_crystal_rose":
			return [
				{ r: 255, g: 125, b: 221 },
				{ r: 255, g: 200, b: 221 },
				{ r: 255, g: 255, b: 255 },
				{ r: 255, g: 177, b: 235 },
				{ r: 184, g: 144, b: 159 },
				{ r: 184, g: 184, b: 184 },
			];
		case "piece_crystal_emerald":
			return [
				{ r: 0, g: 255, b: 157 },
				{ r: 141, g: 255, b: 178 },
				{ r: 213, g: 255, b: 63 },
				{ r: 0, g: 184, b: 113 },
				{ r: 102, g: 184, b: 128 },
				{ r: 153, g: 184, b: 45 },
			];
		case "piece_crystal_sun":
			return [
				{ r: 255, g: 245, b: 153 },
				{ r: 255, g: 209, b: 102 },
				{ r: 255, g: 255, b: 255 },
				{ r: 184, g: 176, b: 110 },
				{ r: 184, g: 150, b: 73 },
				{ r: 184, g: 184, b: 184 },
			];
		case "piece_lava_obsidian":
			return [
				{ r: 129, g: 80, b: 69 },
				{ r: 226, g: 67, b: 23 },
				{ r: 255, g: 77, b: 0 },
				{ r: 118, g: 105, b: 102 },
				{ r: 185, g: 120, b: 102 },
				{ r: 255, g: 148, b: 102 },
			];
		case "piece_lava_solar":
			return [
				{ r: 255, g: 176, b: 0 },
				{ r: 255, g: 107, b: 26 },
				{ r: 255, g: 213, b: 74 },
				{ r: 255, g: 208, b: 102 },
				{ r: 255, g: 166, b: 118 },
				{ r: 184, g: 153, b: 53 },
			];
		case "piece_lava_ember":
			return [
				{ r: 163, g: 71, b: 49 },
				{ r: 184, g: 50, b: 12 },
				{ r: 255, g: 107, b: 26 },
				{ r: 137, g: 109, b: 102 },
				{ r: 212, g: 132, b: 109 },
				{ r: 255, g: 166, b: 118 },
			];
		case "piece_lava_basalt":
			return [
				{ r: 105, g: 114, b: 123 },
				{ r: 226, g: 67, b: 23 },
				{ r: 173, g: 181, b: 189 },
				{ r: 133, g: 137, b: 140 },
				{ r: 185, g: 120, b: 102 },
				{ r: 206, g: 211, b: 215 },
			];
		case "piece_lava_magma":
			return [
				{ r: 255, g: 149, b: 0 },
				{ r: 255, g: 77, b: 0 },
				{ r: 255, g: 213, b: 74 },
				{ r: 255, g: 191, b: 102 },
				{ r: 255, g: 148, b: 102 },
				{ r: 184, g: 153, b: 53 },
			];
		case "piece_circuit_matrix":
			return [
				{ r: 29, g: 122, b: 104 },
				{ r: 0, g: 255, b: 157 },
				{ r: 213, g: 255, b: 63 },
				{ r: 102, g: 137, b: 130 },
				{ r: 0, g: 184, b: 113 },
				{ r: 153, g: 184, b: 45 },
			];
		case "piece_circuit_neon":
			return [
				{ r: 0, g: 212, b: 255 },
				{ r: 255, g: 43, b: 214 },
				{ r: 77, g: 91, b: 255 },
				{ r: 102, g: 229, b: 255 },
				{ r: 255, g: 128, b: 230 },
				{ r: 148, g: 157, b: 255 },
			];
		case "piece_circuit_plasma":
			return [
				{ r: 77, g: 91, b: 255 },
				{ r: 0, g: 212, b: 255 },
				{ r: 213, g: 255, b: 63 },
				{ r: 148, g: 157, b: 255 },
				{ r: 102, g: 229, b: 255 },
				{ r: 153, g: 184, b: 45 },
			];
		case "piece_circuit_terminal":
			return [
				{ r: 65, g: 104, b: 90 },
				{ r: 6, g: 214, b: 160 },
				{ r: 0, g: 255, b: 157 },
				{ r: 107, g: 119, b: 115 },
				{ r: 106, g: 230, b: 198 },
				{ r: 0, g: 184, b: 113 },
			];
		case "piece_circuit_candy":
			return [
				{ r: 255, g: 200, b: 221 },
				{ r: 162, g: 210, b: 255 },
				{ r: 255, g: 43, b: 214 },
				{ r: 184, g: 144, b: 159 },
				{ r: 117, g: 151, b: 184 },
				{ r: 255, g: 128, b: 230 },
			];
		case "piece_paper_cut":
			return [
				{ r: 253, g: 230, b: 138 },
				{ r: 255, g: 255, b: 255 },
				{ r: 82, g: 96, b: 125 },
				{ r: 251, g: 191, b: 36 },
				{ r: 229, g: 231, b: 235 },
				{ r: 103, g: 118, b: 141 },
			];
		case "piece_ocean_shell":
			return [
				{ r: 15, g: 118, b: 110 },
				{ r: 45, g: 212, b: 191 },
				{ r: 251, g: 113, b: 133 },
				{ r: 14, g: 165, b: 233 },
				{ r: 27, g: 149, b: 115 },
				{ r: 253, g: 164, b: 175 },
			];
		case "piece_monochrome":
			return [
				{ r: 82, g: 96, b: 125 },
				{ r: 107, g: 114, b: 128 },
				{ r: 248, g: 250, b: 252 },
				{ r: 89, g: 106, b: 130 },
				{ r: 156, g: 163, b: 175 },
				{ r: 229, g: 231, b: 235 },
			];
		case "piece_candy_pop":
			return [
				{ r: 249, g: 168, b: 212 },
				{ r: 253, g: 224, b: 71 },
				{ r: 56, g: 189, b: 248 },
				{ r: 251, g: 113, b: 133 },
				{ r: 167, g: 243, b: 208 },
				{ r: 216, g: 180, b: 254 },
			];
		case "piece_shadow_gold":
			return [
				{ r: 81, g: 91, b: 133 },
				{ r: 133, g: 77, b: 14 },
				{ r: 250, g: 204, b: 21 },
				{ r: 82, g: 96, b: 125 },
				{ r: 161, g: 98, b: 7 },
				{ r: 254, g: 240, b: 138 },
			];
		case "piece_forest_mushroom":
			return [
				{ r: 99, g: 140, b: 50 },
				{ r: 163, g: 230, b: 53 },
				{ r: 220, g: 38, b: 38 },
				{ r: 49, g: 158, b: 90 },
				{ r: 132, g: 204, b: 22 },
				{ r: 213, g: 68, b: 68 },
			];
		case "piece_aurora_glass":
			return [
				{ r: 34, g: 211, b: 238 },
				{ r: 167, g: 139, b: 250 },
				{ r: 74, g: 222, b: 128 },
				{ r: 192, g: 132, b: 252 },
				{ r: 45, g: 212, b: 191 },
				{ r: 147, g: 197, b: 253 },
			];
		case "piece_neon_fruit":
			return [
				{ r: 251, g: 113, b: 133 },
				{ r: 250, g: 204, b: 21 },
				{ r: 74, g: 222, b: 128 },
				{ r: 249, g: 115, b: 22 },
				{ r: 236, g: 72, b: 153 },
				{ r: 163, g: 230, b: 53 },
			];
		case "piece_ink_stamp":
			return [
				{ r: 82, g: 96, b: 125 },
				{ r: 229, g: 231, b: 235 },
				{ r: 239, g: 68, b: 68 },
				{ r: 103, g: 118, b: 141 },
				{ r: 248, g: 250, b: 252 },
				{ r: 185, g: 28, b: 28 },
			];
		case "piece_cosmic_ore":
			return [
				{ r: 81, g: 97, b: 135 },
				{ r: 147, g: 197, b: 253 },
				{ r: 196, g: 181, b: 253 },
				{ r: 85, g: 103, b: 133 },
				{ r: 125, g: 211, b: 252 },
				{ r: 216, g: 180, b: 254 },
			];
		case "piece_chest_aurora":
			return [
				{ r: 20, g: 184, b: 166 },
				{ r: 94, g: 234, b: 212 },
				{ r: 167, g: 139, b: 250 },
				{ r: 52, g: 211, b: 153 },
				{ r: 103, g: 232, b: 249 },
				{ r: 196, g: 181, b: 253 },
			];
		case "piece_chest_cosmic":
			return [
				{ r: 99, g: 102, b: 241 },
				{ r: 129, g: 140, b: 248 },
				{ r: 240, g: 171, b: 252 },
				{ r: 79, g: 70, b: 229 },
				{ r: 165, g: 180, b: 252 },
				{ r: 232, g: 121, b: 249 },
			];
		case "piece_chest_toxic":
			return [
				{ r: 101, g: 163, b: 13 },
				{ r: 132, g: 204, b: 22 },
				{ r: 236, g: 252, b: 203 },
				{ r: 77, g: 124, b: 15 },
				{ r: 163, g: 230, b: 53 },
				{ r: 34, g: 197, b: 94 },
			];
		case "piece_chest_dragon":
			return [
				{ r: 185, g: 28, b: 28 },
				{ r: 220, g: 38, b: 38 },
				{ r: 251, g: 191, b: 36 },
				{ r: 234, g: 88, b: 12 },
				{ r: 249, g: 115, b: 22 },
				{ r: 253, g: 224, b: 71 },
			];
		case "piece_chest_prism":
			return [
				{ r: 244, g: 114, b: 182 },
				{ r: 96, g: 165, b: 250 },
				{ r: 253, g: 224, b: 71 },
				{ r: 52, g: 211, b: 153 },
				{ r: 192, g: 132, b: 252 },
				{ r: 251, g: 146, b: 60 },
			];
		case "piece_chest_relic":
			return [
				{ r: 202, g: 138, b: 4 },
				{ r: 234, g: 179, b: 8 },
				{ r: 254, g: 249, b: 195 },
				{ r: 161, g: 98, b: 7 },
				{ r: 250, g: 204, b: 21 },
				{ r: 253, g: 230, b: 138 },
			];
		case "piece_season_dawn":
			return [
				{ r: 251, g: 146, b: 60 },
				{ r: 253, g: 186, b: 116 },
				{ r: 254, g: 243, b: 199 },
				{ r: 234, g: 88, b: 12 },
				{ r: 252, g: 211, b: 77 },
				{ r: 244, g: 114, b: 182 },
			];
		case "piece_season_nova":
			return [
				{ r: 34, g: 211, b: 238 },
				{ r: 103, g: 232, b: 249 },
				{ r: 240, g: 171, b: 252 },
				{ r: 99, g: 102, b: 241 },
				{ r: 165, g: 243, b: 252 },
				{ r: 232, g: 121, b: 249 },
			];
		case "piece_premium_snowglass":
			return [
				{ r: 224, g: 242, b: 254 },
				{ r: 125, g: 211, b: 252 },
				{ r: 255, g: 255, b: 255 },
				{ r: 56, g: 189, b: 248 },
				{ r: 186, g: 230, b: 253 },
				{ r: 199, g: 210, b: 254 },
			];
		case "piece_premium_emberleaf":
			return [
				{ r: 251, g: 146, b: 60 },
				{ r: 220, g: 38, b: 38 },
				{ r: 250, g: 204, b: 21 },
				{ r: 194, g: 65, b: 12 },
				{ r: 253, g: 186, b: 116 },
				{ r: 124, g: 45, b: 18 },
			];
		case "piece_premium_harvestmoon":
			return [
				{ r: 245, g: 158, b: 11 },
				{ r: 253, g: 230, b: 138 },
				{ r: 251, g: 191, b: 36 },
				{ r: 180, g: 83, b: 9 },
				{ r: 254, g: 243, b: 199 },
				{ r: 120, g: 53, b: 15 },
			];
		case "piece_premium_goldholly":
			return [
				{ r: 253, g: 224, b: 71 },
				{ r: 74, g: 222, b: 128 },
				{ r: 251, g: 113, b: 133 },
				{ r: 255, g: 251, b: 235 },
				{ r: 22, g: 163, b: 74 },
				{ r: 254, g: 240, b: 138 },
			];
		case "piece_season_snowfall":
			return [
				{ r: 219, g: 234, b: 254 },
				{ r: 147, g: 197, b: 253 },
				{ r: 255, g: 255, b: 255 },
				{ r: 125, g: 211, b: 252 },
				{ r: 186, g: 230, b: 253 },
				{ r: 165, g: 180, b: 252 },
			];
		case "piece_season_garland":
			return [
				{ r: 220, g: 38, b: 38 },
				{ r: 34, g: 197, b: 94 },
				{ r: 250, g: 204, b: 21 },
				{ r: 239, g: 68, b: 68 },
				{ r: 74, g: 222, b: 128 },
				{ r: 253, g: 224, b: 71 },
			];
		case "piece_season_confetti":
			return [
				{ r: 244, g: 114, b: 182 },
				{ r: 250, g: 204, b: 21 },
				{ r: 56, g: 189, b: 248 },
				{ r: 74, g: 222, b: 128 },
				{ r: 251, g: 146, b: 60 },
				{ r: 167, g: 139, b: 250 },
			];
		case "piece_season_sparkler":
			return [
				{ r: 253, g: 224, b: 71 },
				{ r: 255, g: 247, b: 205 },
				{ r: 251, g: 191, b: 36 },
				{ r: 250, g: 250, b: 250 },
				{ r: 245, g: 158, b: 11 },
				{ r: 254, g: 240, b: 138 },
			];
		case "piece_season_heartbeat":
			return [
				{ r: 251, g: 113, b: 133 },
				{ r: 244, g: 63, b: 94 },
				{ r: 253, g: 164, b: 175 },
				{ r: 225, g: 29, b: 72 },
				{ r: 249, g: 168, b: 212 },
				{ r: 236, g: 72, b: 153 },
			];
		case "piece_season_quartz":
			return [
				{ r: 244, g: 184, b: 206 },
				{ r: 251, g: 207, b: 232 },
				{ r: 216, g: 180, b: 254 },
				{ r: 244, g: 114, b: 182 },
				{ r: 233, g: 213, b: 255 },
				{ r: 253, g: 164, b: 175 },
			];
		case "piece_moonstone":
			return [
				{ r: 82, g: 96, b: 125 },
				{ r: 196, g: 181, b: 253 },
				{ r: 224, g: 242, b: 254 },
				{ r: 99, g: 102, b: 241 },
				{ r: 148, g: 163, b: 184 },
				{ r: 221, g: 214, b: 254 },
			];
		case "piece_jade_tile":
			return [
				{ r: 32, g: 137, b: 109 },
				{ r: 52, g: 211, b: 153 },
				{ r: 167, g: 243, b: 208 },
				{ r: 21, g: 128, b: 61 },
				{ r: 134, g: 239, b: 172 },
				{ r: 15, g: 118, b: 110 },
			];
		case "piece_ruby_cut":
			return [
				{ r: 171, g: 62, b: 62 },
				{ r: 220, g: 38, b: 38 },
				{ r: 251, g: 113, b: 133 },
				{ r: 240, g: 60, b: 60 },
				{ r: 248, g: 113, b: 113 },
				{ r: 253, g: 164, b: 175 },
			];
		case "piece_sapphire_cut":
			return [
				{ r: 81, g: 97, b: 135 },
				{ r: 37, g: 99, b: 235 },
				{ r: 147, g: 197, b: 253 },
				{ r: 72, g: 116, b: 255 },
				{ r: 96, g: 165, b: 250 },
				{ r: 186, g: 230, b: 253 },
			];
		case "piece_topaz_tile":
			return [
				{ r: 158, g: 83, b: 43 },
				{ r: 217, g: 119, b: 6 },
				{ r: 251, g: 191, b: 36 },
				{ r: 180, g: 83, b: 9 },
				{ r: 253, g: 186, b: 116 },
				{ r: 254, g: 240, b: 138 },
			];
		case "piece_ghost_ink":
			return [
				{ r: 82, g: 96, b: 125 },
				{ r: 100, g: 116, b: 139 },
				{ r: 229, g: 231, b: 235 },
				{ r: 85, g: 103, b: 133 },
				{ r: 148, g: 163, b: 184 },
				{ r: 221, g: 214, b: 254 },
			];
		case "piece_radioactive":
			return [
				{ r: 80, g: 115, b: 45 },
				{ r: 101, g: 163, b: 13 },
				{ r: 217, g: 249, b: 157 },
				{ r: 77, g: 124, b: 15 },
				{ r: 190, g: 242, b: 100 },
				{ r: 34, g: 197, b: 94 },
			];
		case "piece_storm_cloud":
			return [
				{ r: 81, g: 97, b: 135 },
				{ r: 116, g: 136, b: 163 },
				{ r: 186, g: 230, b: 253 },
				{ r: 85, g: 103, b: 133 },
				{ r: 148, g: 163, b: 184 },
				{ r: 147, g: 197, b: 253 },
			];
		case "piece_pearl_shell":
			return [
				{ r: 219, g: 60, b: 124 },
				{ r: 251, g: 207, b: 232 },
				{ r: 224, g: 242, b: 254 },
				{ r: 253, g: 164, b: 175 },
				{ r: 221, g: 214, b: 254 },
				{ r: 255, g: 255, b: 255 },
			];
		case "piece_arcade_gum":
			return [
				{ r: 219, g: 60, b: 124 },
				{ r: 244, g: 114, b: 182 },
				{ r: 34, g: 211, b: 238 },
				{ r: 250, g: 204, b: 21 },
				{ r: 192, g: 132, b: 252 },
				{ r: 45, g: 212, b: 191 },
			];
		case "piece_desert_clay":
			return [
				{ r: 159, g: 75, b: 52 },
				{ r: 180, g: 83, b: 9 },
				{ r: 253, g: 186, b: 116 },
				{ r: 204, g: 89, b: 50 },
				{ r: 234, g: 88, b: 12 },
				{ r: 253, g: 230, b: 138 },
			];
		case "piece_night_market":
			return [
				{ r: 82, g: 96, b: 125 },
				{ r: 190, g: 18, b: 60 },
				{ r: 250, g: 204, b: 21 },
				{ r: 160, g: 69, b: 231 },
				{ r: 34, g: 211, b: 238 },
				{ r: 251, g: 113, b: 133 },
			];
		case "piece_laser_grid":
			return [
				{ r: 81, g: 91, b: 133 },
				{ r: 34, g: 211, b: 238 },
				{ r: 239, g: 68, b: 68 },
				{ r: 99, g: 102, b: 241 },
				{ r: 244, g: 114, b: 182 },
				{ r: 163, g: 230, b: 53 },
			];
		case "piece_snow_mint":
			return [
				{ r: 32, g: 137, b: 109 },
				{ r: 167, g: 243, b: 208 },
				{ r: 255, g: 255, b: 255 },
				{ r: 94, g: 234, b: 212 },
				{ r: 186, g: 230, b: 253 },
				{ r: 240, g: 253, b: 250 },
			];
		case "piece_copper_wire":
			return [
				{ r: 123, g: 84, b: 62 },
				{ r: 249, g: 115, b: 22 },
				{ r: 20, g: 184, b: 166 },
				{ r: 219, g: 107, b: 38 },
				{ r: 253, g: 186, b: 116 },
				{ r: 45, g: 212, b: 191 },
			];
		case "piece_royal_velvet":
			return [
				{ r: 121, g: 68, b: 219 },
				{ r: 126, g: 34, b: 206 },
				{ r: 253, g: 224, b: 71 },
				{ r: 160, g: 69, b: 231 },
				{ r: 192, g: 132, b: 252 },
				{ r: 251, g: 207, b: 232 },
			];
		case "piece_magma_ice":
			return [
				{ r: 213, g: 68, b: 68 },
				{ r: 249, g: 115, b: 22 },
				{ r: 56, g: 189, b: 248 },
				{ r: 186, g: 230, b: 253 },
				{ r: 220, g: 38, b: 38 },
				{ r: 254, g: 240, b: 138 },
			];
		case "piece_lime_shadow":
			return [
				{ r: 81, g: 91, b: 133 },
				{ r: 105, g: 154, b: 44 },
				{ r: 190, g: 242, b: 100 },
				{ r: 80, g: 115, b: 45 },
				{ r: 163, g: 230, b: 53 },
				{ r: 229, g: 231, b: 235 },
			];
		case "piece_peach_soda":
			return [
				{ r: 204, g: 89, b: 50 },
				{ r: 253, g: 186, b: 116 },
				{ r: 249, g: 168, b: 212 },
				{ r: 251, g: 113, b: 133 },
				{ r: 254, g: 240, b: 138 },
				{ r: 224, g: 242, b: 254 },
			];
		case "piece_void_pearl":
			return [
				{ r: 91, g: 84, b: 136 },
				{ r: 165, g: 106, b: 255 },
				{ r: 221, g: 214, b: 254 },
				{ r: 101, g: 96, b: 222 },
				{ r: 196, g: 181, b: 253 },
				{ r: 224, g: 242, b: 254 },
			];
		default:
			return null;
	}
}

/**
 * Skin blocks stay bright enough to read on the dark board: a color darker than the floor is lifted to it, keeping
 * its hue (near-black palette entries become deep, saturated tones).
 */
function liftDark(c: Color): Color {
	"worklet";
	const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
	const floor = 96;
	if (lum >= floor) return c;
	const k = floor / Math.max(lum, 12);
	const lift = (v: number) => Math.min(255, Math.round(v * k + 18));
	return { r: lift(c.r), g: lift(c.g), b: lift(c.b) };
}

export function getPieceSkinColor(color: Color, pieceSkinId: string = "piece_classic"): Color {
	"worklet";
	const exactPalette = getExactPieceSkinPalette(pieceSkinId);
	if (exactPalette) {
		const index = getPieceColorPaletteIndex(color);
		return liftDark(exactPalette[index % exactPalette.length]);
	}

	const skinFamily = getPieceSkinFamily(pieceSkinId);
	if (skinFamily === "piece_classic") {
		return color;
	}

	const index = getPieceColorPaletteIndex(color);
	const palettes: Record<string, Color[]> = {
		piece_minecraft: [
			{ r: 107, g: 191, b: 69 },
			{ r: 138, g: 90, b: 43 },
			{ r: 128, g: 128, b: 128 },
			{ r: 44, g: 206, b: 210 },
			{ r: 52, g: 111, b: 42 },
			{ r: 217, g: 184, b: 93 },
		],
		piece_crystal: [
			{ r: 125, g: 235, b: 255 },
			{ r: 199, g: 125, b: 255 },
			{ r: 255, g: 125, b: 221 },
			{ r: 141, g: 255, b: 178 },
			{ r: 116, g: 159, b: 255 },
			{ r: 255, g: 245, b: 153 },
		],
		piece_lava: [
			{ r: 255, g: 176, b: 0 },
			{ r: 255, g: 77, b: 0 },
			{ r: 226, g: 67, b: 23 },
			{ r: 163, g: 71, b: 49 },
			{ r: 255, g: 213, b: 74 },
			{ r: 178, g: 48, b: 12 },
		],
		piece_circuit: [
			{ r: 0, g: 255, b: 157 },
			{ r: 0, g: 212, b: 255 },
			{ r: 77, g: 91, b: 255 },
			{ r: 213, g: 255, b: 63 },
			{ r: 20, g: 255, b: 238 },
			{ r: 255, g: 45, b: 214 },
		],
	};

	const palette = palettes[skinFamily];
	if (!palette) {
		return color;
	}
	return liftDark(palette[index % palette.length]);
}

// The light falls on a block from above and a little from the left: every edge is the block's colour made lighter or
// darker, per channel, so that a dark channel lifts more than a bright one.
const BEVEL = {
	Top: [1.634, 2.012, 1.217],
	Left: [1.252, 1.434, 1.103],
	Right: [0.939, 0.831, 0.754],
	Bottom: [0.702, 0.518, 0.65],
};

function edgeColor(color: Color, light: number[]): string {
	"worklet";
	const channels = [color.r, color.g, color.b].map((value, i) => clampChannel(Math.round(value * light[i])));
	return `rgb(${channels.join(", ")})`;
}

function bevelOf(color: Color) {
	"worklet";
	return {
		borderTopColor: edgeColor(color, BEVEL.Top),
		borderLeftColor: edgeColor(color, BEVEL.Left),
		borderRightColor: edgeColor(color, BEVEL.Right),
		borderBottomColor: edgeColor(color, BEVEL.Bottom),
	};
}

/** The border width createFilledBlockStyle gives a block of this skin (skin layers inside the block line up with it). */
export function filledBlockBorderWidth(borderWidth: number, pieceSkinId: string = "piece_classic"): number {
	"worklet";
	const skinFamily = getPieceSkinFamily(pieceSkinId);
	if (skinFamily === "piece_minecraft") return Math.max(1, Math.round(borderWidth * 0.75));
	if (skinFamily === "piece_crystal") return Math.max(1, Math.round(borderWidth * 0.55));
	if (skinFamily === "piece_lava") return Math.max(1, Math.round(borderWidth * 0.9));
	if (skinFamily === "piece_circuit") return Math.max(1, Math.round(borderWidth * 0.45));
	if (getExactPieceSkinPalette(pieceSkinId) !== null) return Math.max(1, Math.round(borderWidth * 0.65));
	return borderWidth;
}

/** The rounding and the glow of a skin; the width of its border is filledBlockBorderWidth. */
function skinFrame(color: Color, borderWidth: number, skinId: string): { radius: number; glow: string } {
	"worklet";
	const glow = (least: number, size: number, light: string) => `0 0 ${Math.max(least, Math.round(size))}px ${light}`;
	switch (getPieceSkinFamily(skinId)) {
		case "piece_minecraft": return { radius: 1, glow: "none" };
		case "piece_crystal": return { radius: 5, glow: glow(4, borderWidth * 1.2, colorToHex(color)) };
		case "piece_lava": return { radius: 2, glow: glow(3, borderWidth, "rgba(255, 77, 0, 0.85)") };
		case "piece_circuit": return { radius: 1, glow: `inset ${glow(2, borderWidth, "rgba(0, 255, 157, 0.55)")}` };
	}
	if (getExactPieceSkinPalette(skinId) === null) return { radius: 0, glow: "none" };
	const shines = skinId === "piece_shadow_gold" || skinId === "piece_cosmic_ore";
	return { radius: skinId === "piece_aurora_glass" ? 4 : 2, glow: shines ? glow(3, borderWidth, colorToHex(color)) : "none" };
}

/** The look of a block on the board, in the hand and under the finger. */
export function createFilledBlockStyle(color: Color, borderWidth: number = 7, pieceSkinId: string = "piece_classic"): object {
	"worklet";
	const face = getPieceSkinColor(color, pieceSkinId);
	const frame = skinFrame(face, borderWidth, pieceSkinId);
	const style = {
		...bevelOf(face),
		backgroundColor: colorToHex(face),
		borderWidth: filledBlockBorderWidth(borderWidth, pieceSkinId),
		borderRadius: frame.radius,
		boxSizing: "border-box",
	};
	return Platform.OS === "web" ? { ...style, boxShadow: frame.glow } : style;
}

/** A cell with nothing in it. It undoes everything a filled block sets, because the same view shows both in turn. */
export function createEmptyBlockStyle(borderColor: string = "rgb(40, 40, 40)", borderWidth: number = 0.5): object {
	"worklet";
	const style = {
		opacity: 1,
		backgroundColor: "rgba(0, 0, 0, 0)",
		boxSizing: "border-box",
		borderWidth,
		borderRadius: 0,
		borderColor,
		borderTopColor: borderColor,
		borderRightColor: borderColor,
		borderBottomColor: borderColor,
		borderLeftColor: borderColor,
		elevation: 0,
		shadowColor: "transparent",
		shadowOpacity: 0,
		shadowRadius: 0,
	};
	return Platform.OS === "web" ? { ...style, boxShadow: "none" } : style;
}
