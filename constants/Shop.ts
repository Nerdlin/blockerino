import { YEAR_BACKGROUNDS, YEAR_PIECES } from "./SeasonYear";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { atom, useAtom, useSetAtom } from "jotai";
import { useCallback, useEffect } from "react";
import { supabase } from "./Supabase";
import { track } from "./Analytics";
import { noteCoinBalance } from "./Achievements";
import { settleCrownLoss } from "./CrownLoss";
import { getAccountSession } from './AccountSession';
import { isOnline } from './NetworkStatus';

export type ShopCategory = "piece_skin" | "background" | "music" | "sfx" | "chess_piece" | "chess_board" | "sea_skin" | "card_skin" | "sudoku_theme" | "mahjong_theme" | "checkers_skin" | "backgammon_skin";
export type BackgroundScene = "classic" | "ender" | "sunset" | "ice" | "cyber" | "petals" | "rain" | "bubbles";

export interface ShopItem {
	id: string;
	category: ShopCategory;
	title: string;
	description: string;
	price: number;
	accent: string;
	previewColors: string[];
	gradient?: [string, string, string];
	scene?: BackgroundScene;
	secret?: boolean;
	/** Only chests give it (server catalog kind 'server_only' with a price that sets its rarity); never sold. */
	chestOnly?: boolean;
	/** Only the premium season pass gives it (server catalog kind 'server_only', price 0); shown in the shop, never sold. */
	seasonOnly?: boolean;
	/** The season (YYYY-MM) of a pass skin: the shop shows it from that month on. */
	season?: string;
}

export interface EquippedCosmetics {
	piece_skin: string;
	background: string;
	music: string;
	sfx: string;
	chess_piece: string;
	chess_board: string;
	sea_skin: string;
	card_skin: string;
	sudoku_theme: string;
	mahjong_theme: string;
	checkers_skin: string;
	backgammon_skin: string;
}

export type ShopProfileField = "coins" | "owned_item_ids" | "equipped";

export interface ShopState {
	balance: number;
	ownedItemIds: string[];
	equipped: EquippedCosmetics;
	starterGrantClaimed: boolean;
	pendingProfileSync: boolean;
	dirtyProfileFields: ShopProfileField[];
	updatedAt: number;
}

const SHOP_STATE_KEY = "SHOP_STATE_V1";
const PLAYER_NAME_KEY = "PLAYER_NAME";
const PLAYER_ID_KEY = "PLAYER_ID";
export const STARTER_SHOP_COINS = 250;

export const DEFAULT_EQUIPPED_COSMETICS: EquippedCosmetics = {
	piece_skin: "piece_classic",
	background: "background_classic",
	music: "music_classic",
	sfx: "sfx_classic",
	chess_piece: "chess_piece_classic",
	chess_board: "chess_board_slate",
	sea_skin: "sea_skin_navy",
	card_skin: "card_skin_classic",
	sudoku_theme: "sudoku_theme_wood",
	mahjong_theme: "mahjong_theme_jade",
	checkers_skin: "checkers_skin_classic",
	backgammon_skin: "backgammon_skin_classic",
};

export const FREE_SHOP_ITEM_IDS = Object.values(DEFAULT_EQUIPPED_COSMETICS);

