import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Animated, Keyboard, StyleSheet, Text } from "react-native";
import SimplePopupView from "./SimplePopupView";

jest.useFakeTimers();

const listeners: Record<string, (event: unknown) => void> = {};

beforeEach(() => {
	jest.spyOn(Keyboard, "addListener").mockImplementation(((name: string, listener: (event: unknown) => void) => {
		listeners[name] = listener;
		return { remove: jest.fn() };
	}) as never);
});

test("the card gives its bottom to an open keyboard and takes it back", () => {
	let tree: ReactTestRenderer;
	act(() => {
		tree = create(<SimplePopupView><Text>content</Text></SimplePopupView>);
	});
	// a card 700 high that starts 50 from the top
	const card = tree!.root.findAll((node) => typeof node.instance?.measureInWindow === "function")[0].instance;
	card.measureInWindow = (done: (...box: number[]) => void) => done(20, 50, 300, 700);
	const padding = () => StyleSheet.flatten(tree!.root.findAllByType(Animated.View)[0].props.style).paddingBottom;
	expect(padding()).toBeUndefined();

	act(() => listeners.keyboardDidShow({ endCoordinates: { screenY: 500 } }));
	expect(padding()).toBeGreaterThanOrEqual(250);

	act(() => listeners.keyboardDidHide({}));
	expect(padding()).toBeUndefined();
	act(() => tree!.unmount());
});
