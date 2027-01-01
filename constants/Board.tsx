import { BLOCK_COLORS, Color } from "./Color";
import { getRandomPieceColor, PieceData } from "./Piece";
import { Platform, useWindowDimensions } from 'react-native';
import React from "react";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { useAppStateValue, GameModeType, MenuStateType } from "@/hooks/useAppState";
import { Hand, makeSeededPrng } from "./Hand";

export interface GameSizeInput {
  width: number;
  height: number;
  boardLength: number;
  isMultiplayer?: boolean;
  /** Height taken by panels that only this mode has above its board. */
  extraHeight?: number;
}

// A dragged piece floats above the finger so the finger does not hide it. A mouse pointer hides nothing, and a piece
// floating a hand-width above the cursor looks as if it was grabbed off-centre, so with a mouse it stays under the cursor.
const HAS_FINE_POINTER = Platform.OS === "web" && typeof window !== "undefined" && typeof window.matchMedia === "function"
  && window.matchMedia("(pointer: fine)").matches;

export function calculateGameSizes({
  width,
  height,
  boardLength,
  isMultiplayer = false,
  extraHeight = 0,
}: GameSizeInput) {
  const isMobile = width < 600 || height < 760;
  const horizontalPadding = isMobile ? 24 : 32;
  const maxGridWidth = Math.max(160, width - horizontalPadding);
  const calculatedBlockSizeWidth = Math.floor(maxGridWidth / boardLength);

  const reservedHeight = isMultiplayer
    ? (isMobile ? (boardLength === 10 ? 560 : 515) : 390)
    : (isMobile ? (boardLength === 10 ? 300 : 250) : 280);
  const maxGridHeight = Math.max(160, height - reservedHeight - extraHeight);
  const calculatedBlockSizeHeight = Math.floor(maxGridHeight / boardLength);

  const isLargeScreen = width >= 900 && height >= 900;
  const idealBlockSize = isMobile && isMultiplayer ? 42 : (isLargeScreen ? 64 : 46);
  const minBlockSize = isMobile && isMultiplayer ? 16 : 18;
  const gridBlockSize = Math.max(
    minBlockSize,
    Math.min(idealBlockSize, calculatedBlockSizeWidth, calculatedBlockSizeHeight)
  );

  const scaleRatio = gridBlockSize / 46;
  let handScale = isMobile && boardLength === 10 ? 0.62 : (isMobile ? 0.72 : 1.0);

  // A solo phone game is usually limited by the width, so a tall screen has room left under the board. The hand
  // takes part of it: bigger pieces (never wider than the screen, never bigger than the desktop hand) and a wider gap
  // under the board. Only the size of the hand changes; the drag maths reads the measured layouts.
  const spareHeight = Math.max(0, maxGridHeight - gridBlockSize * boardLength);
  let handGap: number | null = null;
  if (isMobile && !isMultiplayer) {
    const handCount = boardLength === 10 ? 5 : 3;
    const baseSlot = 5 * 22 * scaleRatio * handScale;
    // up to 0.7 of a board cell per hand block, and never wider than the screen allows for the whole hand
    const maxSlot = Math.min((width - 16) / handCount, 5 * 0.7 * gridBlockSize);
    const wantedSlot = baseSlot + spareHeight * 0.8;
    const slot = Math.max(baseSlot, Math.min(wantedSlot, maxSlot));
    handScale *= slot / baseSlot;
    // the hand sits in the middle of the free space under the board: what the bigger pieces take is not free any more
    const freeAfterGrowth = Math.max(0, spareHeight - (slot - baseSlot));
    handGap = Math.min(110, 26 + freeAfterGrowth * 0.5);
  }

  return {
    GRID_BLOCK_SIZE: gridBlockSize,
    HAND_GAP: handGap,
    HAND_BLOCK_SIZE: 22 * scaleRatio * handScale,
    HITBOX_SIZE: Math.max(6, 12 * scaleRatio),
    DRAG_JUMP_LENGTH: HAS_FINE_POINTER ? 0 : 116 * scaleRatio
  };
}

