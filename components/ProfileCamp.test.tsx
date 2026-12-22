import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import ProfileCamp from "./ProfileCamp";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const mockFetch = jest.fn();
jest.mock("@/constants/CampApi", () => ({ fetchPlayerCamp: (name: string) => mockFetch(name) }));

const flush = async () => {
	for (let i = 0; i < 4; i++) await act(async () => { await Promise.resolve(); });
};
const textsOf = (tree: TestRenderer.ReactTestRenderer) =>
	tree.root.findAll((node) => (node.type as unknown) === "Text").map((node) => node.children.join(""));

const render = async (name = "Ann") => {
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => {
		tree = TestRenderer.create(<ProfileCamp name={name} />);
	});
	await flush();
	return tree;
};

describe("a camp on a profile", () => {
	beforeEach(() => mockFetch.mockReset());

	it("draws the camp and the best run of a player who has one", async () => {
		mockFetch.mockResolvedValue({ kind: "ok", camp: { name: "Ann", hasCamp: true, earned: 20, levels: { wall: 2, tower: 1, fire: 0, flag: 3 }, styles: { wall: "jade", tower: "ember", fire: "classic", flag: "classic" }, bestNights: 11 } });
		const tree = await render();
		expect(mockFetch).toHaveBeenCalledWith("Ann");
		expect(tree.root.findAll((node) => node.props?.testID === "camp-scene").length).toBeGreaterThan(0);
		expect(textsOf(tree).some((line) => line.includes("11"))).toBe(true);
		await act(async () => tree.unmount());
	});

	it("says there is no camp yet for a player without one", async () => {
		mockFetch.mockResolvedValue({ kind: "ok", camp: { name: "Bob", hasCamp: false, earned: 0, levels: { wall: 0, tower: 0, fire: 0, flag: 0 }, styles: { wall: "classic", tower: "classic", fire: "classic", flag: "classic" }, bestNights: 0 } });
		const tree = await render("Bob");
		expect(tree.root.findAll((node) => node.props?.testID === "profile-camp-empty").length).toBeGreaterThan(0);
		expect(tree.root.findAll((node) => node.props?.testID === "camp-scene").length).toBe(0);
		await act(async () => tree.unmount());
	});

	it("shows nothing of a camp the profile keeps private, or when the server fails", async () => {
		for (const answer of [{ kind: "hidden" }, { kind: "error" }, { kind: "not_found" }]) {
			mockFetch.mockResolvedValue(answer);
			const tree = await render("Cy");
			expect(tree.root.findAll((node) => node.props?.testID === "camp-scene").length).toBe(0);
			await act(async () => tree.unmount());
		}
	});
});

describe("what the camp summary shows", () => {
	beforeEach(() => mockFetch.mockReset());

	it("lists the level of every building, the total and the look worn", async () => {
		mockFetch.mockResolvedValue({ kind: "ok", camp: { name: "Ann", hasCamp: true, earned: 20, levels: { wall: 2, tower: 1, fire: 0, flag: 3 }, styles: { wall: "jade", tower: "ember", fire: "classic", flag: "classic" }, bestNights: 11 } });
		const tree = await render();
		const lines = textsOf(tree);
		for (const level of ["2/6", "1/6", "0/6", "3/6"]) expect(lines).toContain(level);
		expect(lines.some((line) => line.includes("6") && line.includes("24"))).toBe(true);
		expect(tree.root.findAll((node) => node.props?.testID === "camp-summary").length).toBeGreaterThan(0);
		await act(async () => tree.unmount());
	});

	it("tells a failed load from an empty camp", async () => {
		mockFetch.mockResolvedValue({ kind: "error" });
		const tree = await render("Dee");
		expect(tree.root.findAll((node) => node.props?.testID === "profile-camp-error").length).toBeGreaterThan(0);
		expect(tree.root.findAll((node) => node.props?.testID === "profile-camp-empty").length).toBe(0);
		await act(async () => tree.unmount());
	});
});
