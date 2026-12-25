import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { BoardBattle, boardBows, hitAt, NIGHT_MS, waveSize } from "./BoardBattle";
import { onFx, type SiegeFx } from "@/siege-engine/fx";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const bows = boardBows({ wall: 4, archers: 3, bowman: (i) => 270 + i * 2, tower: 14, keepRow: 9 });
const props = { surge: 0, threat: 0, night: 1, west: 260, bows, purse: { x: 300, row: 3 }, scale: 4, quiet: false, machine: true };
const count = (tree: TestRenderer.ReactTestRenderer, id: string) => tree.root.findAll((n) => typeof n.type === "string" && n.props.testID === id).length;

let tree: TestRenderer.ReactTestRenderer, seen: SiegeFx[], stop: () => void;
const show = async (more: object) => { await act(async () => { if (tree) tree.update(<BoardBattle {...props} {...more} />); else tree = TestRenderer.create(<BoardBattle {...props} {...more} />); }); };
beforeEach(() => { jest.useFakeTimers(); seen = []; stop = onFx((e) => seen.push(e)); tree = undefined as never; });
afterEach(async () => { await act(async () => tree?.unmount()); stop(); jest.useRealTimers(); });

it("a line: a scout comes, is shot from the towers and pays a coin into the purse", async () => {
	await show({});
	expect(count(tree, "board-foe")).toBe(0);
	await show({ strike: { id: 1, lines: 1, combo: 1, coins: 1 } });
	expect(count(tree, "board-foe")).toBe(1);
	expect(count(tree, "siege-arrow")).toBe(2);
	expect(count(tree, "board-loot")).toBe(1);
	await act(async () => { jest.advanceTimersByTime(hitAt(0) + 100); });
	expect(seen.filter((e) => e.t === "arrowLoose").length).toBeGreaterThan(0);
	// one line is not yet a combo
	expect(seen.some((e) => e.t === "catapult")).toBe(false);
	await act(async () => { jest.advanceTimersByTime(3000); });
	expect(count(tree, "board-foe")).toBe(0);
});

it("a combo fires the catapult, once a move", async () => {
	await show({ strike: { id: 1, lines: 2, combo: 2, coins: 3 } });
	expect(count(tree, "siege-boulder")).toBe(1);
	await act(async () => { jest.advanceTimersByTime(800); });
	await show({ strike: { id: 1, lines: 2, combo: 2, coins: 3 }, threat: 0.3 });
	expect(seen.filter((e) => e.t === "catapult")).toHaveLength(1);
	expect(seen.filter((e) => e.t === "stoneHit")).toHaveLength(1);
});

it("a night sends a wave at the wall and it is over before the next day; a truce sends nobody", async () => {
	await show({ night: 6 });
	await show({ night: 6, surge: 1 });
	expect(count(tree, "board-foe")).toBe(waveSize(6));
	await act(async () => { jest.advanceTimersByTime(NIGHT_MS + 10); });
	expect(count(tree, "board-foe")).toBe(0);
	expect(seen.some((e) => e.t === "wallBlow")).toBe(true);
	await show({ night: 8, surge: 2, rest: true });
	expect(count(tree, "board-foe")).toBe(0);
});

it("even a camp without a tower or a wall has somebody to shoot", () => {
	expect(boardBows({ wall: 0, archers: 0, bowman: () => 0, tower: null, keepRow: 9 })).toHaveLength(1);
	expect(bows).toHaveLength(5);
});
