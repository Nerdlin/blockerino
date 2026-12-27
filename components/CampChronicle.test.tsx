import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { freshFront, type Front } from "@/constants/CampFront";
import { CHRONICLE_IDS } from "@/constants/Chronicle";
import CampChronicle from "./CampChronicle";

// the dictionary is taken as it is, whether it has been registered yet or not
jest.mock("@/constants/Localization", () => {
	const { chronicle } = require("@/constants/i18n/chronicle");
	const t = (key: string, params: Record<string, unknown> = {}) => (chronicle.ru[key] ?? key).replace(/\{(\w+)\}/g, (_: string, name: string) => String(params[name]));
	return { useLanguage: () => ({ t, language: "ru" }) };
});
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.setTimeout(60000);

function render(front: Front) {
	let tree!: TestRenderer.ReactTestRenderer;
	act(() => { tree = TestRenderer.create(<CampChronicle front={front} />); });
	return tree;
}
const node = (tree: TestRenderer.ReactTestRenderer, testID: string) => tree.root.findAll((n) => n.props?.testID === testID)[0];
const words = (tree: TestRenderer.ReactTestRenderer, testID: string) => node(tree, testID).findAll((n) => (n.type as unknown) === "Text").map((n) => [n.props.children].flat().join(""));
const tinted = (tree: TestRenderer.ReactTestRenderer, testID: string) => node(tree, testID).findAll((n) => (n.type as unknown) === "Image" && [n.props.style].flat().some((s) => s?.tintColor)).length;

describe("the page of the chronicle", () => {
	it("tells what is open and hides what is not", () => {
		const tree = render({ ...freshFront, known: ["foe:raider", "place:crypt"] });
		expect(words(tree, "chronicle-count")).toContain("Открыто 3 / 35");
		expect(words(tree, "chronicle-foe:raider")).toEqual(expect.arrayContaining(["Налётчик", "Выходит из портала и бьёт в стену."]));
		expect(tinted(tree, "chronicle-foe:raider")).toBe(0);
		expect(words(tree, "chronicle-foe:mask")).toEqual(["???"]);
		expect(tinted(tree, "chronicle-foe:mask")).toBeGreaterThan(0);
		expect(words(tree, "chronicle-count-foe")).toContain("1 / 6");
		for (const id of CHRONICLE_IDS) expect(node(tree, "chronicle-" + id)).toBeDefined();
	});

	it("draws every page open", () => {
		const tree = render({ ...freshFront, known: [...CHRONICLE_IDS] });
		expect(words(tree, "chronicle-count")).toContain("Открыто 35 / 35");
		expect(words(tree, "camp-chronicle")).not.toContain("???");
		expect(words(tree, "chronicle-resonance:alchemy")).toContain("Алхимия");
	});
});