// The Siege has the strip of the camp, the line of the night and a taller head above the board. They count with the bars of the
// system: without that the column was taller than a phone, and what stuck out at the top was the score.
export const SIEGE_PANELS = { head: 10, strip: 122, night: 64 };
/** Below this height there is no room for the strip of the camp. */
export const SIEGE_STRIP_FROM = 700;
/** What the usual reserve over and under a board has to spare. */
const SPARE = 40;
export const siegePanels = (height: number, bars = 0) => bars - SPARE + SIEGE_PANELS.night + (height < SIEGE_STRIP_FROM ? 0 : SIEGE_PANELS.head + SIEGE_PANELS.strip);

export function useGameSizes(boardLength: number) {
  const { width, height } = useWindowDimensions();
  const appState = useAppStateValue();
  const isMultiplayer = Boolean(appState?.containsState(MenuStateType.MULTIPLAYER_GAME));
  const insets = React.useContext(SafeAreaInsetsContext);
  const isSiege = Boolean(appState?.containsState(GameModeType.Siege));

  return calculateGameSizes({
    width,
    height,
    boardLength,
    isMultiplayer,
    extraHeight: isSiege ? siegePanels(height, (insets?.top ?? 0) + (insets?.bottom ?? 0)) : 0,
  });
}

export interface XYPoint {
	x: number;
	y: number;
}

/** What a cell shows. Saved games and duels send these numbers: the order stays, also of the hover states of old saves. */
export enum BoardBlockType {
	EMPTY,
	HOVERED,
	HOVERED_BREAK_FILLED,
	HOVERED_BREAK_EMPTY,
	FILLED,
}

/** One cell: its own colour, and the colour it takes while a line through it is about to go. */
export interface BoardBlock {
	color: Color;
	hoveredBreakColor: Color;
	blockType: BoardBlockType;
}

/** Rows of cells, the top row first: board[y][x]. */
export type Board = BoardBlock[][];

export interface ClearedLines {
	rows: number[];
	columns: number[];
}

export type PlacementPreview = XYPoint & ClearedLines;

/** 1 where the figure in the hand fits with its top left corner, 0 elsewhere. */
export type PossibleBoardSpots = number[][];

function square<T>(size: number, cell: (x: number, y: number) => T): T[][] {
	"worklet";
	return Array.from({ length: size }, (_, y) => Array.from({ length: size }, (__, x) => cell(x, y)));
}

export function cloneBoard(board: Board): Board {
	"worklet";
	return board.map((row) => row.map(({ blockType, color, hoveredBreakColor }) => ({
		blockType,
		color: { r: color.r, g: color.g, b: color.b },
		hoveredBreakColor: { r: hoveredBreakColor.r, g: hoveredBreakColor.g, b: hoveredBreakColor.b },
	})));
}

/** An empty board whose cells already have a colour: the board lights up with them when a game opens. */
export function newEmptyBoard(boardLength: number): Board {
	return square(boardLength, () => ({
		blockType: BoardBlockType.EMPTY,
		color: getRandomPieceColor(),
		hoveredBreakColor: { r: 0, g: 0, b: 0 },
	}));
}

export function createSeededBoard(boardLength: number, seedNum: number, minBlocks: number = 10, maxBlocks: number = 15): Board {
  const board = newEmptyBoard(boardLength);
  const prng = makeSeededPrng(seedNum);
  
  // Prefill with 10 to 15 blocks
  const numBlocks = prng.nextInt(minBlocks, maxBlocks);
  
  const rowCounts = new Array(boardLength).fill(0);
  const colCounts = new Array(boardLength).fill(0);
  
  const colors = BLOCK_COLORS;

  let placed = 0;
  let attempts = 0;
  while (placed < numBlocks && attempts < 1000) {
    attempts++;
    const x = prng.nextInt(0, boardLength - 1);
    const y = prng.nextInt(0, boardLength - 1);
    
    if (board[y][x].blockType === BoardBlockType.EMPTY) {
      if (rowCounts[y] < boardLength - 2 && colCounts[x] < boardLength - 2) {
        const colorIdx = prng.nextInt(0, colors.length - 1);
        board[y][x].blockType = BoardBlockType.FILLED;
        board[y][x].color = { ...colors[colorIdx] };
        rowCounts[y]++;
        colCounts[x]++;
        placed++;
      }
    }
  }
  return board;
}