const BASE_SHOP_ITEMS: ShopItem[] = [
	// EXTRA GAMES
	{ id: "chess_piece_classic", category: "chess_piece", title: "Classic", description: "Standard chess pieces.", price: 0, accent: "#C4B5FD", previewColors: ["#FFF", "#000"] },
	{ id: "chess_piece_royal", category: "chess_piece", title: "Royal", description: "Ornate pieces fit for a king.", price: 500, accent: "#C4B5FD", previewColors: ["#FDE047", "#000"] },
	{ id: "chess_piece_club", category: "chess_piece", title: "Club", description: "Heavy tournament style pieces.", price: 800, accent: "#C4B5FD", previewColors: ["#D1D5DB", "#1F2937"] },
	{ id: "chess_piece_neon", category: "chess_piece", title: "Neon", description: "Glowing cyan and deep violet pieces.", price: 650, accent: "#C4B5FD", previewColors: ["#67E8F9", "#581C87"] },
	{ id: "chess_piece_ember", category: "chess_piece", title: "Ember", description: "Warm cream pieces against deep ember red.", price: 700, accent: "#C4B5FD", previewColors: ["#FED7AA", "#7F1D1D"] },
	{ id: "chess_piece_frost", category: "chess_piece", title: "Frost", description: "Icy white pieces against midnight blue.", price: 850, accent: "#C4B5FD", previewColors: ["#E0F2FE", "#1E3A8A"] },
	
	{ id: "chess_board_slate", category: "chess_board", title: "Classic", description: "Classic light and dark tiles.", price: 0, accent: "#8B5CF6", previewColors: ["#E2E8F0", "#475569"] },
	{ id: "chess_board_violet", category: "chess_board", title: "Violet", description: "Deep purple and lavender tiles.", price: 300, accent: "#8B5CF6", previewColors: ["#C4B5FD", "#7C3AED"] },
	{ id: "chess_board_walnut", category: "chess_board", title: "Wood", description: "Warm wood-toned tiles.", price: 600, accent: "#8B5CF6", previewColors: ["#FDE68A", "#92400E"] },
	{ id: "chess_board_emerald", category: "chess_board", title: "Emerald", description: "Tournament green and cream tiles.", price: 450, accent: "#8B5CF6", previewColors: ["#EEEED2", "#769656"] },
	{ id: "chess_board_ice", category: "chess_board", title: "Ice", description: "Cool frosted blue tiles.", price: 550, accent: "#8B5CF6", previewColors: ["#DEEAF6", "#5B8DB8"] },
	{ id: "chess_board_candy", category: "chess_board", title: "Candy", description: "Sweet pink and blush tiles.", price: 700, accent: "#8B5CF6", previewColors: ["#FCE7F3", "#D9619A"] },

	{ id: "sea_skin_navy", category: "sea_skin", title: "Navy Sea", description: "Standard tactical blue radar grid.", price: 0, accent: "#38BDF8", previewColors: ["#1E3A8A"] },
	{ id: "sea_skin_paper", category: "sea_skin", title: "Paper Sea", description: "Hand-drawn on crumpled notepad paper.", price: 400, accent: "#38BDF8", previewColors: ["#F8FAFC"] },
	{ id: "sea_skin_sonar", category: "sea_skin", title: "Sonar", description: "Green phosphor radar screen.", price: 500, accent: "#38BDF8", previewColors: ["#022C22"] },
	{ id: "sea_skin_sunset", category: "sea_skin", title: "Sunset Sea", description: "Warm dusk water with an amber grid.", price: 550, accent: "#38BDF8", previewColors: ["#431407"] },
	{ id: "sea_skin_blueprint", category: "sea_skin", title: "Blueprint", description: "Technical drawing on bright blueprint blue.", price: 650, accent: "#38BDF8", previewColors: ["#1D4ED8"] },

	{ id: "card_skin_classic", category: "card_skin", title: "Classic Cards", description: "Royal blue backs with a diamond lattice.", price: 0, accent: "#F97316", previewColors: ["#FFF"] },
	{ id: "card_skin_casino", category: "card_skin", title: "Casino Cards", description: "Red backs with gold scrolls and a casino chip.", price: 750, accent: "#F97316", previewColors: ["#DC2626", "#FACC15"] },
	{ id: "card_skin_midnight", category: "card_skin", title: "Midnight Cards", description: "Night sky backs with a crescent moon.", price: 700, accent: "#F97316", previewColors: ["#111827", "#6366F1"] },
	{ id: "card_skin_forest", category: "card_skin", title: "Forest Cards", description: "Deep green backs with an old oak.", price: 800, accent: "#F97316", previewColors: ["#14532D", "#86EFAC"] },
	{ id: "card_skin_sakura", category: "card_skin", title: "Sakura Cards", description: "Pink backs with branches in blossom.", price: 900, accent: "#F97316", previewColors: ["#BE185D", "#FBCFE8"] },

	{ id: "sudoku_theme_wood", category: "sudoku_theme", title: "Pixel Wood", description: "Warm wood-toned pixel board.", price: 0, accent: "#A3E635", previewColors: ["#FEF3C7"] },
	{ id: "sudoku_theme_night", category: "sudoku_theme", title: "Night Mode", description: "Dark sleek neon mode.", price: 300, accent: "#A3E635", previewColors: ["#111827"] },
	{ id: "sudoku_theme_mint", category: "sudoku_theme", title: "Mint Garden", description: "Fresh light green board.", price: 350, accent: "#A3E635", previewColors: ["#BBF7D0"] },
	{ id: "sudoku_theme_ocean", category: "sudoku_theme", title: "Ocean Breeze", description: "Light blue board with deep blue lines.", price: 450, accent: "#A3E635", previewColors: ["#BAE6FD"] },
	{ id: "sudoku_theme_neon", category: "sudoku_theme", title: "Neon Grid", description: "Dark board with glowing cyan lines.", price: 550, accent: "#A3E635", previewColors: ["#050816"] },

	{ id: "mahjong_theme_jade", category: "mahjong_theme", title: "Jade Tiles", description: "Traditional green backed jade tiles.", price: 0, accent: "#2DD4BF", previewColors: ["#34D399"] },
	{ id: "mahjong_theme_ivory", category: "mahjong_theme", title: "Cream Tiles", description: "Clean cream tiles with red symbols.", price: 500, accent: "#2DD4BF", previewColors: ["#FDF8F6"] },
	{ id: "mahjong_theme_onyx", category: "mahjong_theme", title: "Night Tiles", description: "Dark tiles with gold symbols.", price: 600, accent: "#2DD4BF", previewColors: ["#1F2937"] },
	{ id: "mahjong_theme_ruby", category: "mahjong_theme", title: "Ruby Tiles", description: "Pale tiles carved in ruby red.", price: 650, accent: "#2DD4BF", previewColors: ["#FEF2F2"] },
	{ id: "mahjong_theme_sakura", category: "mahjong_theme", title: "Sakura Tiles", description: "Blossom pink tiles on a plum table.", price: 750, accent: "#2DD4BF", previewColors: ["#FDF2F8"] },

	{ id: "checkers_skin_classic", category: "checkers_skin", title: "Wood", description: "Wood-toned tiles with cream and black chips.", price: 0, accent: "#FACC15", previewColors: ["#E8D2A6", "#8B5A2B"] },
	{ id: "checkers_skin_marble", category: "checkers_skin", title: "Stone Hall", description: "Cool gray tiles with white and slate chips.", price: 450, accent: "#FACC15", previewColors: ["#F1F5F9", "#64748B"] },
	{ id: "checkers_skin_tournament", category: "checkers_skin", title: "Tournament Green", description: "The green and cream of a club table.", price: 550, accent: "#FACC15", previewColors: ["#EEEED2", "#769656"] },
	{ id: "checkers_skin_candy", category: "checkers_skin", title: "Candy Shop", description: "Pink squares with sugar and berry pieces.", price: 650, accent: "#FACC15", previewColors: ["#FCE7F3", "#DB2777"] },
	{ id: "checkers_skin_neon", category: "checkers_skin", title: "Neon Night", description: "A dark board with glowing cyan and pink pieces.", price: 820, accent: "#FACC15", previewColors: ["#1E1B4B", "#0F172A"] },
	{ id: "checkers_skin_gold", category: "checkers_skin", title: "Royal Gold", description: "Gold and onyx for players who never lose.", price: 1500, accent: "#FACC15", previewColors: ["#FEF3C7", "#92400E"] },

	{ id: "backgammon_skin_classic", category: "backgammon_skin", title: "Walnut Board", description: "Dark walnut with cream and sienna points, ivory and ebony checkers.", price: 0, accent: "#E0A96D", previewColors: ["#E8D2A6", "#A0522D"] },
	{ id: "backgammon_skin_stone", category: "backgammon_skin", title: "Granite Court", description: "A cool slate field with pale points and pearl and slate checkers.", price: 450, accent: "#E0A96D", previewColors: ["#F1F5F9", "#94A3B8"] },
	{ id: "backgammon_skin_felt", category: "backgammon_skin", title: "Casino Felt", description: "Green felt with cream and red points, like a casino table.", price: 550, accent: "#E0A96D", previewColors: ["#F5E6B8", "#B91C1C"] },
	{ id: "backgammon_skin_midnight", category: "backgammon_skin", title: "Midnight Club", description: "A deep indigo board with starlit points.", price: 650, accent: "#E0A96D", previewColors: ["#A5B4FC", "#4338CA"] },
	{ id: "backgammon_skin_neon", category: "backgammon_skin", title: "Neon Arcade", description: "A dark board with glowing cyan and pink checkers.", price: 820, accent: "#E0A96D", previewColors: ["#155E75", "#86198F"] },
	{ id: "backgammon_skin_gold", category: "backgammon_skin", title: "Golden Court", description: "Gold and onyx for players who never lose.", price: 1500, accent: "#E0A96D", previewColors: ["#FDE68A", "#B45309"] },

	// More Games, wave 2
	{ id: "chess_piece_marble", category: "chess_piece", title: "Moonlight", description: "Bright white pieces against deep night ones.", price: 600, accent: "#C4B5FD", previewColors: ["#F8FAFC", "#0F172A"] },
	{ id: "chess_piece_jade", category: "chess_piece", title: "Jade Army", description: "Pale jade against deep green.", price: 700, accent: "#C4B5FD", previewColors: ["#A7F3D0", "#064E3B"] },
	{ id: "chess_piece_sunset", category: "chess_piece", title: "Sunset Duel", description: "Peach and plum, like the sky at dusk.", price: 750, accent: "#C4B5FD", previewColors: ["#FDBA74", "#581C87"] },
	{ id: "chess_piece_toxic", category: "chess_piece", title: "Toxic", description: "Acid green against black, heavy pieces.", price: 820, accent: "#C4B5FD", previewColors: ["#A3E635", "#0A0A0A"] },
	{ id: "chess_piece_gold", category: "chess_piece", title: "Gold and Silver", description: "A royal set in gold and polished silver.", price: 1500, accent: "#C4B5FD", previewColors: ["#FACC15", "#94A3B8"] },
	{ id: "chess_piece_pixel", category: "chess_piece", title: "Pixel Classic", description: "Chunky pixel-art pieces in white and deep indigo.", price: 600, accent: "#C4B5FD", previewColors: ["#F8FAFC", "#312E81"] },
	{ id: "chess_piece_pixel_neon", category: "chess_piece", title: "Pixel Neon", description: "Pixel-art pieces in arcade cyan and magenta.", price: 800, accent: "#C4B5FD", previewColors: ["#67E8F9", "#C026D3"] },
	{ id: "chess_piece_pixel_gold", category: "chess_piece", title: "Pixel Royale", description: "Pixel-art pieces in gold and copper.", price: 1200, accent: "#C4B5FD", previewColors: ["#FDE047", "#9A3412"] },
	{ id: "chess_board_coral", category: "chess_board", title: "Coral Reef", description: "Sand and coral squares.", price: 400, accent: "#8B5CF6", previewColors: ["#FFE4D6", "#F97362"] },
	{ id: "chess_board_midnight", category: "chess_board", title: "Midnight", description: "Deep navy with soft starlight squares.", price: 650, accent: "#8B5CF6", previewColors: ["#A5B4FC", "#1E1B4B"] },
	{ id: "chess_board_sand", category: "chess_board", title: "Desert Sand", description: "Warm sand and terracotta.", price: 500, accent: "#8B5CF6", previewColors: ["#FDE68A", "#B45309"] },
	{ id: "chess_board_mono", category: "chess_board", title: "Monochrome", description: "Plain black and white, nothing else.", price: 800, accent: "#8B5CF6", previewColors: ["#F5F5F5", "#262626"] },
	{ id: "chess_board_royal", category: "chess_board", title: "Royal Velvet", description: "Purple velvet and gold squares.", price: 1450, accent: "#8B5CF6", previewColors: ["#FDE68A", "#6B21A8"] },
	// pixel skins: the squares, chips and points are drawn like blocks of the puzzle
	{ id: "chess_board_pixel_arcade", category: "chess_board", title: "Pixel Arcade", description: "Light and dark pixel tiles with a block bevel.", price: 500, accent: "#8B5CF6", previewColors: ["#E2E8F0", "#475569"] },
	{ id: "chess_board_pixel_wood", category: "chess_board", title: "Pixel Wood", description: "Warm wood-toned pixel tiles.", price: 700, accent: "#8B5CF6", previewColors: ["#FDE68A", "#92400E"] },
	{ id: "chess_board_pixel_neon", category: "chess_board", title: "Pixel Neon", description: "Cyan and violet arcade tiles.", price: 1000, accent: "#8B5CF6", previewColors: ["#A5F3FC", "#7E22CE"] },
	{ id: "checkers_skin_pixel_wood", category: "checkers_skin", title: "Pixel Wood", description: "Pixel tiles and chips in wood tones.", price: 600, accent: "#FACC15", previewColors: ["#E8D2A6", "#8B5A2B"] },
	{ id: "checkers_skin_pixel_neon", category: "checkers_skin", title: "Pixel Neon", description: "A dark pixel board with glowing cyan and pink chips.", price: 800, accent: "#FACC15", previewColors: ["#1E1B4B", "#0F172A"] },
	{ id: "checkers_skin_pixel_gold", category: "checkers_skin", title: "Pixel Gold", description: "Gold and onyx pixel chips.", price: 1200, accent: "#FACC15", previewColors: ["#FEF3C7", "#92400E"] },
	{ id: "backgammon_skin_pixel_wood", category: "backgammon_skin", title: "Pixel Walnut", description: "Stepped pixel points on a walnut board.", price: 600, accent: "#E0A96D", previewColors: ["#E8D2A6", "#A0522D"] },
	{ id: "backgammon_skin_pixel_neon", category: "backgammon_skin", title: "Pixel Neon", description: "Dark pixel board, glowing cyan and pink chips.", price: 800, accent: "#E0A96D", previewColors: ["#155E75", "#86198F"] },
	{ id: "backgammon_skin_pixel_gold", category: "backgammon_skin", title: "Pixel Gold", description: "Gold and onyx pixel board.", price: 1200, accent: "#E0A96D", previewColors: ["#FDE68A", "#B45309"] },
	{ id: "sea_skin_arctic", category: "sea_skin", title: "Arctic Sea", description: "Ice floes and cold blue water.", price: 450, accent: "#38BDF8", previewColors: ["#E0F2FE"] },
	{ id: "sea_skin_toxic", category: "sea_skin", title: "Toxic Bay", description: "Green glowing water of a strange bay.", price: 600, accent: "#38BDF8", previewColors: ["#1A2E05"] },
	{ id: "sea_skin_night", category: "sea_skin", title: "Night Raid", description: "A dark sea under a violet sky.", price: 750, accent: "#38BDF8", previewColors: ["#1E1B4B"] },
	{ id: "sea_skin_gold", category: "sea_skin", title: "Treasure Map", description: "An old map with gold ink.", price: 1500, accent: "#38BDF8", previewColors: ["#FEF3C7"] },
	{ id: "card_skin_ocean", category: "card_skin", title: "Ocean Cards", description: "Teal backs with waves and a seashell.", price: 600, accent: "#F97316", previewColors: ["#0E7490", "#67E8F9"] },
	{ id: "card_skin_noir", category: "card_skin", title: "Noir Cards", description: "Black and silver backs with a big spade.", price: 700, accent: "#F97316", previewColors: ["#0A0A0A", "#D4D4D8"] },
	{ id: "card_skin_sunset", category: "card_skin", title: "Sunset Cards", description: "A warm sun over the hills.", price: 800, accent: "#F97316", previewColors: ["#C2410C", "#FDBA74"] },
	{ id: "card_skin_royal", category: "card_skin", title: "Royal Deck", description: "Purple and gold with a king's crown.", price: 1450, accent: "#F97316", previewColors: ["#6B21A8", "#FACC15"] },
	{ id: "mahjong_theme_ocean", category: "mahjong_theme", title: "Ocean Tiles", description: "Pale blue tiles on a deep sea table.", price: 550, accent: "#2DD4BF", previewColors: ["#EFF6FF"] },
	{ id: "mahjong_theme_bamboo", category: "mahjong_theme", title: "Bamboo", description: "Green bamboo tiles with brown ink.", price: 650, accent: "#2DD4BF", previewColors: ["#ECFCCB"] },
	{ id: "mahjong_theme_neon", category: "mahjong_theme", title: "Neon Tiles", description: "Dark tiles with glowing symbols.", price: 850, accent: "#2DD4BF", previewColors: ["#111827"] },
	{ id: "mahjong_theme_gold", category: "mahjong_theme", title: "Golden Palace", description: "Gold tiles from an emperor's palace.", price: 1500, accent: "#2DD4BF", previewColors: ["#FEF3C7"] },

	// ORIGINAL BLOCKERINO
	{
		id: "piece_classic",
		category: "piece_skin",
		title: "Classic Pixels",
		description: "Original bright blockerino pieces.",
		price: 0,
		accent: "#F0AF0C",
		previewColors: ["#E38F10", "#BA1326", "#109E28", "#1438B8"],
	},
	{
		id: "piece_minecraft",
		category: "piece_skin",
		title: "Mine Blocks",
		description: "Grass, dirt, stone and gem colors with chunky cube edges.",
		price: 120,
		accent: "#5DBB3F",
		previewColors: ["#6BBF45", "#8A5A2B", "#808080", "#2CCED2"],
	},
	{
		id: "piece_crystal",
		category: "piece_skin",
		title: "Crystal Gems",
		description: "Sharp glossy blocks with cold jewel tones.",
		price: 220,
		accent: "#7DEBFF",
		previewColors: ["#7DEBFF", "#C77DFF", "#FF7DDD", "#8DFFB2"],
	},
	{
		id: "piece_lava",
		category: "piece_skin",
		title: "Lava Forge",
		description: "Hot magma palette with darker forged edges.",
		price: 320,
		accent: "#FF6B1A",
		previewColors: ["#FFB000", "#FF4D00", "#8B1E00", "#3A0B00"],
	},
	{
		id: "piece_circuit",
		category: "piece_skin",
		title: "Circuit Tiles",
		description: "Clean tech blocks with electric green and cyan traces.",
		price: 420,
		accent: "#00FF9D",
		previewColors: ["#00FF9D", "#00D4FF", "#4D5BFF", "#D5FF3F"],
	},
	{
		id: "background_classic",
		category: "background",
		title: "Classic Night",
		description: "The original dark animated gradient.",
		price: 0,
		accent: "#F0AF0C",
		previewColors: ["#0A0A14", "#140A1E", "#1E0A14"],
		gradient: ["rgb(10, 10, 20)", "rgb(20, 10, 30)", "rgb(30, 10, 20)"],
		scene: "classic",
	},
	{
		id: "background_ender",
		category: "background",
		title: "Void Depths",
		description: "Deep violet caves with a green shimmer.",
		price: 160,
		accent: "#6BFFB8",
		previewColors: ["#090716", "#251047", "#0E3D37"],
		gradient: ["rgb(9, 7, 22)", "rgb(37, 16, 71)", "rgb(14, 61, 55)"],
		scene: "ender",
	},
	{
		id: "background_sunset",
		category: "background",
		title: "Sunset Grid",
		description: "Warm arcade sunset without washing out the board.",
		price: 240,
		accent: "#FFD166",
		previewColors: ["#231942", "#FF6B6B", "#FFD166"],
		gradient: ["rgb(35, 25, 66)", "rgb(255, 107, 107)", "rgb(255, 209, 102)"],
		scene: "sunset",
	},
	{
		id: "background_ice",
		category: "background",
		title: "Ice Cave",
		description: "Cold blues and glassy shadows.",
		price: 300,
		accent: "#90E0EF",
		previewColors: ["#061A2D", "#0A4D68", "#90E0EF"],
		gradient: ["rgb(6, 26, 45)", "rgb(10, 77, 104)", "rgb(144, 224, 239)"],
		scene: "ice",
	},
	{
		id: "background_cyber",
		category: "background",
		title: "Cyber Alley",
		description: "Dark city neon with cyan and pink motion.",
		price: 380,
		accent: "#FF2BD6",
		previewColors: ["#050816", "#00D4FF", "#FF2BD6"],
		gradient: ["rgb(5, 8, 22)", "rgb(0, 85, 132)", "rgb(86, 14, 96)"],
		scene: "cyber",
	},
	{
		id: "music_classic",
		category: "music",
		title: "Classic Loop",
		description: "The original background mix.",
		price: 0,
		accent: "#F0AF0C",
		previewColors: ["#F0AF0C", "#FFFFFF", "#777777"],
	},
	{
		id: "music_lofi",
		category: "music",
		title: "Lo-fi Builder",
		description: "Softer mix preset for longer solo runs.",
		price: 140,
		accent: "#BDE0FE",
		previewColors: ["#BDE0FE", "#FFC8DD", "#A2D2FF"],
	},
	{
		id: "music_arcade",
		category: "music",
		title: "Arcade Rush",
		description: "A brighter, louder arcade-style mix preset.",
		price: 220,
		accent: "#FF006E",
		previewColors: ["#FF006E", "#FBFF12", "#3A86FF"],
	},
	{
		id: "music_cave",
		category: "music",
		title: "Cave Echoes",
		description: "A darker mix preset for mining-style themes.",
		price: 280,
		accent: "#8D99AE",
		previewColors: ["#2B2D42", "#8D99AE", "#EDF2F4"],
	},
	{
		id: "music_space",
		category: "music",
		title: "Space Drift",
		description: "A quieter floating mix preset.",
		price: 360,
		accent: "#9D4EDD",
		previewColors: ["#10002B", "#5A189A", "#E0AAFF"],
	},
	{
		id: "sfx_classic",
		category: "sfx",
		title: "Classic Clicks",
		description: "The original placement, combo and menu sounds.",
		price: 0,
		accent: "#F0AF0C",
		previewColors: ["#F0AF0C", "#FFFFFF", "#777777"],
	},
	{
		id: "sfx_wood",
		category: "sfx",
		title: "Wooden Blocks",
		description: "Chunkier placement emphasis for blocky skins.",
		price: 140,
		accent: "#B08968",
		previewColors: ["#7F5539", "#B08968", "#E6CCB2"],
	},
	{
		id: "music_classic",
		category: "music",
		title: "Classic Loop",
		description: "The original background mix.",
		price: 0,
		accent: "#F0AF0C",
		previewColors: ["#F0AF0C", "#FFFFFF", "#777777"],
	},
	{
		id: "music_lofi",
		category: "music",
		title: "Lo-fi Builder",
		description: "Softer mix preset for longer solo runs.",
		price: 140,
		accent: "#BDE0FE",
		previewColors: ["#BDE0FE", "#FFC8DD", "#A2D2FF"],
	},
	{
		id: "music_arcade",
		category: "music",
		title: "Arcade Rush",
		description: "A brighter, louder arcade-style mix preset.",
		price: 220,
		accent: "#FF006E",
		previewColors: ["#FF006E", "#FBFF12", "#3A86FF"],
	},
	{
		id: "music_cave",
		category: "music",
		title: "Cave Echoes",
		description: "A darker mix preset for mining-style themes.",
		price: 280,
		accent: "#8D99AE",
		previewColors: ["#2B2D42", "#8D99AE", "#EDF2F4"],
	},
	{
		id: "music_space",
		category: "music",
		title: "Space Drift",
		description: "A quieter floating mix preset.",
		price: 360,
		accent: "#9D4EDD",
		previewColors: ["#10002B", "#5A189A", "#E0AAFF"],
	},
	{
		id: "sfx_classic",
		category: "sfx",
		title: "Classic Clicks",
		description: "The original placement, combo and menu sounds.",
		price: 0,
		accent: "#F0AF0C",
		previewColors: ["#F0AF0C", "#FFFFFF", "#777777"],
	},
	{
		id: "sfx_wood",
		category: "sfx",
		title: "Wooden Blocks",
		description: "Chunkier placement emphasis for blocky skins.",
		price: 140,
		accent: "#B08968",
		previewColors: ["#7F5539", "#B08968", "#E6CCB2"],
	},
	{
		id: "sfx_glass",
		category: "sfx",
		title: "Glass Pops",
		description: "Brighter feedback for clears and combos.",
		price: 220,
		accent: "#A9DEF9",
		previewColors: ["#A9DEF9", "#E4C1F9", "#FCF6BD"],
	},
	{
		id: "sfx_retro",
		category: "sfx",
		title: "Retro Beeps",
		description: "Sharper arcade event mapping.",
		price: 300,
		accent: "#06D6A0",
		previewColors: ["#06D6A0", "#FFD166", "#EF476F"],
	},
	{
		id: "sfx_metal",
		category: "sfx",
		title: "Metal Clanks",
		description: "Heavier feedback for intense runs.",
		price: 380,
		accent: "#ADB5BD",
		previewColors: ["#343A40", "#ADB5BD", "#F8F9FA"],
	},
	// Season podium rewards: never sold, granted by close_season() through the reward claim.
	{
		id: "background_season_gold",
		category: "background",
		title: "Season Champion",
		description: "Golden throne room for the season's number one.",
		price: 0,
		accent: "#FFD700",
		previewColors: ["#2A1B02", "#7A5408", "#FFD700"],
		gradient: ["rgb(42, 27, 2)", "rgb(122, 84, 8)", "rgb(255, 215, 0)"],
		scene: "sunset",
		secret: true,
	},
	{
		id: "background_season_silver",
		category: "background",
		title: "Season Runner-up",
		description: "Polished silver sky for the season's second place.",
		price: 0,
		accent: "#D7DEE8",
		previewColors: ["#0F172A", "#475569", "#D7DEE8"],
		gradient: ["rgb(15, 23, 42)", "rgb(71, 85, 105)", "rgb(215, 222, 232)"],
		scene: "ice",
		secret: true,
	},
	{
		id: "background_season_bronze",
		category: "background",
		title: "Season Podium",
		description: "Warm bronze glow for the season's third place.",
		price: 0,
		accent: "#E0924F",
		previewColors: ["#1F0F05", "#7C4A1E", "#E0924F"],
		gradient: ["rgb(31, 15, 5)", "rgb(124, 74, 30)", "rgb(224, 146, 79)"],
		scene: "ender",
		secret: true,
	},
];

