import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { StyleSheet } from "react-native";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import { HUD_GLYPHS, HudHint, HudLink, HudNote, HudStats, PixelButton, SteerButton } from "./PixelHud";

const render = (node: React.ReactElement) => {
	let tree!: TestRenderer.ReactTestRenderer;
	act(() => { tree = TestRenderer.create(node); });
	return tree;
};
const words = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAll((n) => String(n.type) === "Text").map((n) => [n.props.children].flat().join(""));

describe("the pixel HUD", () => {
	it("keeps every glyph nine by nine", () => {
		for (const [name, glyph] of Object.entries(HUD_GLYPHS)) {
			expect([name, glyph.rows.length, ...glyph.rows.map((row) => row.length)]).toEqual([name, ...Array(10).fill(9)]);
			expect(glyph.rows.join("")).toMatch(/^[.abcd]+$/);
		}
	});

	it.each([["← К судну", "К судну"], ["В лагерь →", "В лагерь"], ["Cave →", "Cave"]])("draws the arrow of %s instead of writing it", (text, plain) => {
		const tree = render(<HudLink text={text} testID="link" />);
		expect(words(tree)).toEqual([plain]);
		expect(tree.root.findByProps({ accessibilityLabel: plain })).toBeTruthy();
	});

	it("holds the ride while the button is held", () => {
		const steer = jest.fn();
		const tree = render(<SteerButton side="left" steer={steer} />);
		const button = tree.root.findAll((n) => !!n.props?.onPressIn)[0];
		act(() => button.props.onPressIn());
		act(() => button.props.onPressOut());
		expect(steer.mock.calls).toEqual([[-1], [0]]);
	});

	it("gives a small picture a whole finger to hit", () => {
		const tree = render(<PixelButton icon="expand" label="full" size={28} testID="open" />);
		expect(tree.root.findAll((n) => n.props?.testID === "open" && n.props.hitSlop !== undefined)[0].props.hitSlop).toBe(6);
	});

	it("tells the crystals, the island and the deeds, and keeps the old test ids", () => {
		const tree = render(<><HudStats gems={1} vault={2} island={3} done={4} /><HudHint text="hint" /><HudNote text="empty" style={{ top: 40 }} /></>);
		expect(words(tree)).toEqual(["1 +2", "3", "4/5", "hint", "empty"]);
		for (const id of ["camp-stats", "camp-hint", "camp-pot-empty"]) expect(tree.root.findAllByProps({ testID: id }).length).toBeGreaterThan(0);
		const note = tree.root.findAll((n) => n.props?.testID === "camp-pot-empty" && String(n.type) === "View")[0];
		expect(StyleSheet.flatten(note.props.style)).toMatchObject({ top: 40, position: "absolute" });
	});
});
