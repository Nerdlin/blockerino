import { useEffect } from "react";
import { useSetAtom } from "jotai";
import { runOnJS, useAnimatedReaction, type SharedValue } from "react-native-reanimated";
import { boardDraggingAtom } from "@/constants/ChatInbox";

/** Tells the app that a block is being dragged, so a notice about a message waits. Twice per drag, never per frame. */
export function useReportDragging(draggingPiece: SharedValue<number | null>) {
	const setDragging = useSetAtom(boardDraggingAtom);
	useAnimatedReaction(
		() => draggingPiece.value !== null,
		(dragging, before) => {
			if (dragging !== before) runOnJS(setDragging)(dragging);
		},
	);
	// a game closed mid-drag must not keep the notices waiting
	useEffect(() => () => setDragging(false), [setDragging]);
}