const EXTRA_PIECE_SKINS: ShopItem[] = [
	["piece_minecraft_moss", "Moss Mine", "Soft green mine-style blocks.", 180, "#7AC74F", ["#4D8B31", "#6BBF45", "#A7C957"]],
	["piece_minecraft_deepslate", "Slate Cubes", "Dense stone blocks with muted gems.", 210, "#6C757D", ["#2F3437", "#495057", "#2CCED2"]],
	["piece_minecraft_gold", "Gold Mine", "Chunky ore colors with warm edges.", 240, "#FFD166", ["#D4A017", "#B08968", "#6BBF45"]],
	["piece_minecraft_nether", "Inferno Blocks", "Dark red mine blocks for intense runs.", 270, "#C1121F", ["#3A0B00", "#8B1E00", "#FF4D00"]],
	["piece_minecraft_prismarine", "Sea Glass", "Aquatic cube colors with gem highlights.", 300, "#48CAE4", ["#006D77", "#48CAE4", "#90BE6D"]],
	["piece_crystal_aqua", "Aqua Crystal", "Clean blue crystal refraction.", 260, "#7DEBFF", ["#7DEBFF", "#A2D2FF", "#BDE0FE"]],
	["piece_crystal_amethyst", "Amethyst Crystal", "Purple gemstone blocks with soft glow.", 300, "#C77DFF", ["#5A189A", "#9D4EDD", "#E0AAFF"]],
	["piece_crystal_rose", "Rose Crystal", "Pink crystal set with bright highlights.", 320, "#FF7DDD", ["#FF7DDD", "#FFC8DD", "#FFFFFF"]],
	["piece_crystal_emerald", "Emerald Crystal", "Green gem blocks for clean clears.", 340, "#8DFFB2", ["#00FF9D", "#8DFFB2", "#D5FF3F"]],
	["piece_crystal_sun", "Sun Crystal", "Yellow-white crystals with high contrast.", 360, "#FFF599", ["#FFF599", "#FFD166", "#FFFFFF"]],
	["piece_lava_obsidian", "Obsidian Forge", "Black-hot lava blocks with glowing seams.", 300, "#FF4D00", ["#1A0500", "#8B1E00", "#FF4D00"]],
	["piece_lava_solar", "Solar Forge", "Bright sun-fired lava palette.", 330, "#FFB000", ["#FFB000", "#FF6B1A", "#FFD54A"]],
	["piece_lava_ember", "Ember Forge", "Small ember tones for darker boards.", 360, "#FF6B1A", ["#3A0B00", "#B8320C", "#FF6B1A"]],
	["piece_lava_basalt", "Basalt Forge", "Gray-black stone with molten cores.", 390, "#ADB5BD", ["#343A40", "#8B1E00", "#ADB5BD"]],
	["piece_lava_magma", "Magma Forge", "High heat orange blocks for big combos.", 420, "#FF9500", ["#FF9500", "#FF4D00", "#FFD54A"]],
	["piece_circuit_matrix", "Matrix Circuit", "Green terminal blocks with thin traces.", 320, "#00FF9D", ["#003B2F", "#00FF9D", "#D5FF3F"]],
	["piece_circuit_neon", "Neon Circuit", "Cyan and magenta tech blocks.", 350, "#00D4FF", ["#00D4FF", "#FF2BD6", "#4D5BFF"]],
	["piece_circuit_plasma", "Plasma Circuit", "Bright electric blocks for fast modes.", 380, "#4D5BFF", ["#4D5BFF", "#00D4FF", "#D5FF3F"]],
	["piece_circuit_terminal", "Terminal Circuit", "Low-glow hacker terminal colors.", 410, "#06D6A0", ["#081C15", "#06D6A0", "#00FF9D"]],
	["piece_circuit_candy", "Candy Circuit", "Playful pink-blue circuitry.", 440, "#FFC8DD", ["#FFC8DD", "#A2D2FF", "#FF2BD6"]],
	["piece_paper_cut", "Paper Cuts", "Flat paper pieces with inked edges.", 460, "#FDE68A", ["#FDE68A", "#FFFFFF", "#111827"]],
	["piece_ocean_shell", "Ocean Shells", "Teal and coral shell-inspired pieces.", 480, "#2DD4BF", ["#0F766E", "#2DD4BF", "#FB7185"]],
	["piece_monochrome", "Monochrome", "High contrast black, white and gray blocks.", 500, "#E5E7EB", ["#111827", "#6B7280", "#F8FAFC"]],
	["piece_candy_pop", "Candy Pop", "Bright candy blocks with playful contrast.", 520, "#F9A8D4", ["#F9A8D4", "#FDE047", "#38BDF8"]],
	["piece_shadow_gold", "Shadow Gold", "Dark pieces with restrained gold highlights.", 540, "#FACC15", ["#020617", "#854D0E", "#FACC15"]],
	["piece_forest_mushroom", "Forest Caps", "Earthy green and red forest pieces.", 560, "#A3E635", ["#365314", "#A3E635", "#DC2626"]],
	["piece_aurora_glass", "Aurora Glass", "Translucent aurora-like color chips.", 580, "#A78BFA", ["#22D3EE", "#A78BFA", "#4ADE80"]],
	["piece_neon_fruit", "Neon Fruit", "Fruit-bright pieces with saturated edges.", 600, "#FB7185", ["#FB7185", "#FACC15", "#4ADE80"]],
	["piece_ink_stamp", "Ink Stamps", "Stamped ink colors with off-white blocks.", 620, "#111827", ["#111827", "#E5E7EB", "#EF4444"]],
	["piece_cosmic_ore", "Cosmic Ore", "Meteor-like pieces with cold metal shine.", 640, "#93C5FD", ["#0F172A", "#93C5FD", "#C4B5FD"]],
].map(([id, title, description, price, accent, previewColors]) => ({
	id: id as string,
	category: "piece_skin" as const,
	title: title as string,
	description: description as string,
	price: price as number,
	accent: accent as string,
	previewColors: previewColors as string[],
}));

const EXTRA_PIECE_SKINS_WAVE_2: ShopItem[] = [
	["piece_moonstone", "Moonstone", "Pale moonlit blocks with cool stone edges.", 660, "#C4B5FD", ["#111827", "#C4B5FD", "#E0F2FE"]],
	["piece_jade_tile", "Jade Tiles", "Green jade blocks with darker carved sides.", 680, "#34D399", ["#064E3B", "#34D399", "#A7F3D0"]],
	["piece_ruby_cut", "Ruby Cut", "Deep red gemstone pieces with bright facets.", 700, "#FB7185", ["#450A0A", "#DC2626", "#FB7185"]],
	["piece_sapphire_cut", "Sapphire Cut", "Blue gemstone pieces with icy highlights.", 720, "#60A5FA", ["#0F172A", "#2563EB", "#93C5FD"]],
	["piece_topaz_tile", "Topaz Tiles", "Golden-orange pieces with polished edges.", 740, "#FBBF24", ["#451A03", "#D97706", "#FBBF24"]],
	["piece_ghost_ink", "Ghost Ink", "Washed ink blocks with pale spectral tones.", 760, "#E5E7EB", ["#111827", "#64748B", "#E5E7EB"]],
	["piece_radioactive", "Radioactive", "Toxic green pieces with dark warning contrast.", 780, "#A3E635", ["#1A2E05", "#65A30D", "#D9F99D"]],
	["piece_storm_cloud", "Storm Cloud", "Gray-blue blocks with lightning-like accents.", 800, "#BAE6FD", ["#0F172A", "#475569", "#BAE6FD"]],
	["piece_pearl_shell", "Pearl Shell", "Pearl and shell tones for soft boards.", 820, "#FBCFE8", ["#831843", "#FBCFE8", "#E0F2FE"]],
	["piece_arcade_gum", "Arcade Gum", "Bubblegum arcade colors with high contrast.", 840, "#F472B6", ["#831843", "#F472B6", "#22D3EE"]],
	["piece_desert_clay", "Desert Clay", "Clay and sand blocks with sunset warmth.", 860, "#FDBA74", ["#431407", "#B45309", "#FDBA74"]],
	["piece_night_market", "Night Market", "Lantern colors over dark market shadows.", 880, "#FACC15", ["#111827", "#BE123C", "#FACC15"]],
	["piece_laser_grid", "Laser Grid", "Hard neon blocks with laser-line colors.", 900, "#22D3EE", ["#020617", "#22D3EE", "#EF4444"]],
	["piece_snow_mint", "Snow Mint", "Fresh mint and snow blocks for calmer play.", 1400, "#A7F3D0", ["#064E3B", "#A7F3D0", "#FFFFFF"]],
	["piece_copper_wire", "Copper Wire", "Copper and teal pieces with techy contrast.", 1450, "#F97316", ["#1C0A00", "#F97316", "#14B8A6"]],
	["piece_royal_velvet", "Royal Velvet", "Rich purple velvet with gold highlights.", 1500, "#C084FC", ["#2E1065", "#7E22CE", "#FDE047"]],
	["piece_magma_ice", "Magma Ice", "Hot-cold contrast for dramatic combos.", 1550, "#38BDF8", ["#7F1D1D", "#F97316", "#38BDF8"]],
	["piece_lime_shadow", "Lime Shadow", "Lime blocks over a near-black base.", 1600, "#BEF264", ["#020617", "#3F6212", "#BEF264"]],
	["piece_peach_soda", "Peach Soda", "Peach and fizz tones with candy highlights.", 1650, "#FDBA74", ["#7C2D12", "#FDBA74", "#F9A8D4"]],
	["piece_void_pearl", "Void Pearl", "Pearl shine floating over void-dark blocks.", 1700, "#DDD6FE", ["#030014", "#6D28D9", "#DDD6FE"]],
].map(([id, title, description, price, accent, previewColors]) => ({
	id: id as string,
	category: "piece_skin" as const,
	title: title as string,
	description: description as string,
	price: price as number,
	accent: accent as string,
	previewColors: previewColors as string[],
}));

