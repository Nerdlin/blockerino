import {
	Board,
	BoardBlockType,
	forEachBoardBlock,
	PossibleBoardSpots,
	useGameSizes
import { useTheme } from "@/constants/Theme";
import { useDroppable } from "@mgcrea/react-native-dnd";
import { useEffect } from "react";
import { StyleSheet, Platform, View } from "react-native";
import Animated, {
	SharedValue,
	interpolateColor,
	runOnJS,
	useAnimatedReaction,
	useAnimatedStyle,
	useSharedValue,
	withDelay,
	withRepeat,

	hand: SharedValue<Hand>;
	draggingPiece: SharedValue<number | null>;
}

interface GridBlockProps {
	x: number;
	y: number;
	board: SharedValue<Board>;
	boardSize: number;
	gridBlockSize: number;
}

function GridBlock({ x, y, board, boardSize, gridBlockSize }: GridBlockProps) {
	const waveEffect = useSharedValue(0);
	const flashOpacity = useSharedValue(0);
	const { currentTheme } = useTheme();

	// Реакция на изменение состояния блока
	useAnimatedReaction(() => {
		return board.value[y][x].blockType;
	}, (cur, prev) => {
		// Анимация при удалении блока
		if (cur === BoardBlockType.EMPTY && (prev === BoardBlockType.FILLED || prev === BoardBlockType.HOVERED_BREAK_EMPTY || prev === BoardBlockType.HOVERED_BREAK_FILLED)) {
			flashOpacity.value = withSequence(
				withTiming(1, { duration: 100 }),
				withTiming(0, { duration: 250 })
			);

			const angle = Math.random() * Math.PI * 2;
			const distance = 50 + Math.random() * 100;
			placedBlockDirectionX.value = Math.cos(angle) * distance;
			placedBlockDirectionY.value = Math.sin(angle) * distance;
			placedBlockRotation.value = (Math.random() - 0.5) * 720;

			placedBlockFall.value = withSequence(
				withTiming(1, { duration: 600 }),
				withTiming(0, { duration: 16 })
			);
		}
		// Сброс анимации при размещении нового блока
		else if (cur === BoardBlockType.FILLED && prev === BoardBlockType.EMPTY) {
			placedBlockFall.value = 0;
		}
		// Анимация волны для блоков, которые будут разрушены
		else if ((cur === BoardBlockType.HOVERED_BREAK_FILLED || cur === BoardBlockType.HOVERED_BREAK_EMPTY) &&
				(prev === BoardBlockType.FILLED || prev === BoardBlockType.EMPTY)) {
			waveEffect.value = withRepeat(
				withTiming(1, { duration: 400 }),
				-1,
				true
			);
		}
		// Сброс анимации волны
		else if ((cur === BoardBlockType.FILLED || cur === BoardBlockType.EMPTY) &&
				(prev === BoardBlockType.HOVERED_BREAK_FILLED || prev === BoardBlockType.HOVERED_BREAK_EMPTY)) {
			waveEffect.value = 0;
		}
	});

	// Анимация загрузки блоков при первом рендере
	useEffect(() => {
		if (board.value[y][x].blockType !== BoardBlockType.EMPTY)

	}, [board.value[y][x].blockType, boardSize, loadBlockFlash, x, y]);

	const staticStyle = useAnimatedStyle(() => {
		const block = board.value[y][x];

		if (block.blockType === BoardBlockType.EMPTY && loadBlockFlash.value !== 0) {
			return {
				...createFilledBlockStyle(block.color),
				opacity: Math.min(1, loadBlockFlash.value * 10),
				borderColor: currentTheme.emptyBlockBorder
			};
		}

		let style: any = createEmptyBlockStyle(currentTheme.emptyBlockBorder);
		if (block.blockType === BoardBlockType.FILLED || block.blockType === BoardBlockType.HOVERED) {
			style = {
				...createFilledBlockStyle(block.color),
				opacity: block.blockType === BoardBlockType.HOVERED ? 0.3 : 1,
				transform: []
			};
		}
		// Улучшенная анимация для блоков, которые будут разрушены
		else if (block.blockType === BoardBlockType.HOVERED_BREAK_EMPTY || block.blockType === BoardBlockType.HOVERED_BREAK_FILLED) {
			const blockColor = block.blockType === BoardBlockType.HOVERED_BREAK_EMPTY ? block.color : block.hoveredBreakColor;

			// Волновой эффект
			const waveScale = 1 + (waveEffect.value * 0.1);

			style = {
				...createFilledBlockStyle(blockColor),
				borderWidth: 2,
				borderColor: interpolateColor(
					waveEffect.value,
					[0, 0.5, 1],
					['rgba(255, 255, 255, 0.4)', 'rgba(255, 255, 255, 1)', 'rgba(255, 255, 255, 0.4)']
				),
				transform: [
					{ scale: waveScale }
				],
				zIndex: 10
			};
		}

		return style;
	});

	const fallingStyle = useAnimatedStyle(() => {
		const block = board.value[y][x];
					{ scale: 1 - progress * 0.5 },
					{ translateX: placedBlockDirectionX.value * progress },
					{ translateY: placedBlockDirectionY.value * progress },
					{ rotate: `${placedBlockRotation.value * progress}deg` }
				],
				position: 'absolute',
				top: 0,
				left: 0,
				width: gridBlockSize,
				height: gridBlockSize,
				zIndex: 20
			};
		}
		return { opacity: 0, width: 0, height: 0, position: 'absolute' };
	});

	const flashStyle = useAnimatedStyle(() => {
		return {
			opacity: flashOpacity.value,
			backgroundColor: 'white',
			position: 'absolute',
			top: 0,
			left: 0,
			width: gridBlockSize,
			height: gridBlockSize,
			borderRadius: 4,
		};
	});

	return (
		<>
			<Animated.View style={[staticStyle, { width: gridBlockSize, height: gridBlockSize }]} />
			<Animated.View style={fallingStyle} />
			<Animated.View pointerEvents="none" style={flashStyle} />
		</>
	);
}

	const { currentTheme } = useTheme();
	const { GRID_BLOCK_SIZE, HITBOX_SIZE } = useGameSizes(boardLength);

	forEachBoardBlock(board.value, (_block, x, y) => {
		const blockPositionStyle = {
			position: "absolute" as const,
			top: y * GRID_BLOCK_SIZE + 3,
			left: x * GRID_BLOCK_SIZE + 3,
			width: GRID_BLOCK_SIZE,
			height: GRID_BLOCK_SIZE,
		};

		blockElements.push(
			<Animated.View key={`${x},${y}`} style={blockPositionStyle}>
				<GridBlock x={x} y={y} board={board} boardSize={boardLength} gridBlockSize={GRID_BLOCK_SIZE} />
				<BlockDroppable
					hitboxSize={HITBOX_SIZE}
					gridBlockSize={GRID_BLOCK_SIZE}
				></BlockDroppable>
			</Animated.View>
		);
	});

	const gridStyle = useAnimatedStyle(() => {
		let style: any;
		if (draggingPiece.value === null) {
			style = {
				borderColor: currentTheme.gridBorder
			};
		} else {
			style = {
				borderColor: colorToHex(hand.value[draggingPiece.value!]!.color)
			};
		}
		return style;
	});

	return (
		<Animated.View
			style={[
					backgroundColor: currentTheme.gridBackground,
				},
				gridStyle
			]}
		>
			{blockElements}
		</Animated.View>
	);
}

