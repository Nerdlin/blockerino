import { useAtomValue } from "jotai";
import { StyleProp, View, ViewStyle } from "react-native";
import type { PieceData } from "@/constants/Piece";
import { shopStateAtom } from "@/constants/Shop";
import SkinnedBlock from "./SkinnedBlock";

interface PieceViewProps {
	piece: PieceData;
	blockSize: number;
	style?: StyleProp<ViewStyle>;
}

/** A figure on its own, in the skin the player wears: the decoration behind the menu, a figure in a lesson. */
export function PieceView({ piece: { matrix, color }, blockSize, style }: PieceViewProps) {
	const { piece_skin: skinId } = useAtomValue(shopStateAtom).equipped;
	const size = { width: matrix[0].length * blockSize, height: matrix.length * blockSize };

	return (
		<View style={[size, style]}>
			{matrix.flatMap((cells, row) => cells.map((cell, column) => cell === 1 && (
				<SkinnedBlock
					key={row * cells.length + column}
					color={color}
					size={blockSize}
					skinId={skinId}
					borderWidth={blockSize / 4}
					style={{ position: "absolute", left: column * blockSize, top: row * blockSize, width: blockSize, height: blockSize, opacity: 0.8 }}
				/>
			)))}
		</View>
	);
}