const EXTRA_BACKGROUNDS: ShopItem[] = [
	["background_aurora", "Aurora Vault", "Green-blue night sky without block clutter.", 180, "#6BFFB8", ["#020617", "#064E3B", "#38BDF8"], ["rgb(2, 6, 23)", "rgb(6, 78, 59)", "rgb(56, 189, 248)"], "ender"],
	["background_midnight", "Midnight Glass", "Clean blue-black depth for focused play.", 200, "#93C5FD", ["#020617", "#0F172A", "#1D4ED8"], ["rgb(2, 6, 23)", "rgb(15, 23, 42)", "rgb(29, 78, 216)"], "ice"],
	["background_volcano", "Volcano Core", "Dark heat with a restrained red pulse.", 220, "#F97316", ["#180403", "#7F1D1D", "#F97316"], ["rgb(24, 4, 3)", "rgb(127, 29, 29)", "rgb(249, 115, 22)"], "sunset"],
	["background_mint", "Mint Grid", "Soft mint shadows for calmer sessions.", 240, "#5EEAD4", ["#042F2E", "#0F766E", "#5EEAD4"], ["rgb(4, 47, 46)", "rgb(15, 118, 110)", "rgb(94, 234, 212)"], "ice"],
	["background_plum", "Plum Signal", "Purple signal bands with deep contrast.", 260, "#C084FC", ["#12051F", "#581C87", "#C084FC"], ["rgb(18, 5, 31)", "rgb(88, 28, 135)", "rgb(192, 132, 252)"], "ender"],
	["background_copper", "Copper Dusk", "Warm copper sunset with dark edges.", 280, "#FDBA74", ["#1C0A00", "#9A3412", "#FDBA74"], ["rgb(28, 10, 0)", "rgb(154, 52, 18)", "rgb(253, 186, 116)"], "sunset"],
	["background_lagoon", "Deep Lagoon", "Blue lagoon depth with readable boards.", 300, "#22D3EE", ["#02111B", "#164E63", "#22D3EE"], ["rgb(2, 17, 27)", "rgb(22, 78, 99)", "rgb(34, 211, 238)"], "ice"],
	["background_ruby", "Ruby Reactor", "Dark red reactor light without flying pieces.", 320, "#FB7185", ["#1F0508", "#9F1239", "#FB7185"], ["rgb(31, 5, 8)", "rgb(159, 18, 57)", "rgb(251, 113, 133)"], "cyber"],
	["background_terminal", "Terminal Green", "Quiet green console glow.", 340, "#4ADE80", ["#03130A", "#166534", "#4ADE80"], ["rgb(3, 19, 10)", "rgb(22, 101, 52)", "rgb(74, 222, 128)"], "cyber"],
	["background_starlit", "Starlit Blue", "Deep blue layers for night runs.", 360, "#60A5FA", ["#030712", "#1E3A8A", "#60A5FA"], ["rgb(3, 7, 18)", "rgb(30, 58, 138)", "rgb(96, 165, 250)"], "ender"],
	["background_candy", "Candy Pulse", "Pink-blue arcade glow, kept dark enough.", 380, "#F9A8D4", ["#1F1025", "#BE185D", "#67E8F9"], ["rgb(31, 16, 37)", "rgb(190, 24, 93)", "rgb(103, 232, 249)"], "cyber"],
	["background_gold", "Gold Signal", "Low golden signal on black.", 400, "#FACC15", ["#120D02", "#854D0E", "#FACC15"], ["rgb(18, 13, 2)", "rgb(133, 77, 14)", "rgb(250, 204, 21)"], "sunset"],
	["background_frost", "Frost Panel", "Crisp frosted blue panels.", 420, "#BAE6FD", ["#041322", "#0369A1", "#BAE6FD"], ["rgb(4, 19, 34)", "rgb(3, 105, 161)", "rgb(186, 230, 253)"], "ice"],
	["background_void", "Void Bloom", "Near-black purple with small bloom.", 440, "#A78BFA", ["#030014", "#312E81", "#A78BFA"], ["rgb(3, 0, 20)", "rgb(49, 46, 129)", "rgb(167, 139, 250)"], "ender"],
	["background_lime", "Lime Wire", "Sharp lime wireframe glow.", 460, "#A3E635", ["#071105", "#3F6212", "#A3E635"], ["rgb(7, 17, 5)", "rgb(63, 98, 18)", "rgb(163, 230, 53)"], "cyber"],
	["background_rose", "Rose Arcade", "Rose glow with cool shadows.", 480, "#FDA4AF", ["#1E0710", "#BE123C", "#FDA4AF"], ["rgb(30, 7, 16)", "rgb(190, 18, 60)", "rgb(253, 164, 175)"], "sunset"],
	["background_ocean", "Ocean Plate", "Deep ocean gradient with teal light.", 500, "#2DD4BF", ["#02131A", "#0F766E", "#2DD4BF"], ["rgb(2, 19, 26)", "rgb(15, 118, 110)", "rgb(45, 212, 191)"], "ice"],
	["background_ultraviolet", "Ultraviolet", "Dark ultraviolet neon backdrop.", 520, "#D946EF", ["#12051F", "#86198F", "#D946EF"], ["rgb(18, 5, 31)", "rgb(134, 25, 143)", "rgb(217, 70, 239)"], "cyber"],
	["background_solar", "Solar Rail", "Warm rail lights behind the board.", 540, "#FB923C", ["#140800", "#C2410C", "#FB923C"], ["rgb(20, 8, 0)", "rgb(194, 65, 12)", "rgb(251, 146, 60)"], "sunset"],
	["background_quartz", "Quartz Blue", "Pale quartz light on deep blue.", 560, "#C4B5FD", ["#06111F", "#4338CA", "#C4B5FD"], ["rgb(6, 17, 31)", "rgb(67, 56, 202)", "rgb(196, 181, 253)"], "ice"],
	["background_paper_dawn", "Paper Dawn", "Soft dawn tones with a clean paper feel.", 580, "#FDE68A", ["#1C1917", "#FDBA74", "#FDE68A"], ["rgb(28, 25, 23)", "rgb(253, 186, 116)", "rgb(253, 230, 138)"], "sunset"],
	["background_deep_forest", "Deep Forest", "Green forest shadow with a quiet glow.", 600, "#86EFAC", ["#03130A", "#166534", "#86EFAC"], ["rgb(3, 19, 10)", "rgb(22, 101, 52)", "rgb(134, 239, 172)"], "ender"],
	["background_coral_sea", "Coral Sea", "Teal water with coral edge lighting.", 620, "#FB7185", ["#042F2E", "#0F766E", "#FB7185"], ["rgb(4, 47, 46)", "rgb(15, 118, 110)", "rgb(251, 113, 133)"], "ice"],
	["background_mono_lab", "Mono Lab", "Black and silver lab lighting.", 640, "#E5E7EB", ["#020617", "#334155", "#E5E7EB"], ["rgb(2, 6, 23)", "rgb(51, 65, 85)", "rgb(229, 231, 235)"], "cyber"],
	["background_lilac_mist", "Lilac Mist", "Pale lilac haze over deep blue.", 660, "#DDD6FE", ["#111827", "#6366F1", "#DDD6FE"], ["rgb(17, 24, 39)", "rgb(99, 102, 241)", "rgb(221, 214, 254)"], "ender"],
	["background_amber_room", "Amber Room", "Dim amber panels with black corners.", 680, "#F59E0B", ["#120A02", "#92400E", "#F59E0B"], ["rgb(18, 10, 2)", "rgb(146, 64, 14)", "rgb(245, 158, 11)"], "sunset"],
	["background_steel_rain", "Steel Rain", "Cool steel rain with pale highlights.", 700, "#CBD5E1", ["#020617", "#475569", "#CBD5E1"], ["rgb(2, 6, 23)", "rgb(71, 85, 105)", "rgb(203, 213, 225)"], "ice"],
	["background_melon_arcade", "Melon Arcade", "Green and pink arcade colors kept dark.", 720, "#F9A8D4", ["#052E16", "#16A34A", "#F9A8D4"], ["rgb(5, 46, 22)", "rgb(22, 163, 74)", "rgb(249, 168, 212)"], "cyber"],
	["background_blueprint", "Blueprint", "Blueprint blue with thin electric depth.", 740, "#93C5FD", ["#07142A", "#1D4ED8", "#93C5FD"], ["rgb(7, 20, 42)", "rgb(29, 78, 216)", "rgb(147, 197, 253)"], "cyber"],
	["background_crimson_fog", "Crimson Fog", "Dark crimson fog for dramatic runs.", 760, "#FCA5A5", ["#1F0508", "#7F1D1D", "#FCA5A5"], ["rgb(31, 5, 8)", "rgb(127, 29, 29)", "rgb(252, 165, 165)"], "ender"],
].map(([id, title, description, price, accent, previewColors, gradient, scene]) => ({
	id: id as string,
	category: "background" as const,
	title: title as string,
	description: description as string,
	price: price as number,
	accent: accent as string,
	previewColors: previewColors as string[],
	gradient: gradient as [string, string, string],
	scene: scene as BackgroundScene,
}));

const EXTRA_BACKGROUNDS_WAVE_2: ShopItem[] = [
	["background_moonbase", "Moonbase", "Cold moonbase panels behind the board.", 780, "#C4B5FD", ["#020617", "#312E81", "#C4B5FD"], ["rgb(2, 6, 23)", "rgb(49, 46, 129)", "rgb(196, 181, 253)"], "ice"],
	["background_emerald_rain", "Emerald Rain", "Green rainy glow with low visual noise.", 800, "#34D399", ["#03130A", "#065F46", "#34D399"], ["rgb(3, 19, 10)", "rgb(6, 95, 70)", "rgb(52, 211, 153)"], "ender"],
	["background_desert_stars", "Desert Stars", "Warm desert night with distant light.", 820, "#FDBA74", ["#140800", "#7C2D12", "#FDBA74"], ["rgb(20, 8, 0)", "rgb(124, 45, 18)", "rgb(253, 186, 116)"], "sunset"],
	["background_neon_market", "Neon Market", "Busy neon colors kept behind a dark veil.", 840, "#F472B6", ["#111827", "#BE185D", "#22D3EE"], ["rgb(17, 24, 39)", "rgb(190, 24, 93)", "rgb(34, 211, 238)"], "cyber"],
	["background_glacier_depth", "Glacier Depth", "Deep glacier blues with pale edges.", 860, "#BAE6FD", ["#041322", "#0E7490", "#BAE6FD"], ["rgb(4, 19, 34)", "rgb(14, 116, 144)", "rgb(186, 230, 253)"], "ice"],
	["background_cherry_night", "Cherry Night", "Dark cherry light for late sessions.", 880, "#FDA4AF", ["#1E0710", "#9F1239", "#FDA4AF"], ["rgb(30, 7, 16)", "rgb(159, 18, 57)", "rgb(253, 164, 175)"], "sunset"],
	["background_storm_cell", "Storm Cell", "Storm clouds with cold electric highlights.", 900, "#93C5FD", ["#020617", "#334155", "#93C5FD"], ["rgb(2, 6, 23)", "rgb(51, 65, 85)", "rgb(147, 197, 253)"], "cyber"],
	["background_jade_temple", "Jade Temple", "Jade shadows with a calm green center.", 1400, "#86EFAC", ["#052E16", "#15803D", "#86EFAC"], ["rgb(5, 46, 22)", "rgb(21, 128, 61)", "rgb(134, 239, 172)"], "ender"],
	["background_peach_dusk", "Peach Dusk", "Soft peach dusk with dark readability.", 1450, "#FDBA74", ["#1C0A00", "#C2410C", "#FBCFE8"], ["rgb(28, 10, 0)", "rgb(194, 65, 12)", "rgb(251, 207, 232)"], "sunset"],
	["background_violet_lab", "Violet Lab", "Violet laboratory glow with clean contrast.", 1500, "#C084FC", ["#11051F", "#6B21A8", "#C084FC"], ["rgb(17, 5, 31)", "rgb(107, 33, 168)", "rgb(192, 132, 252)"], "cyber"],
	["background_magma_sea", "Magma Sea", "Dark magma light under a black horizon.", 1550, "#FB923C", ["#120A02", "#7F1D1D", "#FB923C"], ["rgb(18, 10, 2)", "rgb(127, 29, 29)", "rgb(251, 146, 60)"], "sunset"],
	["background_arctic_wire", "Arctic Wire", "Frozen wireframe blues for focused play.", 1600, "#67E8F9", ["#02111B", "#155E75", "#67E8F9"], ["rgb(2, 17, 27)", "rgb(21, 94, 117)", "rgb(103, 232, 249)"], "ice"],
	["background_mint_noir", "Mint Noir", "Black noir panels with a mint signal.", 1650, "#A7F3D0", ["#020617", "#064E3B", "#A7F3D0"], ["rgb(2, 6, 23)", "rgb(6, 78, 59)", "rgb(167, 243, 208)"], "cyber"],
	["background_ruby_night", "Ruby Night", "Ruby light on a deep night gradient.", 1700, "#FB7185", ["#030014", "#881337", "#FB7185"], ["rgb(3, 0, 20)", "rgb(136, 19, 55)", "rgb(251, 113, 133)"], "ender"],
	["background_circuit_bloom", "Circuit Bloom", "Circuit-green glow with pink bloom.", 1750, "#22C55E", ["#03130A", "#22C55E", "#F472B6"], ["rgb(3, 19, 10)", "rgb(34, 197, 94)", "rgb(244, 114, 182)"], "cyber"],
	["background_pearl_void", "Pearl Void", "Pearl shimmer on a void-dark field.", 1800, "#DDD6FE", ["#030014", "#4C1D95", "#DDD6FE"], ["rgb(3, 0, 20)", "rgb(76, 29, 149)", "rgb(221, 214, 254)"], "ender"],
	["background_bronze_city", "Bronze City", "Bronze city lights with restrained warmth.", 1850, "#D97706", ["#120A02", "#92400E", "#FCD34D"], ["rgb(18, 10, 2)", "rgb(146, 64, 14)", "rgb(252, 211, 77)"], "sunset"],
	["background_rain_window", "Rain Window", "Blue rainy window light for long sessions.", 1900, "#7DD3FC", ["#020617", "#0369A1", "#7DD3FC"], ["rgb(2, 6, 23)", "rgb(3, 105, 161)", "rgb(125, 211, 252)"], "ice"],
	["background_pixel_meadow", "Pixel Meadow", "Dark meadow green with small bright hints.", 1950, "#A3E635", ["#052E16", "#4D7C0F", "#A3E635"], ["rgb(5, 46, 22)", "rgb(77, 124, 15)", "rgb(163, 230, 53)"], "ender"],
	["background_eclipse_gold", "Eclipse Gold", "Eclipse-black field with gold edge light.", 2000, "#FACC15", ["#020617", "#713F12", "#FACC15"], ["rgb(2, 6, 23)", "rgb(113, 63, 18)", "rgb(250, 204, 21)"], "sunset"],
].map(([id, title, description, price, accent, previewColors, gradient, scene]) => ({
	id: id as string,
	category: "background" as const,
	title: title as string,
	description: description as string,
	price: price as number,
	accent: accent as string,
	previewColors: previewColors as string[],
	gradient: gradient as [string, string, string],
	scene: scene as BackgroundScene,
}));

