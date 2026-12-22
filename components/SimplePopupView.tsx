import React, { createContext, useCallback, useContext, useEffect, useRef } from "react";
import { Animated, Easing, Keyboard, View, ScrollView, StyleSheet, Platform, useWindowDimensions } from "react-native";
import { useKeyboardOverlap } from "@/hooks/useKeyboardOverlap";

// On big web screens the whole popup card is scaled up as one piece, so every screen keeps its
// phone layout but nothing looks tiny. Returns 1 on phones and native.
export function getPopupScale(width: number, height: number): number {
	if (Platform.OS !== "web") return 1;
	const cardWidth = Math.min(width * 0.9, 480);
	const cardHeight = Math.min(height * 0.8, 760);
	const scale = Math.min((width * 0.92) / cardWidth, (height * 0.96) / cardHeight, 2.2);
	return scale > 1.05 ? Math.round(scale * 100) / 100 : 1;
}

// Drag handlers read this to turn screen-pixel gesture deltas into the card's own units.
export const UiScaleContext = createContext(1);
export const useUiScale = () => useContext(UiScaleContext);

/**
 * Scrolls the popup so that a view inside it stands at the top, while the on-screen keyboard is open. For an input with
 * a list of suggestions under it: next to the keyboard the list would have no room.
 */
const RevealContext = createContext<(view: View | null) => void>(() => {});
export const useRevealAboveKeyboard = () => useContext(RevealContext);

/** Free space between the keyboard and the input above it. */
const KEYBOARD_GAP = 12;

export default function SimplePopupView({
	children,
	style,
	scrollRef,
	footer,
	contentStyle,
	entrance = "rise",
	hideScrollbar = false,
}: {
	children: React.ReactNode,
	style?: any[],
	scrollRef?: React.RefObject<ScrollView | null>,
	/** Pinned under the scrolling content, so the main buttons stay in reach on long popups. */
	footer?: React.ReactNode,
	/** Extra style for the scrolling content (padding of a full-screen popup). */
	contentStyle?: object,
	/** "pop": the card grows in with a soft spring (a result screen); "rise": the usual quick fade up. */
	entrance?: "rise" | "pop",
	/** Long screens with their own scroll cues hide the (thick, on web) scrollbar. */
	hideScrollbar?: boolean,
}) {
	const { width, height } = useWindowDimensions();
	const scale = getPopupScale(width, height);
	// An open keyboard takes the bottom of the card: the scrolling part gets shorter, and Android then scrolls to the focused input.
	const keyboard = useKeyboardOverlap(scale);
	const ownScrollRef = useRef<ScrollView>(null);
	const scroller = scrollRef ?? ownScrollRef;
	const content = useRef<View>(null);
	const reveal = useCallback((view: View | null) => {
		if (!view || !content.current || !Keyboard.isVisible()) return;
		view.measureLayout(content.current, (_x, y) => scroller.current?.scrollTo({ y: Math.max(0, y - KEYBOARD_GAP), animated: true }), () => {});
	}, [scroller]);
	// Every popup eases in: it fades up from a few pixels lower.
	const enter = useRef(new Animated.Value(0)).current;
	useEffect(() => {
		const animation = entrance === "pop"
			? Animated.spring(enter, { toValue: 1, friction: 8, tension: 60, useNativeDriver: true })
			: Animated.timing(enter, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true });
		animation.start();
		return () => animation.stop();
	}, [enter, entrance]);
	if (style === undefined)
		style = [];
	// A screen that starts with a Back button asks for the top ("justifyContent: flex-start") instead of floating in the middle.
	const alignTop = StyleSheet.flatten(style)?.justifyContent === "flex-start";
    return (
		<UiScaleContext.Provider value={scale}>
		<RevealContext.Provider value={reveal}>
		<Animated.View
			ref={keyboard.ref}
			onLayout={keyboard.onLayout}
			style={[
				styles.popupContainer,
				...style,
				keyboard.overlap > 0 && { paddingBottom: keyboard.overlap + KEYBOARD_GAP },
				{
					opacity: entrance === "pop" ? enter.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1], extrapolate: "clamp" }) : enter,
					transform: entrance === "pop"
						? [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }, { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.86 * scale, scale] }) }]
						: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }, ...(scale > 1 ? [{ scale }] : [])],
				},
			]}
		>
			<ScrollView
				ref={scroller}
				innerViewRef={Platform.OS === "web" ? undefined : content as React.RefObject<View>}
				style={footer ? styles.scrollViewWithFooter : styles.scrollView}
				contentContainerStyle={[styles.scrollContent, alignTop && { justifyContent: "flex-start" }, contentStyle]}
				showsVerticalScrollIndicator={!hideScrollbar}
				keyboardShouldPersistTaps="handled"
				nestedScrollEnabled
			>
				{children}
			</ScrollView>
			{footer && <View style={styles.footer}>{footer}</View>}
		</Animated.View>
		</RevealContext.Provider>
		</UiScaleContext.Provider>
	);
}

const styles = StyleSheet.create({
	popupContainer: {
		width: '90%',
		height: '80%',
		maxWidth: 480,
		maxHeight: 760,
		backgroundColor: 'rgba(5, 5, 5, 0.95)',
		borderRadius: 20,
		borderColor: 'rgb(90, 90, 90)',
		borderWidth: 2,
		position: 'absolute',
		zIndex: 100,
		overflow: 'hidden'
	},
	scrollView: {
		width: '100%',
		height: '100%'
	},
	scrollViewWithFooter: {
		width: '100%',
		flex: 1
	},
	footer: {
		width: '100%',
		alignItems: 'center',
		paddingVertical: 8,
		paddingHorizontal: 10,
		borderTopWidth: 1,
		borderTopColor: 'rgba(255, 255, 255, 0.18)'
	},
	scrollContent: {
		alignItems: 'center',
		justifyContent: 'center',
		flexGrow: 1,
		paddingVertical: 20,
		paddingHorizontal: 15
	}
});
