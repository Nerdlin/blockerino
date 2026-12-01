import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import OwnCampCard from "./OwnCampCard";
import { MenuStateType } from "@/hooks/useAppState";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
const mockAppend = jest.fn();
jest.mock("@/hooks/useAppState", () => ({ MenuStateType: { SIEGE_CAMP: "siege_camp" }, useSetAppState: () => [jest.fn(), mockAppend, jest.fn()] }));
jest.mock("@/constants/CampStore", () => ({
	useCamp: () => ({ camp: { stones: 3, earned: 30, levels: { wall: 2, tower: 1, fire: 0, flag: 0 }, styles: { wall: "classic", tower: "dark", fire: "classic", flag: "classic" }, ownedStyles: ["tower:dark"] }, meta: {} }),
}));
jest.mock("@/constants/SiegeRecord", () => ({ loadBestNights: async () => 7 }));

const flush = async () => {
	for (let i = 0; i < 4; i++) await act(async () => { await Promise.resolve(); });
};
const textsOf = (tree: TestRenderer.ReactTestRenderer) =>
	tree.root.findAll((node) => (node.type as unknown) === "Text").map((node) => node.children.join(""));

describe("your camp on your profile", () => {
	it("shows the camp as it is, the best run, and opens the camp on a tap", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<OwnCampCard />);
		});
		await flush();
		expect(tree.root.findAll((node) => node.props?.testID === "camp-summary").length).toBeGreaterThan(0);
		const lines = textsOf(tree);
		expect(lines).toContain("2/6");
		expect(lines.some((line) => line.includes("7"))).toBe(true);
		const card = tree.root.findAll((node) => node.props?.testID === "own-camp-card" && typeof node.props.onPress === "function")[0];
		act(() => card.props.onPress());
		expect(mockAppend).toHaveBeenCalledWith(MenuStateType.SIEGE_CAMP);
		await act(async () => tree.unmount());
	});
});
