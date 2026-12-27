import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import SiegeHud from "./SiegeHud";
import SiegePerkModal from "./SiegePerkModal";
import SiegeIntroModal from "./SiegeIntroModal";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/Sound", () => ({ useSoundSettings: () => ({ playSfx: jest.fn() }) }));
jest.mock("@/constants/Haptic", () => ({ buzz: jest.fn() }));

const texts = (tree: TestRenderer.ReactTestRenderer) =>
	tree.root.findAll((node) => (node.type as unknown) === "Text").map((node) => node.children.join(""));

describe("Siege screen parts", () => {
	it("shows the night you are on and the moves left before the next", () => {
		let tree!: TestRenderer.ReactTestRenderer;
		act(() => {
			tree = TestRenderer.create(<SiegeHud nights={2} movesToNight={6} width={300} />);
		});
		const lines = texts(tree);
		expect(lines.some((line) => line.includes("3"))).toBe(true);
		expect(lines.some((line) => line.includes("6"))).toBe(true);
		act(() => tree.unmount());
	});

	it("disables paid orders and shows route progress between purchases", () => {
		let tree!: TestRenderer.ReactTestRenderer;
		const orders = { deposit: 3, charge: 2, route: 1 };
		act(() => {
			tree = TestRenderer.create(<SiegePerkModal orders={orders} coins={99} night={1} perks={["slow"]} onPick={jest.fn()} onBuy={jest.fn()} />);
		});
		for (const key of ["merchant", "bank", "catapult"]) {
			const card = tree.root.findAll(node => node.props.testID === "siege-buy-" + key && typeof node.props.onPress === "function")[0];
			expect(card.props.disabled).toBe(true);
		}
		act(() => tree.update(<SiegeHud orders={orders} nights={1} movesToNight={3} width={320} />));
		expect(tree.root.findByProps({ testID: "siege-orders" }).props.children).toContain("2/2");
		act(() => tree.unmount());
	});

	it("warns when the night is close", () => {
		let calm!: TestRenderer.ReactTestRenderer;
		let close!: TestRenderer.ReactTestRenderer;
		act(() => {
			calm = TestRenderer.create(<SiegeHud nights={0} movesToNight={8} width={300} />);
			close = TestRenderer.create(<SiegeHud nights={0} movesToNight={1} width={300} />);
		});
		expect(JSON.stringify(calm.toJSON())).not.toBe(JSON.stringify(close.toJSON()));
		act(() => calm.unmount());
		act(() => close.unmount());
	});

	it("lists the three perks and hands back the one that is pressed", () => {
		const picked: string[] = [];
		let tree!: TestRenderer.ReactTestRenderer;
		act(() => {
			tree = TestRenderer.create(<SiegePerkModal night={3} perks={["sweep", "slow", "wide"]} onPick={(perk) => picked.push(perk)} />);
		});
		for (const perk of ["sweep", "slow", "wide"]) {
			expect(tree.root.findAll((node) => node.props?.testID === `siege-perk-${perk}`).length).toBeGreaterThan(0);
		}
		expect(tree.root.findAll((node) => node.props?.testID === "siege-perk-calm").length).toBe(0);
		const card = tree.root.findAll((node) => node.props?.testID === "siege-perk-slow" && typeof node.props.onPress === "function")[0];
		act(() => card.props.onPress());
		expect(picked).toEqual(["slow"]);
		act(() => tree.unmount());
	});

	it("sells the village perks: a card is pressable only with enough coins", () => {
		const bought: string[] = [];
		let tree!: TestRenderer.ReactTestRenderer;
		act(() => {
			tree = TestRenderer.create(<SiegePerkModal night={2} perks={["sweep", "slow", "wide"]} onPick={() => {}} coins={4} onBuy={(perk) => bought.push(perk)} />);
		});
		const find = (id: string) => tree.root.findAll((node) => node.props?.testID === id && typeof node.props.onPress === "function")[0];
		expect(find("siege-buy-wall").props.disabled).toBe(false);
		expect(find("siege-buy-archers").props.disabled).toBe(true);
		act(() => find("siege-buy-wall").props.onPress());
		expect(bought).toEqual(["wall"]);
		act(() => tree.unmount());
	});
});

describe("the first-run introduction", () => {
	it("lists the three rules and closes on the button", () => {
		const onDone = jest.fn();
		let tree!: TestRenderer.ReactTestRenderer;
		act(() => {
			tree = TestRenderer.create(<SiegeIntroModal onDone={onDone} />);
		});
		expect(texts(tree).length).toBeGreaterThanOrEqual(4);
		const button = tree.root.findAll((node) => typeof node.props?.onClick === "function")[0];
		act(() => button.props.onClick());
		expect(onDone).toHaveBeenCalledTimes(1);
	});
});

it("tells on the first day what the camp gives the sortie", () => {
	const aid = { firstNight: 6, lighter: 1, longerDays: 0, sturdyShield: true, archers: 0, archerRows: 2, runes: 30, skill: 20, farm: 10 };
	let tree!: TestRenderer.ReactTestRenderer;
	act(() => { tree = TestRenderer.create(<SiegeHud nights={0} movesToNight={16} width={320} aid={aid} />); });
	const line = tree.root.findAll((node) => node.props?.testID === "siege-aid" && (node.type as unknown) === "Text")[0].children.join("");
	for (const part of ["+6", "+1", "+30%", "+20%", "+10%"]) expect(line).toContain(part);
	act(() => tree.unmount());
});
