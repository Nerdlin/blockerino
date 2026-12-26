import { AppState } from "react-native";
import { campNow, campStopped, clearInterval, clearTimeout, holdCamp, onCampClock, openCampClock, setInterval, setTimeout } from "./CampTime";

// Folding the game away on a phone: the day of the island must not go on behind another app.
let state: string;
let tell: ((state: string) => void)[];
const go = (next: string) => { state = next; tell.forEach((f) => f(next)); };
let close: () => void;

beforeEach(() => {
	jest.useFakeTimers({ now: 1_700_000_000_000 });
	state = "active";
	tell = [];
	jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, f: (state: string) => void) => { tell.push(f); return { remove: () => { tell = tell.filter((g) => g !== f); } }; }) as never);
	Object.defineProperty(AppState, "currentState", { configurable: true, get: () => state });
	close = openCampClock();
});
afterEach(() => { close(); holdCamp("app", false); jest.restoreAllMocks(); jest.useRealTimers(); });

it("the clock and every timer of the island stand still behind another app, and go on from the same second", () => {
	const night = jest.fn(), beat = jest.fn();
	setTimeout(night, 10_000);
	setInterval(beat, 1000);
	jest.advanceTimersByTime(4000);
	expect(beat).toHaveBeenCalledTimes(4);
	const left = campNow();
	go("background");
	expect(campStopped()).toBe(true);
	jest.advanceTimersByTime(3_600_000);
	expect(campNow()).toBe(left);
	expect(night).not.toHaveBeenCalled();
	expect(beat).toHaveBeenCalledTimes(4);
	go("active");
	expect(campNow()).toBe(left);
	jest.advanceTimersByTime(5999);
	expect(night).not.toHaveBeenCalled();
	jest.advanceTimersByTime(1);
	expect(night).toHaveBeenCalledTimes(1);
	expect(campNow()).toBe(left + 6000);
});

it("what is set or taken back in the background keeps to that", () => {
	const late = jest.fn(), never = jest.fn();
	const id = setTimeout(never, 100);
	go("inactive");
	setTimeout(late, 500);
	clearTimeout(id);
	jest.advanceTimersByTime(60_000);
	go("active");
	jest.advanceTimersByTime(499);
	expect(late).not.toHaveBeenCalled();
	jest.advanceTimersByTime(1);
	expect(late).toHaveBeenCalledTimes(1);
	expect(never).not.toHaveBeenCalled();
});

it("an interval may end itself", () => {
	const seen = jest.fn();
	const id = setInterval(() => { seen(); clearInterval(id); }, 10);
	jest.advanceTimersByTime(100);
	expect(seen).toHaveBeenCalledTimes(1);
});

it("tells once that it stands still, and goes on only when nobody holds it any more", () => {
	const told = jest.fn(), stop = onCampClock(told);
	go("background");
	holdCamp("app", true);
	go("active");
	expect(told.mock.calls).toEqual([[true]]);
	expect(campStopped()).toBe(true);
	holdCamp("app", false);
	expect(told.mock.calls).toEqual([[true], [false]]);
	stop();
});

it("a closed island holds nothing up", () => {
	go("background");
	close();
	expect(campStopped()).toBe(false);
	close = openCampClock();
	expect(campStopped()).toBe(true);
	go("active");
});