interface BlockDroppableProps {
	children?: any;
	hitboxSize: number;
	gridBlockSize: number;
}

function BlockDroppable({
	children,
	x,
	y,
	style,
	possibleBoardDropSpots,
	hitboxSize,
	gridBlockSize,
	});

	};

	useAnimatedReaction(() => {
		const row = possibleBoardDropSpots.value[y];
		return row ? row[x] === 1 : false;
	}, (active, previousActive) => {
		if (previousActive !== undefined && active !== previousActive) {
			runOnJS(updateLayout)();
		}
	});

	const animatedStyle = useAnimatedStyle(() => {
		const row = possibleBoardDropSpots.value[y];
		const active = row ? row[x] === 1 : false;
		if (active) {
			// use a smaller size droppable than the block so that detection does not overlap with other blocks.
			return {
				width: hitboxSize,
				height: hitboxSize,
				top: (gridBlockSize - hitboxSize) / 2,
				left: (gridBlockSize - hitboxSize) / 2,
			};
		} else {
			return {
				width: 0,
				height: 0,
			};
		}
	});

	return (
		<Animated.View
			{...props}
			{...otherProps}
			style={[style, animatedStyle]}
		>
			{children}
		</Animated.View>
	);
}

const styles = StyleSheet.create({
	grid: {
		borderWidth: 3,
		borderRadius: 8,
		position: "relative",
		...Platform.select({
			web: {
				boxShadow: "0px 4px 8px rgba(0, 0, 0, 0.3)"
			},
			default: {
				shadowColor: "#000",
				shadowOffset: { width: 0, height: 4 },
				shadowOpacity: 0.3,
				shadowRadius: 8,
				elevation: 8,
			}
		})
	},
	hitbox: {
		position: "absolute",
	},
});