export function emptyPossibleBoardSpots(boardLength: number): PossibleBoardSpots {
	"worklet";
	return square(boardLength, () => 0);
}

/** Does the figure fit with its top left corner in this cell: inside the board and over no filled cell. */
export function canPlacePiece(board: Board, piece: PieceData, x: number, y: number): boolean {
	"worklet";
	const { matrix } = piece;
	const fitsInside = Number.isInteger(x) && Number.isInteger(y) && Math.min(x, y) >= 0
		&& y + matrix.length <= board.length && x + matrix[0].length <= board.length;
	return fitsInside && !matrix.some((cells, dy) => cells.some(
		(cell, dx) => cell === 1 && board[y + dy][x + dx].blockType === BoardBlockType.FILLED,
	));
}

export function createPossibleBoardSpots(board: Board, piece: PieceData | null): PossibleBoardSpots {
	"worklet";
	if (!piece) return [];
	return square(board.length, (x, y) => (canPlacePiece(board, piece, x, y) ? 1 : 0));
}

export function hasAnyPossibleMove(board: Board, hand: Hand): boolean {
	"worklet";
	return hand.some((piece) => piece !== null && piece !== undefined
		&& board.some((row, y) => row.some((_, x) => canPlacePiece(board, piece, x, y))));
}

/** Turns the hover states of an old save back into plain cells. Changes the board it is given. */
export function clearHoverBlocks(board: Board): Board {
	"worklet";
	for (const row of board) {
		for (const cell of row) {
			const isSolid = cell.blockType === BoardBlockType.FILLED || cell.blockType === BoardBlockType.HOVERED_BREAK_FILLED;
			cell.blockType = isSolid ? BoardBlockType.FILLED : BoardBlockType.EMPTY;
		}
	}
	return board;
}

/** Puts the figure down. Changes the board it is given; whether the figure fits is the caller's question. */
export function placePieceOntoBoard(board: Board, piece: PieceData, dropX: number, dropY: number, blockType: BoardBlockType) {
	"worklet";
	piece.matrix.forEach((cells, dy) => cells.forEach((cell, dx) => {
		if (cell < 1) return;
		const target = board[dropY + dy][dropX + dx];
		target.blockType = blockType;
		target.color = piece.color;
	}));
}

/** The lines that would be full if `isFull` told the truth about every cell. */
function fullLines(size: number, isFull: (x: number, y: number) => boolean): ClearedLines {
	"worklet";
	const lines = Array.from({ length: size }, (_, i) => i);
	return {
		rows: lines.filter((y) => lines.every((x) => isFull(x, y))),
		columns: lines.filter((x) => lines.every((y) => isFull(x, y))),
	};
}

/** The lines the figure would clear if it were put here. The board stays as it is. */
export function getPlacementPreview(board: Board, piece: PieceData, x: number, y: number): PlacementPreview {
	"worklet";
	const { matrix } = piece;
	const { rows, columns } = fullLines(board.length, (cx, cy) => board[cy][cx].blockType === BoardBlockType.FILLED
		|| (matrix[cy - y]?.[cx - x] ?? 0) >= 1);
	// a line the figure does not touch is not its doing
	return {
		x,
		y,
		rows: rows.filter((row) => row >= y && row < y + matrix.length),
		columns: columns.filter((column) => column >= x && column < x + matrix[0].length),
	};
}

/** Empties every full line, says how many there were and, when asked, which. Changes the board it is given. */
export function breakLines(board: Board, cleared?: ClearedLines): number {
	"worklet";
	const { rows, columns } = fullLines(board.length, (x, y) => board[y][x].blockType === BoardBlockType.FILLED);
	const count = rows.length + columns.length;
	if (count === 0) return 0;
	if (cleared) {
		cleared.rows = rows;
		cleared.columns = columns;
	}
	board.forEach((row, y) => row.forEach((cell, x) => {
		if (rows.includes(y) || columns.includes(x)) cell.blockType = BoardBlockType.EMPTY;
	}));
	return count;
}

export function isBoardEmpty(board: Board): boolean {
	"worklet";
	return board.every((row) => row.every((cell) => cell.blockType === BoardBlockType.EMPTY));
}
