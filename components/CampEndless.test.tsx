jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { freshFront, type Front } from "@/constants/CampFront";
import CampEndless from "./CampEndless";

const show = async (front: Front, begin = jest.fn(async () => {}), best: React.ComponentProps<typeof CampEndless>["best"] = null) => {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(<CampEndless front={front} best={best} begin={begin} />); });
	const at = (id: string) => tree.root.findAll((n) => n.props.testID === id && typeof n.props.onPress === "function")[0];
	return { tree, begin, has: (id: string) => tree.root.findAll((n) => n.props.testID === id).length > 0, tap: async (id: string) => { await act(async () => { at(id).props.onPress(); }); }, text: () => JSON.stringify(tree.toJSON()) };
};

it("is shut until the war is won", async () => {
	const { has, tree } = await show(freshFront);
	expect([has("endless-start"), has("vow-swift")]).toEqual([false, false]);
	await act(async () => tree.unmount());
});

it("takes the vows, asks once more, and begins", async () => {
	const { tap, begin, text, tree } = await show({ ...freshFront, crowned: true });
	expect(text()).toContain("1.25");
	await tap("vow-winter");
	await tap("vow-purse");
	expect(text()).toContain("x2");
	await tap("vow-swift");
	expect(text()).toContain("1.5");
	await tap("endless-start");
	expect(begin).not.toHaveBeenCalled();
	// a change of mind asks again
	await tap("vow-purse");
	await tap("endless-start");
	expect(begin).not.toHaveBeenCalled();
	await tap("endless-start");
	expect(begin).toHaveBeenCalledWith(["winter"]);
	await act(async () => tree.unmount());
});

it("shows the reign that is on and the best one, each with its badges", async () => {
	const { tree, has, text } = await show({ ...freshFront, crowned: true, days: 12, endless: { round: 1, vows: ["swift"] } }, undefined, { nights: 30, score: 60, round: 2, vows: ["swift", "winter", "purse"] });
	expect([has("endless-running"), has("endless-best"), has("vow-badge-purse")]).toEqual([true, true, true]);
	expect(text()).toContain("60");
	await act(async () => tree.unmount());
});