interface ReadOnlyBlockGridProps {
	board: Board;
	gridBlockSize: number;
	hoverIndex?: number | null;
	hoverX?: number | null;
	hoverY?: number | null;
	hand?: Hand;
}

export function ReadOnlyBlockGrid({ board, gridBlockSize, hoverIndex, hoverX, hoverY, hand }: ReadOnlyBlockGridProps) {
	const blockElements: any[] = [];
	const boardLength = board.length;
	const { currentTheme } = useTheme();

	// Calculate which cells are covered by the opponent's dragging piece
	const hoverCells = new Set<string>();
	let hoverColor = { r: 255, g: 255, b: 255 }; // default color
	if (
		hoverIndex !== null && hoverIndex !== undefined &&
		hoverX !== null && hoverX !== undefined &&
		hoverY !== null && hoverY !== undefined &&
		hand
	) {
		const piece = hand[hoverIndex];
		if (piece) {
			hoverColor = piece.color;
			const pieceHeight = piece.matrix.length;
			const pieceWidth = piece.matrix[0].length;
			for (let py = 0; py < pieceHeight; py++) {
				for (let px = 0; px < pieceWidth; px++) {
					if (piece.matrix[py][px] === 1) {
						const bx = hoverX + px;
						const by = hoverY + py;
						if (bx >= 0 && bx < boardLength && by >= 0 && by < boardLength) {
							hoverCells.add(`${bx},${by}`);
						}
					}
				}
			}
		}
	}

	forEachBoardBlock(board, (block, x, y) => {
		const blockPositionStyle = {
			position: "absolute" as const,
			top: y * gridBlockSize + 3,
			left: x * gridBlockSize + 3,
			width: gridBlockSize,
			height: gridBlockSize,
		};

		let blockStyle: any;
		if (block.blockType === BoardBlockType.FILLED || block.blockType === BoardBlockType.HOVERED_BREAK_FILLED) {
			blockStyle = createFilledBlockStyle(block.color, Math.max(1, Math.round(gridBlockSize * 0.15)));
		} else if (hoverCells.has(`${x},${y}`)) {
			// Render ghost preview for opponent's drag
			blockStyle = {
				...createFilledBlockStyle(hoverColor, Math.max(1, Math.round(gridBlockSize * 0.15))),
				opacity: 0.35,
				borderWidth: 1,
				borderColor: 'rgba(255, 255, 255, 0.8)'
			};
		} else {
			blockStyle = createEmptyBlockStyle(currentTheme.emptyBlockBorder);
		}

		blockElements.push(
			<View key={`${x},${y}`} style={[blockPositionStyle, blockStyle, { width: gridBlockSize, height: gridBlockSize }]} />
		);
	});

	return (
		<View
			style={[
				styles.grid,
				{
					width: gridBlockSize * boardLength + 6,
					height: gridBlockSize * boardLength + 6,
					backgroundColor: currentTheme.gridBackground,
					borderColor: currentTheme.gridBorder,
				}
			]}
		>
			{blockElements}
		</View>
	);
}
