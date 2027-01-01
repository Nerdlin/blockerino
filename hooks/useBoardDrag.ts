import { useMemo } from "react";
import { Platform } from "react-native";
import { PointerType, State } from "react-native-gesture-handler";
import { ReduceMotion, SharedValue, useSharedValue } from "react-native-reanimated";
import type { DndProviderProps, Rectangle } from "@mgcrea/react-native-dnd";
import { Board, createPossibleBoardSpots, emptyPossibleBoardSpots, getPlacementPreview, PlacementPreview, PossibleBoardSpots, useGameSizes, XYPoint } from "@/constants/Board";
import type { Hand } from "@/constants/Hand";
import { movedBeyondDropTarget, useWebDragRelease } from "./useWebDragRelease";

/** The cells of the board are drop targets named by their place. */
export function cellId(x: number, y: number): string {
	return `${x},${y}`;
}

function cellOf(id: unknown): XYPoint | null {
	"worklet";
	const [x, y] = String(id ?? "").split(",").map((part) => (part === "" ? NaN : Number(part)));
	return Number.isInteger(x) && Number.isInteger(y) ? { x, y } : null;
}

/** A figure that was let go beside the board flies back at once, without swinging. */
const FLY_BACK = { mass: 1, stiffness: 500, damping: 1, overshootClamping: true, restDisplacementThreshold: 0.01, restSpeedThreshold: 0.01, reduceMotion: ReduceMotion.Never };

interface BoardDragOptions {
	board: SharedValue<Board>;
	hand: SharedValue<Hand>;
	boardLength: number;
	/** The figure was let go over a cell where it may fit; null when it was let go beside the board. */
	onDrop: (place: number, cell: XYPoint | null) => void;
	/** The figure hovers over another cell now (null: over none it fits in), or is not dragged any more. A worklet. */
	onHover?: (place: number | null, cell: XYPoint | null) => void;
	/** Another cell for the one under the figure (the first lesson draws it to its place). A worklet. */
	steer?: (place: number, cell: XYPoint | null) => XYPoint | null;
}

/** Dragging a figure from the hand to the board, the same in a solo game and in a duel. */
export function useBoardDrag({ board, hand, boardLength, onDrop, onHover, steer }: BoardDragOptions) {
	const { GRID_BLOCK_SIZE, HITBOX_SIZE, DRAG_JUMP_LENGTH } = useGameSizes(boardLength);
	/** The place in the hand of the figure under the finger. */
	const draggingPiece = useSharedValue<number | null>(null);
	const possibleBoardDropSpots = useSharedValue<PossibleBoardSpots>(useMemo(() => emptyPossibleBoardSpots(boardLength), [boardLength]));
	const placementPreview = useSharedValue<PlacementPreview | null>(null);
	const target = useSharedValue<string | null>(null);
	const { lastUpdate, releasedAt } = useWebDragRelease(draggingPiece);

	/** Nothing is dragged: no targets, no preview. */
	const release = () => {
		"worklet";
		draggingPiece.value = null;
		target.value = null;
		placementPreview.value = null;
		possibleBoardDropSpots.value = emptyPossibleBoardSpots(boardLength);
		onHover?.(null, null);
	};

	const onBegin: DndProviderProps["onBegin"] = (_event, { activeId }) => {
		"worklet";
		placementPreview.value = null;
		target.value = null;
		lastUpdate.value = null;
		releasedAt.value = null;
		const place = Number(activeId);
		const piece = hand.value[place];
		if (!piece) return;
		draggingPiece.value = place;
		possibleBoardDropSpots.value = createPossibleBoardSpots(board.value, piece);
	};

	const onUpdate: DndProviderProps["onUpdate"] = (event, { droppableActiveId }) => {
		"worklet";
		const place = draggingPiece.value;
		if (place === null) return;
		if (Platform.OS === "web" && event.pointerType === PointerType.MOUSE) lastUpdate.value = { x: event.absoluteX, y: event.absoluteY };
		const id = droppableActiveId == null ? null : String(droppableActiveId);
		if (id === target.value) return;
		target.value = id;

		const piece = hand.value[place];
		const cell = steer ? steer(place, cellOf(id)) : cellOf(id);
		const fits = piece && cell && possibleBoardDropSpots.value[cell.y]?.[cell.x] === 1;
		placementPreview.value = fits ? getPlacementPreview(board.value, piece, cell.x, cell.y) : null;
		onHover?.(place, fits ? cell : null);
	};

	const onDragEnd: DndProviderProps["onDragEnd"] = ({ over }) => {
		"worklet";
		const place = draggingPiece.value;
		if (place === null) return;
		const under = over ? cellOf(over.id) : null;
		if (under || !over) onDrop(place, steer ? steer(place, under) : under);
		release();
	};

	const onFinalize: DndProviderProps["onFinalize"] = ({ state }) => {
		"worklet";
		placementPreview.value = null;
		target.value = null;
		// a gesture that was broken off, or a mouse that left the target before the drag heard of it, drops nothing
		const slipped = Platform.OS === "web" && movedBeyondDropTarget(lastUpdate.value, releasedAt.value, GRID_BLOCK_SIZE + HITBOX_SIZE);
		if (state !== State.END || slipped) release();
	};

	/** The top left block of the figure decides where it lands; it floats above the finger, so it is looked for higher up. */
	const shouldDropWorklet = (figure: Rectangle, cell: Rectangle) => {
		"worklet";
		if (cell.width === 0 && cell.height === 0) return false;
		const left = figure.x;
		const top = figure.y - DRAG_JUMP_LENGTH;
		const apartX = left >= cell.x + cell.width || left + GRID_BLOCK_SIZE <= cell.x;
		const apartY = top >= cell.y + cell.height || top + GRID_BLOCK_SIZE <= cell.y;
		return !apartX && !apartY;
	};

	return {
		draggingPiece,
		possibleBoardDropSpots,
		placementPreview,
		release,
		/** For the DndProvider around the board and the hand. */
		dnd: { onBegin, onUpdate, onDragEnd, onFinalize, shouldDropWorklet, springConfig: FLY_BACK },
	};
}
