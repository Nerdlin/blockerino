import { ComponentProps, memo } from "react";
import { useGameSizes } from "@/constants/Board";
import { Hand } from "@/constants/Hand";
import { bombPiecesData, createFilledBlockStyle, getPieceSkinColor, PieceData, piecesData } from "@/constants/Piece";
import SkinnedBlock from "../SkinnedBlock";
import { colorToHex, type Color } from "@/constants/Color";
import { getSkinKindId, skinBlockShape, skinCorners } from "@/constants/SkinFx";
import { textureOf } from "@/constants/SkinTextures";
import SkinTexture from "../SkinTexture";
import { SkinTrail, useReducedFx } from "../SkinFx";
import { getSkinAnim } from "@/constants/SkinAnimations";
import { shopStateAtom } from "@/constants/Shop";
import { useDraggable } from "@mgcrea/react-native-dnd";
import { useAtomValue } from "jotai";
import { LayoutChangeEvent, Platform, StyleSheet, View, ViewStyle, useWindowDimensions } from "react-native";
import Animated, { Easing, SharedValue, runOnJS, useAnimatedStyle, useAnimatedReaction, useDerivedValue, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

const NATIVE = Platform.OS !== "web";
function isJsFirstRun() {
	"worklet";
	return NATIVE && (globalThis as { __RUNTIME_KIND?: number }).__RUNTIME_KIND === 1;
}

type PieceCells = { color: Color; positions: { x: number; y: number }[] };
const MAX_CELLS = Math.max(...[...piecesData, ...bombPiecesData].map(({ matrix }) =>
	matrix.reduce((count, row) => count + row.filter((cell) => cell >= 1).length, 0)
));

function pieceCells(hand: Hand): (PieceCells | null)[] {
	"worklet";
	return hand.map((piece) => {
		if (!piece) return null;
		const positions: PieceCells["positions"] = [];
		for (let y = 0; y < piece.matrix.length; y++) {
			for (let x = 0; x < piece.matrix[y].length; x++) {
				if (piece.matrix[y][x] >= 1) positions.push({ x, y });
			}
		}
		return { color: piece.color, positions };
	});
}

/** A slot is a square of so many blocks, the longest figure fits into it. */
export const SLOT_BLOCKS = 5;

function HandBlock({ cells, initialPiece, slot, index, size, pieceSkinId }: {
	cells: SharedValue<(PieceCells | null)[]>;
	initialPiece: PieceCells | null;
	slot: number;
	index: number;
	size: number;
	pieceSkinId: string;
}) {
	const skinKind = getSkinKindId(pieceSkinId);
	const animatedStyle = useAnimatedStyle(() => {
		const piece = isJsFirstRun() ? initialPiece : cells.value[slot];
		const position = piece?.positions[index];
		if (!piece || !position) return { opacity: 0 };
		return {
			...createFilledBlockStyle(piece.color, 7, pieceSkinId),
			...skinBlockShape(skinKind, size, colorToHex(getPieceSkinColor(piece.color, pieceSkinId))),
			top: position.y * size,
			left: position.x * size,
			opacity: 1,
		};
	});

	return (
		<Animated.View style={[styles.block, { width: size, height: size }, animatedStyle]}>
			{skinKind !== 0 && textureOf(pieceSkinId) && (
				<View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }, skinCorners(skinKind, size)]}>
					<SkinTexture skinId={pieceSkinId} />
				</View>
			)}
		</Animated.View>
	);
}

/** The sizes of a hand. A figure is built as large as on the board and shrunk while it lies in its slot. */
interface HandSizes {
	block: number;
	slot: number;
	/** How small a resting figure is next to the same figure on the board. */
	rest: number;
	/** How far above the finger a carried figure floats. */
	float: number;
}

const HIDDEN: ViewStyle = { position: "absolute", top: 0, left: 0, width: 0, height: 0, opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] };

/** Where a figure is: `lift` goes 0..1 from its slot to the finger, `arrival` up to 1 when it has just been dealt. */
function figureStyle(piece: PieceData | null | undefined, { block, slot, rest, float }: HandSizes, carried: { x: number; y: number } | null, layer: number, lift: number, arrival: number): ViewStyle {
	"worklet";
	if (!piece) return HIDDEN;
	const width = piece.matrix[0].length * block;
	const height = piece.matrix.length * block;
	return {
		position: "absolute",
		// the middle of the figure lies on the middle of the slot; it is scaled around that point
		left: (slot - width) / 2,
		top: (slot - height) / 2,
		width,
		height,
		opacity: 1,
		zIndex: layer,
		transform: [
			{ translateX: carried ? carried.x : 0 },
			{ translateY: carried ? carried.y - float * lift : 0 },
			{ scale: (rest + (1 - rest) * lift) * arrival },
		],
	};
}

interface HandSlotProps {
	hand: SharedValue<Hand>;
	cells: SharedValue<(PieceCells | null)[]>;
	index: number;
	initialPiece: PieceData | null;
	initialCells: PieceCells | null;
	sizes: HandSizes;
	skinId: string;
	/** No motion of its own: the figure takes its sizes at once. */
	still: boolean;
	trail?: Omit<ComponentProps<typeof SkinTrail>, "offset" | "state">;
}

