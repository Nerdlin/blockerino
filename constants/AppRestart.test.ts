const calls: string[] = [];
const mockReload = jest.fn();
let mockUiAnswers = true;

jest.mock("expo-updates", () => ({ reloadAsync: () => mockReload() }));
jest.mock("react-native-reanimated", () => ({
	runOnUI: (worklet: () => void) => () => { if (mockUiAnswers) worklet(); },
	runOnJS: (fn: () => void) => fn,
}));

const realFrame = jest.fn(() => 7);

function load() {
	jest.resetModules();
	return require("./AppRestart") as typeof import("./AppRestart");
}

beforeEach(() => {
	jest.useFakeTimers();
	calls.length = 0;
	mockUiAnswers = true;
	mockReload.mockReset();
	(globalThis as any).requestAnimationFrame = realFrame;
	delete (globalThis as any).__frameBeforeRestart;
});
afterEach(() => jest.useRealTimers());

test("no animation frame can be asked for by the time the app restarts", async () => {
	mockReload.mockImplementation(async () => { calls.push(`frame:${requestAnimationFrame(() => undefined)}`); });
	const done = load().restartApp();
	expect(mockReload).not.toHaveBeenCalled(); // the last frame is still to run
	await jest.advanceTimersByTimeAsync(100);
	await done;
	expect(calls).toEqual(["frame:0"]);
});

test("animations go on when the app could not restart, and it can be tried again", async () => {
	mockReload.mockRejectedValue(new Error("dev client"));
	const { restartApp } = load();
	for (let i = 1; i <= 2; i++) {
		const done = restartApp();
		await jest.advanceTimersByTimeAsync(100);
		await done;
		expect(mockReload).toHaveBeenCalledTimes(i);
		expect(requestAnimationFrame(() => undefined)).toBe(7);
	}
});

test("a second tap does not restart twice", async () => {
	mockReload.mockResolvedValue(undefined);
	const { restartApp } = load();
	void restartApp();
	void restartApp();
	await jest.advanceTimersByTimeAsync(2000);
	expect(mockReload).toHaveBeenCalledTimes(1);
});

test("a silent UI thread does not keep the player on the old version", async () => {
	mockUiAnswers = false;
	mockReload.mockResolvedValue(undefined);
	void load().restartApp();
	await jest.advanceTimersByTimeAsync(1000);
	expect(mockReload).toHaveBeenCalledTimes(1);
});