const EXTRA_MUSIC: ShopItem[] = [
	["music_lofi_rain", "Rain Piano", "Sparse piano pulses with soft rainy clicks.", 180, "#BDE0FE", ["#BDE0FE", "#64748B", "#E0F2FE"]],
	["music_lofi_rooftop", "Jazz Steps", "Swinging chords and brushed rhythm accents.", 200, "#FDE68A", ["#1F2937", "#FDE68A", "#F97316"]],
	["music_lofi_midnight", "Synth Drive", "Retro synth bass with a wide night pulse.", 220, "#22D3EE", ["#0F172A", "#22D3EE", "#F0ABFC"]],
	["music_lofi_cafe", "Blue Smoke", "Slow blues lead over a warmer low-end loop.", 240, "#60A5FA", ["#111827", "#60A5FA", "#FBBF24"]],
	["music_lofi_clouds", "Dream Pop", "Airy bright chords with a floating melody.", 260, "#F9A8D4", ["#F9A8D4", "#A7F3D0", "#BAE6FD"]],
	["music_arcade_turbo", "Drum Grid", "Fast breakbeat rhythm for tense late boards.", 280, "#FB7185", ["#FB7185", "#FDE047", "#111827"]],
	["music_arcade_combo", "Chip Hero", "Square-wave melody with classic handheld bite.", 300, "#A3E635", ["#052E16", "#A3E635", "#22D3EE"]],
	["music_arcade_pixel", "Techno Rail", "Steady four-on-floor pulse with sharp synths.", 320, "#38BDF8", ["#020617", "#38BDF8", "#818CF8"]],
	["music_arcade_neon", "Trap Steps", "Half-time bass hits with clipped high ticks.", 340, "#D946EF", ["#111827", "#D946EF", "#F97316"]],
	["music_arcade_boss", "String Siege", "Small orchestral loop for boss-like pressure.", 360, "#F87171", ["#450A0A", "#F87171", "#E5E7EB"]],
	["music_cave_drip", "Factory Pulse", "Industrial clanks under a low mechanical groove.", 300, "#94A3B8", ["#111827", "#94A3B8", "#F97316"]],
	["music_cave_depth", "Deep Ambient", "Slow pad tones with extra empty space.", 320, "#67E8F9", ["#082F49", "#67E8F9", "#C4B5FD"]],
	["music_cave_crystal", "Choir Glow", "Soft vocal-like harmonics for calmer runs.", 340, "#C4B5FD", ["#1E1B4B", "#C4B5FD", "#FBCFE8"]],
	["music_cave_ember", "Percussion Run", "Hand-drum style rhythm with a dry lead.", 360, "#FB923C", ["#1C0A00", "#FB923C", "#FDE68A"]],
	["music_cave_echo", "Noir Alley", "Minor-key late-night pulse with smoky bends.", 380, "#CBD5E1", ["#111827", "#475569", "#CBD5E1"]],
	["music_space_orbit", "Dub Orbit", "Off-beat chords and deep echo bass.", 340, "#34D399", ["#052E16", "#34D399", "#FDE68A"]],
	["music_space_comet", "Tropical Keys", "Bright mallet notes over a quick sunny pattern.", 360, "#2DD4BF", ["#064E3B", "#2DD4BF", "#FACC15"]],
	["music_space_nebula", "Funk City", "Bouncy bass line with clipped rhythm stabs.", 380, "#F97316", ["#1C0A00", "#F97316", "#22D3EE"]],
	["music_space_satellite", "Glitch Signal", "Broken digital ticks and unstable melody jumps.", 400, "#A78BFA", ["#111827", "#A78BFA", "#4ADE80"]],
	["music_space_void", "Toy March", "Playful march rhythm with bright triangle tones.", 420, "#FDE047", ["#1F2937", "#FDE047", "#38BDF8"]],
	["music_salsa", "Clave Sparks", "Fast clave-style accents with warm keys.", 440, "#FB923C", ["#7C2D12", "#FB923C", "#FDE68A"]],
	["music_hardstyle", "Hard Kick", "Heavy compressed kick pattern for intense sessions.", 460, "#EF4444", ["#111827", "#EF4444", "#FACC15"]],
	["music_music_box", "Music Box", "Tiny bell melody for a lighter, delicate mood.", 480, "#BAE6FD", ["#1E3A8A", "#BAE6FD", "#FFFFFF"]],
	["music_harp", "Harp Lines", "Plucked arpeggios with a calm open feel.", 500, "#C4B5FD", ["#312E81", "#C4B5FD", "#E0F2FE"]],
	["music_breakbeat", "Breakbeat Blocks", "Syncopated drums and a restless bass pulse.", 520, "#F43F5E", ["#111827", "#F43F5E", "#22D3EE"]],
	["music_dub", "Dub Corner", "Slow echo hits with a round bass floor.", 540, "#4ADE80", ["#052E16", "#4ADE80", "#FDE68A"]],
	["music_garage", "Garage Shuffle", "Swinging club rhythm with clipped chords.", 560, "#38BDF8", ["#082F49", "#38BDF8", "#F0ABFC"]],
	["music_minimal", "Minimal Dots", "Sparse repeating tones with clean focus.", 580, "#E5E7EB", ["#111827", "#E5E7EB", "#60A5FA"]],
	["music_waltz", "Pixel Waltz", "Three-step melody with a tiny ballroom feel.", 600, "#F9A8D4", ["#831843", "#F9A8D4", "#FDE68A"]],
	["music_future_bass", "Future Lift", "Wide bright chords with clipped bass jumps.", 620, "#A78BFA", ["#1E1B4B", "#A78BFA", "#22D3EE"]],
].map(([id, title, description, price, accent, previewColors]) => ({
	id: id as string,
	category: "music" as const,
	title: title as string,
	description: description as string,
	price: price as number,
	accent: accent as string,
	previewColors: previewColors as string[],
}));

const EXTRA_MUSIC_WAVE_2: ShopItem[] = [
	["music_bossa_blocks", "Bossa Blocks", "Light syncopated chords for relaxed puzzle runs.", 640, "#FDBA74", ["#431407", "#FDBA74", "#A7F3D0"]],
	["music_dungeon_low", "Dungeon Low", "Dark low pulse with a slow underground feel.", 660, "#94A3B8", ["#020617", "#475569", "#94A3B8"]],
	["music_meteor_shower", "Meteor Shower", "Bright arps and falling melodic sparks.", 680, "#F97316", ["#111827", "#F97316", "#38BDF8"]],
	["music_sunrise_pad", "Sunrise Pad", "Warm pads for quieter morning sessions.", 700, "#FDE68A", ["#451A03", "#FDE68A", "#FBCFE8"]],
	["music_circuit_calm", "Circuit Calm", "Minimal tech pulse with soft edges.", 720, "#22D3EE", ["#082F49", "#22D3EE", "#A7F3D0"]],
	["music_crystal_run", "Crystal Run", "Glassy notes over a fast clean rhythm.", 740, "#C4B5FD", ["#312E81", "#C4B5FD", "#E0F2FE"]],
	["music_ocean_pulse", "Ocean Pulse", "Deep water bass with small wave accents.", 760, "#2DD4BF", ["#042F2E", "#2DD4BF", "#BAE6FD"]],
	["music_desert_night", "Desert Night", "Dry plucks with a warm night groove.", 780, "#FDBA74", ["#431407", "#FDBA74", "#FDE68A"]],
	["music_steel_dream", "Steel Dream", "Metallic pads with a smooth pulse.", 800, "#CBD5E1", ["#020617", "#64748B", "#CBD5E1"]],
	["music_snowfall", "Snowfall", "Tiny cold tones with soft white space.", 820, "#BAE6FD", ["#0C4A6E", "#BAE6FD", "#FFFFFF"]],
	["music_forest_walk", "Forest Walk", "Green mallet pattern with grounded rhythm.", 840, "#86EFAC", ["#052E16", "#86EFAC", "#FDE68A"]],
	["music_vapor_trail", "Vapor Trail", "Airy retro chords with a smooth lift.", 860, "#F0ABFC", ["#581C87", "#F0ABFC", "#67E8F9"]],
	["music_puzzle_focus", "Puzzle Focus", "Sparse clicky loop built for concentration.", 880, "#E5E7EB", ["#111827", "#E5E7EB", "#60A5FA"]],
	["music_thunder_room", "Thunder Room", "Heavy room pulse with distant thunder hits.", 900, "#93C5FD", ["#020617", "#475569", "#93C5FD"]],
	["music_koto_steps", "Koto Steps", "Plucked eastern-style phrases with light drums.", 1400, "#FDE68A", ["#422006", "#FDE68A", "#C4B5FD"]],
	["music_western_dust", "Western Dust", "Twangy dusty loop with slow stomp rhythm.", 1450, "#D97706", ["#431407", "#D97706", "#FDE68A"]],
	["music_deep_house", "Deep House", "Warm club pulse with smooth filtered chords.", 1500, "#38BDF8", ["#082F49", "#38BDF8", "#F472B6"]],
	["music_chip_calm", "Chip Calm", "Soft chiptune melody without arcade pressure.", 1550, "#A3E635", ["#365314", "#A3E635", "#22D3EE"]],
	["music_marimba_run", "Marimba Run", "Bouncy marimba rhythm for quick decisions.", 1600, "#FACC15", ["#713F12", "#FACC15", "#4ADE80"]],
	["music_cosmic_bell", "Cosmic Bell", "Distant bell tones over a slow cosmic pad.", 1650, "#DDD6FE", ["#312E81", "#DDD6FE", "#BAE6FD"]],
].map(([id, title, description, price, accent, previewColors]) => ({
	id: id as string,
	category: "music" as const,
	title: title as string,
	description: description as string,
	price: price as number,
	accent: accent as string,
	previewColors: previewColors as string[],
}));

const EXTRA_SFX: ShopItem[] = [
	["sfx_wood_oak", "Paper Folds", "Dry paper taps and crumpled clears.", 180, "#FDE68A", ["#78350F", "#FDE68A", "#FFFFFF"]],
	["sfx_wood_bamboo", "Bubble Pops", "Rounded wet pops for playful feedback.", 200, "#67E8F9", ["#164E63", "#67E8F9", "#F9A8D4"]],
	["sfx_wood_chest", "Laser Zaps", "Sharp sci-fi zaps with fast clear sweeps.", 220, "#F43F5E", ["#111827", "#F43F5E", "#22D3EE"]],
	["sfx_wood_plank", "Stone Drops", "Short rocky impacts and dusty clears.", 240, "#A8A29E", ["#292524", "#A8A29E", "#E7E5E4"]],
	["sfx_wood_forest", "Water Plops", "Soft water taps and splashy line clears.", 260, "#38BDF8", ["#082F49", "#38BDF8", "#BAE6FD"]],
	["sfx_glass_frost", "Electric Snaps", "Static-charged clicks for quick moves.", 240, "#FDE047", ["#111827", "#FDE047", "#38BDF8"]],
	["sfx_glass_prism", "Toy Buttons", "Small toy-like button chirps.", 260, "#F9A8D4", ["#831843", "#F9A8D4", "#A3E635"]],
	["sfx_glass_ice", "Clay Thumps", "Muted clay hits with soft clears.", 280, "#FDBA74", ["#7C2D12", "#FDBA74", "#FED7AA"]],
	["sfx_glass_neon", "Bell Tones", "Bright bell clicks and ringing clears.", 300, "#C4B5FD", ["#312E81", "#C4B5FD", "#FFFFFF"]],
	["sfx_glass_chime", "Air Whoosh", "Breathy swipes and airy clear sounds.", 320, "#BAE6FD", ["#082F49", "#BAE6FD", "#E0F2FE"]],
	["sfx_retro_chip", "Typewriter", "Clacky keypress-style block feedback.", 280, "#E5E7EB", ["#111827", "#E5E7EB", "#FCA5A5"]],
	["sfx_retro_terminal", "Spring Boing", "Bouncy spring hits for light sessions.", 300, "#A3E635", ["#365314", "#A3E635", "#FDE68A"]],
	["sfx_retro_laser", "Ice Cracks", "Cold brittle taps and glassy clears.", 320, "#BAE6FD", ["#0C4A6E", "#BAE6FD", "#FFFFFF"]],
	["sfx_retro_coin", "Fire Sparks", "Hot crackles with quick ember clears.", 340, "#FB923C", ["#7C2D12", "#FB923C", "#FDE68A"]],
	["sfx_retro_console", "Coin Drops", "Coin-op clinks for menu and combo feedback.", 360, "#FACC15", ["#713F12", "#FACC15", "#60A5FA"]],
	["sfx_metal_steel", "Drum Hits", "Percussive thumps and snare-like clears.", 320, "#F87171", ["#450A0A", "#F87171", "#E5E7EB"]],
	["sfx_metal_anvil", "Sci-Fi Pings", "Clean futuristic pings with short sweeps.", 340, "#22D3EE", ["#082F49", "#22D3EE", "#A78BFA"]],
	["sfx_metal_robot", "Finger Snaps", "Dry snap clicks and crisp clear hits.", 360, "#FDE68A", ["#422006", "#FDE68A", "#FFFFFF"]],
	["sfx_metal_cyber", "Plucked Strings", "Tiny plucks for placements and combos.", 380, "#C4B5FD", ["#312E81", "#C4B5FD", "#FDE68A"]],
	["sfx_metal_titan", "Soft Felt", "Very soft muted feedback for quiet play.", 400, "#CBD5E1", ["#111827", "#CBD5E1", "#F8FAFC"]],
	["sfx_camera", "Camera Clicks", "Shutter-like taps and flash clears.", 420, "#E5E7EB", ["#111827", "#E5E7EB", "#FDE047"]],
	["sfx_clock", "Clock Ticks", "Tick-tock clicks with mechanical clears.", 440, "#FDE68A", ["#422006", "#FDE68A", "#CBD5E1"]],
	["sfx_rubber", "Rubber Bounce", "Elastic hits with a bouncy finish.", 460, "#A3E635", ["#365314", "#A3E635", "#F9A8D4"]],
	["sfx_ceramic", "Ceramic Chips", "Tiny ceramic taps and brittle clears.", 480, "#BAE6FD", ["#0F172A", "#BAE6FD", "#FFFFFF"]],
	["sfx_spark", "Spark Burst", "Bright sparks for placements and combos.", 500, "#FACC15", ["#111827", "#FACC15", "#F43F5E"]],
	["sfx_bass", "Bass Thuds", "Low bass impacts for heavier feedback.", 520, "#94A3B8", ["#020617", "#94A3B8", "#F97316"]],
	["sfx_digital", "Digital Chirps", "Short UI chirps with clean digital edges.", 540, "#38BDF8", ["#082F49", "#38BDF8", "#4ADE80"]],
	["sfx_magic", "Magic Dust", "Soft sparkling chimes for clears.", 560, "#C084FC", ["#581C87", "#C084FC", "#FDE68A"]],
	["sfx_crunch", "Crunch Pack", "Crunchy textured hits and rough clears.", 580, "#FDBA74", ["#431407", "#FDBA74", "#E7E5E4"]],
	["sfx_wind", "Wind Swipes", "Quiet airy swipes with light clear gusts.", 600, "#BAE6FD", ["#082F49", "#BAE6FD", "#A7F3D0"]],
].map(([id, title, description, price, accent, previewColors]) => ({
	id: id as string,
	category: "sfx" as const,
	title: title as string,
	description: description as string,
	price: price as number,
	accent: accent as string,
	previewColors: previewColors as string[],
}));

