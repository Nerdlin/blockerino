import { act, create } from "react-test-renderer";
import { BackHandler, Platform } from "react-native";
import { useEscapeKey } from "./useEscapeKey";

function Keys({ on, enabled }: { on: () => void; enabled?: boolean }) {
	useEscapeKey(on, enabled);
	return null;
}

test("the back key goes to the window opened last, and a closed one that is always mounted swallows nothing", () => {
	Platform.OS = "android";
	let press = () => false as boolean | null | undefined;
	jest.spyOn(BackHandler, "addEventListener").mockImplementation((_name, handler) => {
		press = handler;
		return { remove: () => undefined };
	});
	const screen = jest.fn(), host = jest.fn();
	// the game is mounted first, as on the very first launch, the host of a window after it
	const tree = (open: boolean) => <><Keys on={screen} /><Keys on={host} enabled={open} /></>;
	let view!: ReturnType<typeof create>;
	act(() => { view = create(tree(false)); });
	expect(press()).toBe(true);
	expect([screen.mock.calls.length, host.mock.calls.length]).toEqual([1, 0]);

	act(() => view.update(tree(true)));
	press();
	expect([screen.mock.calls.length, host.mock.calls.length]).toEqual([1, 1]);

	act(() => view.update(tree(false)));
	press();
	expect([screen.mock.calls.length, host.mock.calls.length]).toEqual([2, 1]);

	act(() => view.unmount());
	expect(press()).toBe(false);
});
