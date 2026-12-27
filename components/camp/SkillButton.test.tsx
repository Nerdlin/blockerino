import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { SKILLS } from "@/constants/HeroSkill";
import { SUPPLIES } from "@/constants/SortieGift";
import { HUD_GLYPHS } from "./PixelHud";
import { RIM_STEPS, SKILL_ICON, SkillButton, SUPPLY_ICON } from "./SkillButton";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const draw = async (charge: number, onPress = jest.fn()) => {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(<SkillButton kind="frost" charge={charge} busy={false} label="Breath of winter" onPress={onPress} style={{}} />); });
	const button = tree.root.findAll(n => n.props?.testID === "camp-skill")[0];
	return { tree, button, onPress };
};
const rim = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAll(n => /^skill-rim-/.test(n.props?.testID ?? ""))[0].props as { testID: string; d: string };

it("has a picture of its own, nine by nine, for every skill and every supply", () => {
	const icons = [...Object.values(SKILLS).map(s => SKILL_ICON[s.kind]), ...SUPPLIES.map(s => SUPPLY_ICON[s])];
	expect(new Set(icons).size).toBe(icons.length);
	for (const icon of icons) {
		const { rows, palette } = HUD_GLYPHS[icon];
		expect([icon, rows.length, ...rows.map(row => row.length)]).toEqual([icon, 9, ...Array(9).fill(9)]);
		for (const c of rows.join("")) expect(c === "." || c in palette).toBe(true);
	}
});

it("fills its rim as the skill comes back, and tells a reader how far it is", async () => {
	const [empty, half, full] = [await draw(0), await draw(.5), await draw(1)];
	expect([empty, half, full].map(({ tree }) => rim(tree).testID)).toEqual(["skill-rim-0", "skill-rim-" + RIM_STEPS / 2, "skill-rim-" + RIM_STEPS]);
	expect(rim(empty.tree).d).toBe("");
	// the same rim on every quarter: half of the time is half of the dots
	const dots = (s: { d: string }) => s.d.split("M").length - 1;
	expect(Math.abs(dots(rim(half.tree)) * 2 - dots(rim(full.tree)))).toBeLessThanOrEqual(4);
	expect(half.button.props.accessibilityValue.now).toBe(50);
	expect(half.button.props.accessibilityState).toEqual({ disabled: true });
	expect(full.button.props.accessibilityState).toEqual({ disabled: false });
	await act(async () => full.button.props.onPress());
	expect(full.onPress).toHaveBeenCalledTimes(1);
	await act(async () => [empty, half, full].forEach(({ tree }) => tree.unmount()));
});