const EXTRA_SFX_WAVE_2: ShopItem[] = [
	["sfx_quartz", "Quartz Taps", "Clear quartz ticks with glassy clears.", 620, "#DDD6FE", ["#312E81", "#DDD6FE", "#FFFFFF"]],
	["sfx_velvet", "Velvet Mutes", "Soft muted taps for quiet late games.", 640, "#C084FC", ["#2E1065", "#C084FC", "#FBCFE8"]],
	["sfx_arcade", "Arcade Blips", "Bright arcade blips with quick clear chirps.", 660, "#22D3EE", ["#020617", "#22D3EE", "#FACC15"]],
	["sfx_moon", "Moon Echo", "Soft lunar echoes and pale clicks.", 680, "#BAE6FD", ["#0F172A", "#BAE6FD", "#DDD6FE"]],
	["sfx_jade", "Jade Knocks", "Polished jade knocks with clean clears.", 700, "#86EFAC", ["#064E3B", "#86EFAC", "#E0F2FE"]],
	["sfx_rain", "Rain Ticks", "Tiny rain taps and watery clears.", 720, "#7DD3FC", ["#082F49", "#7DD3FC", "#A7F3D0"]],
	["sfx_pearl", "Pearl Chimes", "Small pearl-like chimes with soft shine.", 740, "#FBCFE8", ["#831843", "#FBCFE8", "#FFFFFF"]],
	["sfx_thunder", "Thunder Hits", "Low thunder hits for heavy moves.", 760, "#94A3B8", ["#020617", "#94A3B8", "#F97316"]],
	["sfx_neon", "Neon Zips", "Neon zips and bright clear flashes.", 780, "#F472B6", ["#111827", "#F472B6", "#22D3EE"]],
	["sfx_snow", "Snow Crunch", "Tiny snow crunches and frosty clears.", 800, "#BAE6FD", ["#0C4A6E", "#BAE6FD", "#FFFFFF"]],
	["sfx_copper", "Copper Pings", "Copper pings with warm metallic clicks.", 820, "#F97316", ["#431407", "#F97316", "#14B8A6"]],
	["sfx_ghost", "Ghost Whispers", "Quiet airy ghost taps with soft tails.", 840, "#E5E7EB", ["#111827", "#E5E7EB", "#A78BFA"]],
	["sfx_lime", "Lime Pops", "Sharp lime pops for crisp actions.", 860, "#BEF264", ["#1A2E05", "#BEF264", "#38BDF8"]],
	["sfx_orbit", "Orbit Pings", "Small orbital pings and clear sweeps.", 880, "#38BDF8", ["#082F49", "#38BDF8", "#DDD6FE"]],
	["sfx_bronze", "Bronze Clinks", "Bronze clinks with a warm finish.", 900, "#D97706", ["#431407", "#D97706", "#FDE68A"]],
	["sfx_silk", "Silk Swipes", "Silky swipes with very soft placements.", 1400, "#F9A8D4", ["#831843", "#F9A8D4", "#E0F2FE"]],
	["sfx_starlight", "Starlight", "Bright tiny star ticks and sparkly clears.", 1450, "#DDD6FE", ["#312E81", "#DDD6FE", "#FDE047"]],
	["sfx_clack", "Clack Pack", "Hard clacks for responsive placement feel.", 1500, "#E5E7EB", ["#111827", "#E5E7EB", "#F87171"]],
	["sfx_peach", "Peach Fizz", "Soft fizzy taps with peachy clear pops.", 1550, "#FDBA74", ["#7C2D12", "#FDBA74", "#F9A8D4"]],
	["sfx_void", "Void Pulse", "Dark pulse hits with small echo tails.", 1600, "#A78BFA", ["#030014", "#6D28D9", "#A78BFA"]],
].map(([id, title, description, price, accent, previewColors]) => ({
	id: id as string,
	category: "sfx" as const,
	title: title as string,
	description: description as string,
	price: price as number,
	accent: accent as string,
	previewColors: previewColors as string[],
}));

// Chest exclusives: never sold, only chests give them (open_chest, migration 20261116120000_chest_keys_gifts).
// The price is not a price: it only sets the rarity (epic up to 900, legendary above).
const CHEST_EXCLUSIVE_PIECES: ShopItem[] = [
	["piece_chest_aurora", "Aurora Core", "Northern light trapped inside every block.", 820, "#5EEAD4", ["#0F766E", "#5EEAD4", "#A78BFA"]],
	["piece_chest_cosmic", "Cosmic Dust", "Deep space blocks sprinkled with stardust.", 860, "#818CF8", ["#1E1B4B", "#6366F1", "#F0ABFC"]],
	["piece_chest_toxic", "Toxic Glow", "Radioactive green blocks that never stop glowing.", 880, "#A3E635", ["#1A2E05", "#84CC16", "#ECFCCB"]],
	["piece_chest_dragon", "Dragon Scale", "Red and gold scales of an ancient dragon.", 1700, "#F97316", ["#450A0A", "#DC2626", "#FBBF24"]],
	["piece_chest_prism", "Prism Heart", "Every block splits light into a rainbow.", 1800, "#F0ABFC", ["#F472B6", "#60A5FA", "#FDE047"]],
	["piece_chest_relic", "Golden Relic", "Pure gold blocks from a forgotten treasury.", 2000, "#FFD700", ["#78350F", "#EAB308", "#FEF9C3"]],
].map(([id, title, description, price, accent, previewColors]) => ({
	id: id as string,
	category: "piece_skin" as const,
	title: title as string,
	description: description as string,
	price: price as number,
	accent: accent as string,
	previewColors: previewColors as string[],
	chestOnly: true,
}));

const CHEST_EXCLUSIVE_BACKGROUNDS: ShopItem[] = [
	["background_chest_northern", "Northern Vault", "Green aurora over a frozen vault.", 820, "#5EEAD4", ["#020617", "#0F766E", "#A78BFA"], ["rgb(2, 6, 23)", "rgb(15, 118, 110)", "rgb(167, 139, 250)"], "ice"],
	["background_chest_sunken", "Sunken City", "Blue ruins deep under the sea.", 860, "#38BDF8", ["#020B1A", "#0C4A6E", "#38BDF8"], ["rgb(2, 11, 26)", "rgb(12, 74, 110)", "rgb(56, 189, 248)"], "ice"],
	["background_chest_galaxy", "Pixel Galaxy", "A spiral galaxy drawn pixel by pixel.", 900, "#C084FC", ["#05010F", "#4C1D95", "#F0ABFC"], ["rgb(5, 1, 15)", "rgb(76, 29, 149)", "rgb(240, 171, 252)"], "ender"],
	["background_chest_dragon", "Dragon Lair", "Embers and gold in a dragon's cave.", 1700, "#F97316", ["#1A0500", "#991B1B", "#FBBF24"], ["rgb(26, 5, 0)", "rgb(153, 27, 27)", "rgb(251, 191, 36)"], "sunset"],
	["background_chest_crystal", "Crystal Cave", "Glowing crystals of every colour.", 1800, "#F0ABFC", ["#0B0420", "#7E22CE", "#67E8F9"], ["rgb(11, 4, 32)", "rgb(126, 34, 206)", "rgb(103, 232, 249)"], "cyber"],
	["background_chest_treasure", "Treasure Hall", "A hall of gold for the luckiest players.", 2000, "#FFD700", ["#1C1002", "#A16207", "#FFD700"], ["rgb(28, 16, 2)", "rgb(161, 98, 7)", "rgb(255, 215, 0)"], "sunset"],
].map(([id, title, description, price, accent, previewColors, gradient, scene]) => ({
	id: id as string,
	category: "background" as const,
	title: title as string,
	description: description as string,
	price: price as number,
	accent: accent as string,
	previewColors: previewColors as string[],
	gradient: gradient as [string, string, string],
	scene: scene as BackgroundScene,
	chestOnly: true,
}));

// Season pass exclusives (constants/SeasonPass.ts, migration 20261118130000_season_pass.sql): never sold and in no chest.
// Like the podium backgrounds they are secret, price 0 and 'server_only' in the catalog; only the pass hands them out.
const SEASON_PASS_PIECES: ShopItem[] = [
	["piece_season_dawn", "Season Dawn", "Sunrise blocks from the season pass.", "#FDBA74", ["#9A3412", "#FB923C", "#FEF3C7"]],
	["piece_season_nova", "Season Nova", "A star going nova in every block.", "#67E8F9", ["#0E7490", "#67E8F9", "#F0ABFC"]],
	["piece_season_snowfall", "Snowfall", "Soft snowflakes drifting over icy blocks.", "#BAE6FD", ["#1E3A8A", "#93C5FD", "#FFFFFF"]],
	["piece_season_garland", "Garland", "Red and green holiday lights on every block.", "#F87171", ["#7F1D1D", "#DC2626", "#4ADE80"]],
	["piece_season_confetti", "Confetti", "A party popper in every block.", "#F472B6", ["#BE185D", "#FACC15", "#38BDF8"]],
	["piece_season_sparkler", "Sparkler", "Golden sparks of a midnight sparkler.", "#FDE047", ["#92400E", "#FBBF24", "#FFF7CD"]],
	["piece_season_heartbeat", "Heartbeat", "A pulsing heart in rose and red.", "#FB7185", ["#9F1239", "#FB7185", "#FFF1F2"]],
	["piece_season_quartz", "Rose Quartz", "Pale pink crystal with a violet glint.", "#F9A8D4", ["#9D174D", "#F9A8D4", "#E9D5FF"]],
].map(([id, title, description, accent, previewColors]) => ({
	id: id as string,
	category: "piece_skin" as const,
	title: title as string,
	description: description as string,
	price: 0,
	accent: accent as string,
	previewColors: previewColors as string[],
	secret: true,
}));

// Premium track exclusives (migration 20261120140000): unlike the free pass skins they are listed in the shop for everybody,
// with "only from the season pass" on them, so players know what the premium track holds.
const SEASON_PREMIUM_PIECES: ShopItem[] = [
	["piece_premium_snowglass", "Snow Glass", "Glass snowflakes that catch the light.", "#7DD3FC", ["#0C4A6E", "#7DD3FC", "#FFFFFF"]],
	["piece_premium_goldholly", "Gilded Holly", "Gold, green and red: holly with a golden shine.", "#FDE047", ["#166534", "#4ADE80", "#FDE047"]],
	["piece_premium_emberleaf", "Ember Leaf", "Autumn leaves in embers of orange, red and gold.", "#FB923C", ["#7C2D12", "#FB923C", "#FACC15"]],
	["piece_premium_harvestmoon", "Harvest Moon", "A warm golden moon in every block.", "#FBBF24", ["#78350F", "#F59E0B", "#FDE68A"]],
].map(([id, title, description, accent, previewColors]) => ({
	id: id as string,
	category: "piece_skin" as const,
	title: title as string,
	description: description as string,
	price: 0,
	accent: accent as string,
	previewColors: previewColors as string[],
	seasonOnly: true,
}));