/** One place of the hand and the figure that can be dragged out of it. */
function HandSlot({ hand, cells, index, initialPiece, initialCells, sizes, skinId, still, trail }: HandSlotProps) {
	const { props, offset, state, setNodeLayout } = useDraggable({ id: String(index) });
	const lift = useSharedValue(0);
	const arrival = useSharedValue(1);

	// Another figure has another size: the drag library has to measure the slot again, once the new one is laid out.
	const measureAgain = () => {
		setTimeout(() => setNodeLayout(null as unknown as LayoutChangeEvent), 50);
	};

	useAnimatedReaction(() => hand.value[index], (piece, before) => {
		if (piece === before) return;
		runOnJS(measureAgain)();
		if (before === undefined) return;
		lift.value = 0;
		if (!piece || still) return;
		arrival.value = 0.5;
		arrival.value = withDelay(index * 45, withTiming(1, { duration: 200, easing: Easing.out(Easing.back(1.6)) }));
	}, [still]);

	useAnimatedReaction(() => state.value === "dragging", (held, before) => {
		if (held === (before ?? false)) return;
		if (held) arrival.value = 1;
		const target = held ? 1 : 0;
		lift.value = still ? target : withTiming(target, { duration: held ? 90 : 140, easing: Easing.out(Easing.quad) });
	}, [still]);

	const figure = useAnimatedStyle(() => {
		if (isJsFirstRun()) return figureStyle(initialPiece, sizes, null, 1, 0, 1);
		const held = state.value === "dragging";
		const moving = held || state.value === "acting";
		const carried = moving ? { x: offset.x.value, y: offset.y.value } : null;
		return figureStyle(hand.value[index], sizes, carried, held ? 999 : moving ? 998 : 1, lift.value, arrival.value);
	});

	const blocks = Math.max(MAX_CELLS, initialCells?.positions.length ?? 0);
	return (
		<View testID={`hand-slot-${index}`} style={[styles.slot, { width: sizes.slot, height: sizes.slot }]}>
			<Animated.View {...props} style={figure}>
				{Array.from({ length: blocks }, (_, block) => (
					<HandBlock key={block} cells={cells} initialPiece={initialCells} slot={index} index={block} size={sizes.block} pieceSkinId={skinId} />
				))}
			</Animated.View>
			{trail && <SkinTrail {...trail} offset={offset} state={state} />}
		</View>
	);
}

/** The air between the board and the hand where the sizes of the game do not name it. */
export function defaultGap(width: number, height: number): number {
	if (height < 700) return 36;
	return width < 600 ? 30 : 45;
}

/** The figures of this player, under the board. */
function HandPiecesView({ hand, boardSize }: { hand: SharedValue<Hand>; boardSize: number }) {
	const { GRID_BLOCK_SIZE, HAND_BLOCK_SIZE, HAND_GAP, DRAG_JUMP_LENGTH } = useGameSizes(boardSize);
	const { width, height } = useWindowDimensions();
	const skinId = useAtomValue(shopStateAtom).equipped.piece_skin;
	const anim = getSkinAnim(skinId);
	const still = useReducedFx();
	const dealt = hand.value;
	const dealtCells = pieceCells(dealt);
	const cells = useDerivedValue(() => (isJsFirstRun() ? dealtCells : pieceCells(hand.value)));

	const slot = HAND_BLOCK_SIZE * SLOT_BLOCKS;
	const sizes: HandSizes = { block: GRID_BLOCK_SIZE, slot, rest: HAND_BLOCK_SIZE / GRID_BLOCK_SIZE, float: DRAG_JUMP_LENGTH };

	return (
		<View style={[styles.hand, { zIndex: 20, height: slot, maxWidth: slot * dealt.length, marginTop: HAND_GAP ?? defaultGap(width, height) }]}>
			{dealt.map((piece, index) => (
				<HandSlot
					key={index}
					hand={hand}
					cells={cells}
					index={index}
					initialPiece={piece}
					initialCells={dealtCells[index]}
					sizes={sizes}
					skinId={skinId}
					still={still}
					trail={anim && !still ? { anim, skinId, hand, index, slotSize: slot, jump: DRAG_JUMP_LENGTH, gridSize: GRID_BLOCK_SIZE } : undefined}
				/>
			))}
		</View>
	);
}

/** Another player's hand, drawn in that player's skin (pieceSkinId); without one it falls back to this player's own. */
export function ReadOnlyHandPieces({ hand, boardSize, scale = 1, pieceSkinId }: { hand: Hand; boardSize: number; scale?: number; pieceSkinId?: string }) {
	const block = useGameSizes(boardSize).HAND_BLOCK_SIZE * scale;
	const ownSkin = useAtomValue(shopStateAtom).equipped.piece_skin;
	const slot = block * SLOT_BLOCKS;
	const pieces = hand ?? [];

	return (
		<View style={[styles.hand, { height: slot, maxWidth: slot * pieces.length, marginTop: 5 }]}>
			{pieceCells(pieces).map((figure, index) => (
				<View key={index} style={[styles.slot, { width: slot, height: slot }]}>
					{figure && (
						<View style={{ width: pieces[index]!.matrix[0].length * block, height: pieces[index]!.matrix.length * block }}>
							{figure.positions.map(({ x, y }) => (
								<SkinnedBlock key={`${x}:${y}`} color={figure.color} size={block} skinId={pieceSkinId ?? ownSkin} style={[styles.block, { left: x * block, top: y * block }]} />
							))}
						</View>
					)}
				</View>
			))}
		</View>
	);
}

const styles = StyleSheet.create({
	hand: { flexDirection: "row", flexWrap: "nowrap", alignSelf: "center", alignItems: "center", justifyContent: "center" },
	slot: { alignItems: "center", justifyContent: "center" },
	block: { position: "absolute", alignItems: "center", justifyContent: "center", borderWidth: 1 },
});

// Memoised: its props are shared values that never change identity, and a re-render of every cell (or hand block)
// cost the JS thread up to a second each time the game re-rendered for a score popup.
const HandPieces = memo(HandPiecesView, (prev, next) => prev.hand === next.hand && prev.boardSize === next.boardSize);
export default HandPieces;
