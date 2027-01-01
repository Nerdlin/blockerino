import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import CosmeticPreview from "./CosmeticPreview";
import { SHOP_ITEMS, type BackgroundScene } from "@/constants/Shop";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/Supabase", () => ({ supabase: {} }));

describe("the still picture of a background", () => {
	const backgrounds = SHOP_ITEMS.filter((item) => item.category === "background" && item.gradient);
	const scenes = [...new Set(backgrounds.map((item) => item.scene ?? "classic"))] as BackgroundScene[];

	it("shows something of every scene, not the bare colours", () => {
		expect(scenes.length).toBeGreaterThanOrEqual(8);
		for (const scene of scenes) {
			let tree!: TestRenderer.ReactTestRenderer;
			act(() => { tree = TestRenderer.create(<CosmeticPreview item={backgrounds.find((item) => (item.scene ?? "classic") === scene)!} />); });
			const drawn = tree.root.findAll((node) => (node.type as unknown) === "View" && node.props.style?.position === "absolute" && node.props.style?.opacity !== undefined);
			expect({ scene, drawn: drawn.length > 4 }).toEqual({ scene, drawn: true });
			act(() => tree.unmount());
		}
	});
});