const SEASON_PREMIUM_BACKGROUNDS: ShopItem[] = [
	["background_premium_northern", "Northern Lights", "Green and violet curtains of light over a frozen night.", "#5EEAD4", ["#020617", "#0F766E", "#C4B5FD"], ["rgb(2, 6, 23)", "rgb(15, 118, 110)", "rgb(196, 181, 253)"], "ice"],
	["background_premium_starfall", "Starfall Eve", "Gold stars falling through a deep blue winter sky.", "#FACC15", ["#020617", "#1E3A8A", "#FACC15"], ["rgb(2, 6, 23)", "rgb(30, 58, 138)", "rgb(250, 204, 21)"], "ender"],
	["background_premium_leaffall", "Leaf Fall", "Rust and amber leaves drifting over a dusk field.", "#FB923C", ["#1C0A04", "#9A3412", "#FBBF24"], ["rgb(28, 10, 4)", "rgb(154, 52, 18)", "rgb(251, 191, 36)"], "sunset"],
	["background_premium_harvestnight", "Harvest Night", "A violet night with embers of a harvest fire.", "#FDBA74", ["#0B0618", "#6D28D9", "#FDBA74"], ["rgb(11, 6, 24)", "rgb(109, 40, 217)", "rgb(253, 186, 116)"], "cyber"],
].map(([id, title, description, accent, previewColors, gradient, scene]) => ({
	id: id as string,
	category: "background" as const,
	title: title as string,
	description: description as string,
	price: 0,
	accent: accent as string,
	previewColors: previewColors as string[],
	gradient: gradient as [string, string, string],
	scene: scene as BackgroundScene,
	seasonOnly: true,
}));

const SEASON_PASS_BACKGROUNDS: ShopItem[] = [
	["background_season_horizon", "Season Horizon", "A sunrise horizon over a dark sea.", "#FB923C", ["#0C0A1C", "#9A3412", "#FDBA74"], ["rgb(12, 10, 28)", "rgb(154, 52, 18)", "rgb(253, 186, 116)"], "sunset"],
	["background_season_zenith", "Season Zenith", "The sky at its highest point, for those who finish the pass.", "#A5F3FC", ["#020617", "#1E40AF", "#A5F3FC"], ["rgb(2, 6, 23)", "rgb(30, 64, 175)", "rgb(165, 243, 252)"], "ice"],
	["background_season_frostlake", "Frozen Lake", "A moonlit lake under a sheet of ice.", "#7DD3FC", ["#020817", "#0C4A6E", "#BAE6FD"], ["rgb(2, 8, 23)", "rgb(12, 74, 110)", "rgb(186, 230, 253)"], "ice"],
	["background_season_midwinter", "Midwinter Night", "The longest night, quiet and deep violet.", "#C4B5FD", ["#08061C", "#312E81", "#E0E7FF"], ["rgb(8, 6, 28)", "rgb(49, 46, 129)", "rgb(224, 231, 255)"], "ender"],
	["background_season_countdown", "Countdown", "Purple night with the last seconds of the year.", "#FDE047", ["#0A0814", "#581C87", "#FDE047"], ["rgb(10, 8, 20)", "rgb(88, 28, 135)", "rgb(253, 224, 71)"], "cyber"],
	["background_season_newyear", "Midnight Gold", "Gold dust falling after the stroke of twelve.", "#FBBF24", ["#0F0A02", "#78350F", "#FBBF24"], ["rgb(15, 10, 2)", "rgb(120, 53, 15)", "rgb(251, 191, 36)"], "sunset"],
	["background_season_rosedusk", "Rose Dusk", "A warm rose sky at the end of winter.", "#FB7185", ["#180612", "#9F1239", "#FDA4AF"], ["rgb(24, 6, 18)", "rgb(159, 18, 57)", "rgb(253, 164, 175)"], "sunset"],
	["background_season_blizzard", "Blizzard Night", "Blue snow driven across a dark field.", "#E0F2FE", ["#030712", "#1E3A8A", "#E0F2FE"], ["rgb(3, 7, 18)", "rgb(30, 58, 138)", "rgb(224, 242, 254)"], "ice"],
].map(([id, title, description, accent, previewColors, gradient, scene]) => ({
	id: id as string,
	category: "background" as const,
	title: title as string,
	description: description as string,
	price: 0,
	accent: accent as string,
	previewColors: previewColors as string[],
	gradient: gradient as [string, string, string],
	scene: scene as BackgroundScene,
	secret: true,
}));

// The pass skins of 2027 (constants/SeasonYear.ts): the free track's are secret, the premium track's are shown from their month on.
const SEASON_YEAR_ITEMS: ShopItem[] = [
	...YEAR_PIECES.map((piece): ShopItem => ({
		id: piece.id, category: "piece_skin", title: piece.en[0], description: piece.en[1], price: 0, accent: piece.palette[0],
		previewColors: piece.palette.slice(0, 3), season: piece.season, ...(piece.id.startsWith("piece_season_") ? { secret: true } : { seasonOnly: true }),
	})),
	...YEAR_BACKGROUNDS.map((background): ShopItem => ({
		id: background.id, category: "background", title: background.en[0], description: background.en[1], price: 0, accent: background.colors[2],
		previewColors: background.colors, gradient: background.colors.map(hexToRgb) as [string, string, string], scene: background.scene, season: background.season,
		...(background.id.startsWith("background_season_") ? { secret: true } : { seasonOnly: true }),
	})),
];

function hexToRgb(hex: string): string {
	const n = parseInt(hex.slice(1), 16);
	return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
}

function dedupeShopItems(items: ShopItem[]): ShopItem[] {
	const itemMap = new Map<string, ShopItem>();
	for (const item of items) {
		if (!itemMap.has(item.id)) {
			itemMap.set(item.id, item);
		}
	}
	return [...itemMap.values()];
}

export const SHOP_ITEMS: ShopItem[] = dedupeShopItems([
	...BASE_SHOP_ITEMS,
	...EXTRA_PIECE_SKINS,
	...EXTRA_PIECE_SKINS_WAVE_2,
	...EXTRA_BACKGROUNDS,
	...EXTRA_BACKGROUNDS_WAVE_2,
	...EXTRA_MUSIC,
	...EXTRA_MUSIC_WAVE_2,
	...EXTRA_SFX,
	...EXTRA_SFX_WAVE_2,
	...CHEST_EXCLUSIVE_PIECES,
	...CHEST_EXCLUSIVE_BACKGROUNDS,
	...SEASON_PASS_PIECES,
	...SEASON_PASS_BACKGROUNDS,
	...SEASON_PREMIUM_PIECES,
	...SEASON_PREMIUM_BACKGROUNDS,
	...SEASON_YEAR_ITEMS,
]);

const SHOP_ITEM_MAP = new Map(SHOP_ITEMS.map((item) => [item.id, item]));


export const shopStateAtom = atom<ShopState>(createDefaultShopState());
/** True once the saved shop state is loaded at startup (until then shopStateAtom holds the defaults). */
export const shopLoadedAtom = atom(false);

export function createDefaultShopState(): ShopState {
	return {
		balance: STARTER_SHOP_COINS,
		ownedItemIds: [...FREE_SHOP_ITEM_IDS],
		equipped: { ...DEFAULT_EQUIPPED_COSMETICS },
		starterGrantClaimed: true,
		pendingProfileSync: false,
		dirtyProfileFields: [],
		updatedAt: 0,
	};
}

export function getShopItem(itemId: string): ShopItem | undefined {
	return SHOP_ITEM_MAP.get(itemId);
}

export function getShopItemsByCategory(category: ShopCategory): ShopItem[] {
	return SHOP_ITEMS.filter((item) => item.category === category);
}

export function getVisibleShopItemsByCategory(category: ShopCategory, ownedItemIds: string[] = [], now = new Date()): ShopItem[] {
	const ownedSet = new Set(ownedItemIds);
	const month = now.toISOString().slice(0, 7);
	return getShopItemsByCategory(category)
		.filter((item) => ownedSet.has(item.id) || (!item.secret && (!item.season || item.season <= month)))
		.sort((a, b) => Number(b.id.endsWith("_custom")) - Number(a.id.endsWith("_custom")));
}

export function isSecretShopItem(itemId: string): boolean {
	return SHOP_ITEM_MAP.get(itemId)?.secret === true;
}

export function calculateCoinsForScore(score: number): number {
	return Math.max(0, Math.floor(score / 25));
}

export function normalizeShopState(value: Partial<ShopState> | null | undefined): ShopState {
	const fallback = createDefaultShopState();
	if (!value) return fallback;

	const ownedSet = new Set([
		...FREE_SHOP_ITEM_IDS,
		...(Array.isArray(value.ownedItemIds) ? value.ownedItemIds.filter((id) => SHOP_ITEM_MAP.has(id)) : []),
	]);

	const equipped = { ...fallback.equipped };
	if (value.equipped) {
		for (const category of Object.keys(equipped) as ShopCategory[]) {
			const itemId = value.equipped[category];
			const item = itemId ? SHOP_ITEM_MAP.get(itemId) : undefined;
			if (item && item.category === category && ownedSet.has(itemId)) {
				equipped[category] = itemId;
			}
		}
	}

	const savedBalance = Math.max(0, Math.floor(Number(value.balance) || 0));
	const starterGrantClaimed = value.starterGrantClaimed === true;
	const updatedAt = Number.isFinite(Number(value.updatedAt)) ? Math.max(0, Number(value.updatedAt)) : 0;
	const dirtyProfileFields = Array.isArray(value.dirtyProfileFields)
		? value.dirtyProfileFields.filter((field): field is ShopProfileField => (
			field === "coins" || field === "owned_item_ids" || field === "equipped"
		))
		: [];

	return {
		balance: starterGrantClaimed ? savedBalance : Math.max(savedBalance, STARTER_SHOP_COINS),
		ownedItemIds: [...ownedSet],
		equipped,
		starterGrantClaimed: true,
		pendingProfileSync: dirtyProfileFields.length > 0,
		dirtyProfileFields: [...new Set(dirtyProfileFields)],
		updatedAt,
	};
}

export async function loadShopState(): Promise<ShopState> {
	try {
		const raw = await AsyncStorage.getItem(SHOP_STATE_KEY);
		const loaded = normalizeShopState(raw ? JSON.parse(raw) : null);
		noteCoinBalance(loaded.balance);
		return loaded;
	} catch (error) {
		console.error("Error loading shop state:", error);
		return createDefaultShopState();
	}
}

export function afterCrownLoss(state: ShopState): ShopState {
	const dirtyProfileFields = state.dirtyProfileFields.filter(field => field !== "coins");
	return normalizeShopState({
		...state, balance: 0, starterGrantClaimed: true, updatedAt: Date.now(),
		dirtyProfileFields, pendingProfileSync: dirtyProfileFields.length > 0,
	});
}

export async function forfeitShopCoins(): Promise<ShopState> {
	const next = afterCrownLoss(await loadShopState());
	await saveShopState(next);
	return next;
}

export async function saveShopState(state: ShopState): Promise<void> {
	noteCoinBalance(state.balance);
	try {
		await AsyncStorage.setItem(SHOP_STATE_KEY, JSON.stringify(normalizeShopState(state)));
	} catch (error) {
		console.error("Error saving shop state:", error);
	}
}

export function purchaseShopItem(state: ShopState, itemId: string): { ok: boolean; state: ShopState; error?: string } {
	const item = getShopItem(itemId);
	const current = normalizeShopState(state);
	if (!item) {
		return { ok: false, state: current, error: "Unknown item." };
	}

	if (current.ownedItemIds.includes(item.id)) {
		return { ok: true, state: current };
	}

	if (item.secret) {
		return { ok: false, state: current, error: "Find this secret first." };
	}

	if (item.chestOnly) {
		return { ok: false, state: current, error: "Only chests give this item." };
	}

	if (current.balance < item.price) {
		return { ok: false, state: current, error: "Not enough coins." };
	}

	return {
		ok: true,
		state: {
			...current,
			balance: current.balance - item.price,
			ownedItemIds: [...current.ownedItemIds, item.id],
		},
	};
}

export function equipShopItem(state: ShopState, itemId: string): { ok: boolean; state: ShopState; error?: string } {
	const item = getShopItem(itemId);
	const current = normalizeShopState(state);
	if (!item) {
		return { ok: false, state: current, error: "Unknown item." };
	}

	if (!current.ownedItemIds.includes(item.id)) {
		return { ok: false, state: current, error: "Buy this item first." };
	}

	return {
		ok: true,
		state: {
			...current,
			equipped: {
				...current.equipped,
				[item.category]: item.id,
			},
		},
	};
}

export function addCoinsToShopState(state: ShopState, coins: number): ShopState {
	const current = normalizeShopState(state);
	return {
		...current,
		balance: current.balance + Math.max(0, Math.floor(coins)),
	};
}

export function getEquippedShopItem(state: ShopState, category: ShopCategory): ShopItem {
	const current = normalizeShopState(state);
	return getShopItem(current.equipped[category]) ?? getShopItem(DEFAULT_EQUIPPED_COSMETICS[category])!;
}

export function getBackgroundGradient(itemId: string): [string, string, string] | undefined {
	return getShopItem(itemId)?.gradient;
}

export function getBackgroundScene(itemId: string): BackgroundScene {
	return getShopItem(itemId)?.scene ?? "classic";
}

export function getBackgroundParticleConfig(itemId: string) {
	const scene = getBackgroundScene(itemId);
	return scene === "classic"
		? { count: 8, blockSize: 22, maxOpacity: 0.65 }
		: { count: 6, blockSize: 22, maxOpacity: 0.48 };
}

interface MergeShopStateOptions {
	preferRemoteBalance?: boolean;
	preferRemoteOwnedItems?: boolean;
	preferRemoteEquipped?: boolean;
}

export function mergeShopStates(
	localState: ShopState,
	remoteState: Partial<ShopState> | null | undefined,
	options: MergeShopStateOptions = {}
): ShopState {
	const local = normalizeShopState(localState);
	if (!remoteState) return local;

	const remote = normalizeShopState(remoteState);
	const ownedSet = options.preferRemoteOwnedItems
		? new Set(remote.ownedItemIds)
		: new Set([...local.ownedItemIds, ...remote.ownedItemIds]);
	
	const localNewer = local.updatedAt >= remote.updatedAt;

	return normalizeShopState({
		balance: options.preferRemoteBalance ? remote.balance : localNewer ? local.balance : remote.balance,
		ownedItemIds: [...ownedSet],
		equipped: options.preferRemoteEquipped ? remote.equipped : local.equipped,
		starterGrantClaimed: true,
		pendingProfileSync: local.pendingProfileSync,
		dirtyProfileFields: local.dirtyProfileFields,
		updatedAt: Math.max(local.updatedAt, remote.updatedAt),
	});
}

