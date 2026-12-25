jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/Supabase", () => ({}));
jest.mock("@/constants/Sound", () => ({ useSoundSettings: () => ({ playSfx: jest.fn() }) }));

import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { GameResultCard, ratingLineOf } from "./GameResultCard";

const row = (player_name: string, elo: number, elo_change?: number) => ({ player_name, elo, elo_change }) as Parameters<typeof ratingLineOf>[0][number];

describe("ratingLineOf", () => {
	it("shows the player's own new rating and how it moved", () => {
		expect(ratingLineOf([row("Rival", 1210, 10), row("Tester", 1190, -10)], "tester ")).toBe("1190 (-10)");
		expect(ratingLineOf([row("Tester", 1210, 10)], "Tester")).toBe("1210 (+10)");
	});
	it("says nothing when the rating did not move or the server answered nothing", () => {
		expect(ratingLineOf([], "Tester")).toBeNull();
		expect(ratingLineOf([row("Tester", 1200, 0)], "Tester")).toBeNull();
	});
});

describe("GameResultCard", () => {
	beforeEach(() => jest.useFakeTimers());
	afterEach(() => jest.useRealTimers());
	const card = (renderer: ReactTestRenderer) => renderer.root.findAll((node) => node.props.testID === "game-result").length > 0;

	it("lets the last move land first, offers one more game and closes to show the board", () => {
		const again = jest.fn();
		let renderer!: ReactTestRenderer;
		act(() => { renderer = create(<GameResultCard outcome="win" againLabel="New game" onAgain={again} delay={500} />); });
		expect(card(renderer)).toBe(false);
		act(() => { jest.advanceTimersByTime(500); });
		expect(card(renderer)).toBe(true);
		act(() => renderer.root.findAll((node) => node.props.accessibilityLabel === "New game" && node.props.onPress)[0].props.onPress());
		expect(again).toHaveBeenCalledTimes(1);
		act(() => renderer.root.findAll((node) => node.props.testID === "game-result-close" && node.props.onPress)[0].props.onPress());
		expect(card(renderer)).toBe(false);
		act(() => renderer.unmount());
	});
});