function hasDirtyProfileField(state: ShopState, field: ShopProfileField): boolean {
	return state.dirtyProfileFields.includes(field);
}

export function shouldPushLocalShopField(
	localState: ShopState,
	remoteState: Partial<ShopState> | null | undefined,
	field: ShopProfileField
): boolean {
	const local = normalizeShopState(localState);
	if (!remoteState) return true;
	if (!hasDirtyProfileField(local, field)) return false;

	const remote = normalizeShopState(remoteState);
	return local.updatedAt >= remote.updatedAt;
}

export function shouldPushLocalShopBalance(
	localState: ShopState,
	remoteState: Partial<ShopState> | null | undefined
): boolean {
	return shouldPushLocalShopField(localState, remoteState, "coins");
}

interface ShopSyncIdentity {
	playerName: string;
	playerId: string | null;
}

interface RemoteShopProfile {
	id?: string;
	player_name?: string;
	player_id?: string | null;
	coins?: number | null;
	owned_item_ids?: string[] | null;
	equipped?: Partial<EquippedCosmetics> | null;
	updated_at?: string | null;
}

async function getShopSyncIdentity(): Promise<ShopSyncIdentity | null> {
	// Since 2.0 only a signed-in account can write its profile row; guests keep their shop state on the device and skip the sync.
	const { data: sessionData } = await getAccountSession();
	if (!sessionData.session) return null;
	const [rawName, playerId] = await Promise.all([
		AsyncStorage.getItem(PLAYER_NAME_KEY),
		AsyncStorage.getItem(PLAYER_ID_KEY),
	]);
	const playerName = (rawName || "").trim();
	if (!playerName) return null;

	return {
		playerName,
		playerId: playerId || null,
	};
}

function profileToShopState(profile: RemoteShopProfile | null | undefined): Partial<ShopState> | null {
	if (!profile) return null;

	return {
		balance: Math.max(0, Math.floor(Number(profile.coins) || 0)),
		ownedItemIds: Array.isArray(profile.owned_item_ids) ? profile.owned_item_ids : [],
		equipped: profile.equipped as EquippedCosmetics | undefined,
		starterGrantClaimed: true,
		pendingProfileSync: false,
		dirtyProfileFields: [],
		updatedAt: profile.updated_at ? new Date(profile.updated_at).getTime() : 0,
	};
}

function escapeIlike(value: string): string {
	return value.replace(/[%_]/g, "\\$&");
}

function areStringSetsEqual(a: string[], b: string[]): boolean {
	const setA = new Set(a);
	const setB = new Set(b);
	if (setA.size !== setB.size) return false;
	for (const value of setA) {
		if (!setB.has(value)) return false;
	}
	return true;
}

function areEquippedCosmeticsEqual(a: EquippedCosmetics, b: Partial<EquippedCosmetics> | null | undefined): boolean {
	if (!b) return false;
	return (Object.keys(DEFAULT_EQUIPPED_COSMETICS) as ShopCategory[])
		.every((category) => a[category] === b[category]);
}

export async function syncShopStateWithProfile(localState: ShopState): Promise<{ status: "synced" | "skipped" | "failed"; state: ShopState }> {
	const local = normalizeShopState(localState);

	try {
		if (!(await settleCrownLoss())) return { status: "failed", state: local };
		const identity = await getShopSyncIdentity();
		if (!identity) {
			return { status: "skipped", state: local };
		}

		const { data: profiles, error: fetchError } = await supabase
			.from("profiles")
			.select("id, player_name, player_id, coins, owned_item_ids, equipped, updated_at")
			.ilike("player_name", escapeIlike(identity.playerName))
			.limit(1);

		if (fetchError) {
			console.error("Error fetching shop profile:", fetchError);
			return { status: "failed", state: local };
		}

		const profile = profiles?.[0] as RemoteShopProfile | undefined;
		const dirtyFields = new Set(local.dirtyProfileFields);
		const hasUnsyncedLocalChanges = dirtyFields.size > 0;
		const remoteState = profileToShopState(profile);
		const shouldWriteBalance = shouldPushLocalShopBalance(local, remoteState);
		const shouldWriteOwnedItems = shouldPushLocalShopField(local, remoteState, "owned_item_ids");
		const shouldWriteEquipped = shouldPushLocalShopField(local, remoteState, "equipped");
		const merged = {
			...mergeShopStates(local, remoteState, {
				preferRemoteBalance: Boolean(profile && !shouldWriteBalance),
				preferRemoteOwnedItems: Boolean(profile && !shouldWriteOwnedItems),
				preferRemoteEquipped: Boolean(profile && !shouldWriteEquipped),
			}),
			pendingProfileSync: false,
			dirtyProfileFields: [],
			updatedAt: Math.max(local.updatedAt, remoteState?.updatedAt || 0),
		};

		if (profile?.id && !hasUnsyncedLocalChanges) {
			const cleanState = normalizeShopState(merged);
			await saveShopState(cleanState);
			return { status: "synced", state: cleanState };
		}

		const payload: Partial<{
			coins: number;
			owned_item_ids: string[];
			equipped: EquippedCosmetics;
		}> = {};

		if (shouldWriteBalance) {
			payload.coins = merged.balance;
		}

		const remoteOwnedItemIds = Array.isArray(profile?.owned_item_ids) ? profile!.owned_item_ids! : [];
		if ((!profile?.id || shouldWriteOwnedItems) && !areStringSetsEqual(merged.ownedItemIds, remoteOwnedItemIds)) {
			payload.owned_item_ids = merged.ownedItemIds;
		}

		if ((!profile?.id || shouldWriteEquipped) && !areEquippedCosmeticsEqual(merged.equipped, profile?.equipped)) {
			payload.equipped = merged.equipped;
		}

		if (profile?.id && Object.keys(payload).length === 0) {
			const cleanState = normalizeShopState(merged);
			await saveShopState(cleanState);
			return { status: "synced", state: cleanState };
		}

		const selectColumns = "id, player_name, player_id, coins, owned_item_ids, equipped, updated_at";
		const writeResult = profile?.id
			? await supabase.from("profiles").update(payload).eq("id", profile.id).select(selectColumns).single()
			: await supabase.from("profiles").insert({ ...payload, player_name: identity.playerName, player_id: identity.playerId }).select(selectColumns).single();

		if (writeResult.error) {
			console.error("Error saving shop profile:", writeResult.error);
			return { status: "failed", state: local };
		}

		const savedRemoteState = profileToShopState(writeResult.data as RemoteShopProfile | null);
		const syncedState = normalizeShopState({
			...mergeShopStates(merged, savedRemoteState, {
				preferRemoteBalance: true,
				preferRemoteOwnedItems: true,
				preferRemoteEquipped: true,
			}),
			pendingProfileSync: false,
			dirtyProfileFields: [],
			updatedAt: savedRemoteState?.updatedAt || merged.updatedAt || Date.now(),
		});

		await saveShopState(syncedState);
		return { status: "synced", state: syncedState };
	} catch (error) {
		console.error("Error syncing shop profile:", error);
		return { status: "failed", state: local };
	}
}

export type ServerPurchaseResult =
	| { kind: "guest" }
	| { kind: "offline" }
	| { kind: "result"; status: string; coins: number | null; ownedItemIds: string[] | null };

/** Buys with the coins stored on the server. Guests have no server profile and keep the local flow. */
export async function purchaseShopItemOnServer(itemId: string): Promise<ServerPurchaseResult> {
	try {
		const { data: { session } } = await getAccountSession();
		if (!session?.user) return { kind: "guest" };
		// no network: answer at once instead of waiting for the request to fail
		if (!(await isOnline())) return { kind: "offline" };

		const { data, error } = await supabase.rpc("purchase_shop_item", { p_item_id: itemId });
		if (error || !data || typeof data !== "object") return { kind: "offline" };

		const payload = data as { status?: unknown; coins?: unknown; owned_item_ids?: unknown };
		return {
			kind: "result",
			status: typeof payload.status === "string" ? payload.status : "invalid",
			coins: typeof payload.coins === "number" ? payload.coins : null,
			ownedItemIds: Array.isArray(payload.owned_item_ids) ? (payload.owned_item_ids as string[]) : null,
		};
	} catch {
		return { kind: "offline" };
	}
}

/** The error a purchase returns without a network; the shop screen shows its own translated text for it. */
export const SHOP_OFFLINE_ERROR = "You need to be online to buy items.";

const SERVER_PURCHASE_ERRORS: Record<string, string> = {
	not_enough_coins: "Not enough coins.",
	not_for_sale: "Find this secret first.",
	unknown_item: "Unknown item.",
	no_profile: "Your account has no profile yet. Play a game first.",
};

export function useShopState() {
	const [state, setState] = useAtom(shopStateAtom);

	const inferDirtyFields = useCallback((next: ShopState): ShopProfileField[] => {
		const current = normalizeShopState(state);
		const candidate = normalizeShopState(next);
		const fields: ShopProfileField[] = [];
		if (candidate.balance !== current.balance) fields.push("coins");
		if (!areStringSetsEqual(candidate.ownedItemIds, current.ownedItemIds)) fields.push("owned_item_ids");
		if (!areEquippedCosmeticsEqual(candidate.equipped, current.equipped)) fields.push("equipped");
		return fields;
	}, [state]);

	const commit = useCallback(async (next: ShopState, changedFields?: ShopProfileField[]) => {
		const dirtyProfileFields = [...new Set(changedFields ?? inferDirtyFields(next))];
		const normalized = normalizeShopState({
			...next,
			pendingProfileSync: dirtyProfileFields.length > 0,
			dirtyProfileFields,
			updatedAt: Date.now()
		});
		setState(normalized);
		await saveShopState(normalized);
		const syncResult = await syncShopStateWithProfile(normalized);
		if (syncResult.status === "synced") {
			setState(syncResult.state);
			return syncResult.state;
		}
		return normalized;
	}, [inferDirtyFields, setState]);

	const reload = useCallback(async () => {
		const next = await loadShopState();
		setState(next);
		return next;
	}, [setState]);

	// Signed-in players buy with the server's coins (the server owns the price list and the inventory);
	// guests keep the local flow. Returns the state to continue from, or an error.
	const buyOnServer = useCallback(async (itemId: string, local: { ok: boolean; state: ShopState; error?: string }): Promise<{ ok: boolean; state: ShopState; error?: string }> => {
		if (!local.ok) return local;
		const current = normalizeShopState(state);
		if (current.ownedItemIds.includes(itemId)) return local;

		let server = await purchaseShopItemOnServer(itemId);
		if (server.kind === "guest") {
			await commit(local.state, ["coins", "owned_item_ids"]);
			track("shop_purchase", { item: itemId, price: getShopItem(itemId)?.price ?? null });
			return local;
		}
		if (server.kind === "result" && server.status === "not_enough_coins") {
			// Coins earned on this device may not have reached the server yet: push them and try once more.
			await syncShopStateWithProfile(normalizeShopState({ ...current, pendingProfileSync: true, dirtyProfileFields: ["coins"] }));
			server = await purchaseShopItemOnServer(itemId);
		}
		if (server.kind === "offline") {
			return { ok: false, state: current, error: SHOP_OFFLINE_ERROR };
		}
		if (server.kind === "guest") return local;
		if (server.status !== "purchased" && server.status !== "owned") {
			return { ok: false, state: current, error: SERVER_PURCHASE_ERRORS[server.status] ?? "Could not buy this item." };
		}

		const bought = normalizeShopState({
			...current,
			balance: server.coins ?? current.balance,
			ownedItemIds: server.ownedItemIds ?? [...current.ownedItemIds, itemId],
			pendingProfileSync: false,
			dirtyProfileFields: [],
			updatedAt: Date.now(),
		});
		setState(bought);
		await saveShopState(bought);
		track("shop_purchase", { item: itemId, price: getShopItem(itemId)?.price ?? null });
		return { ok: true, state: bought };
	}, [commit, setState, state]);

	const purchase = useCallback(async (itemId: string) => {
		return buyOnServer(itemId, purchaseShopItem(state, itemId));
	}, [buyOnServer, state]);

	const equip = useCallback(async (itemId: string) => {
		const result = equipShopItem(state, itemId);
		if (result.ok) {
			await commit(result.state, ["equipped"]);
		}
		return result;
	}, [commit, state]);

	const purchaseAndEquip = useCallback(async (itemId: string) => {
		const purchaseResult = await buyOnServer(itemId, purchaseShopItem(state, itemId));
		if (!purchaseResult.ok) {
			return purchaseResult;
		}
		const equipResult = equipShopItem(purchaseResult.state, itemId);
		if (!equipResult.ok) {
			return equipResult;
		}
		await commit(equipResult.state, ["equipped"]);
		return equipResult;
	}, [buyOnServer, commit, state]);

	const awardCoins = useCallback(async (score: number, bonus: number = 0) => {
		const coins = calculateCoinsForScore(score) + Math.max(0, Math.floor(bonus));
		if (coins <= 0) return 0;

		const latest = await loadShopState();
		await commit(addCoinsToShopState(latest, coins), ["coins"]);
		return coins;
	}, [commit]);

	return {
		state,
		reload,
		purchase,
		equip,
		purchaseAndEquip,
		awardCoins,
		commit,
	};
}

export function useShopBootstrap() {
	const [, setState] = useAtom(shopStateAtom);
	const setLoaded = useSetAtom(shopLoadedAtom);

	useEffect(() => {
		loadShopState().then(async (local) => {
			setState(local);
			setLoaded(true);
			const syncResult = await syncShopStateWithProfile(local);
			if (syncResult.status === "synced") {
				setState(syncResult.state);
			}
		});
	}, [setState, setLoaded]);
}
