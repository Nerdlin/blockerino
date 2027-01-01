import { getDefaultStore } from "jotai";
import { boardDraggingAtom } from "./ChatInbox";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/Supabase", () => ({ supabase: {} }));

describe("work that can wait", () => {
	let quietTurn: typeof import("./QuietTurn").quietTurn;
	beforeEach(() => {
		jest.useFakeTimers();
		jest.isolateModules(() => {
			jest.doMock("jotai", () => ({ ...jest.requireActual("jotai"), getDefaultStore }));
			jest.doMock("./ChatInbox", () => ({ boardDraggingAtom }));
			quietTurn = (require("./QuietTurn") as typeof import("./QuietTurn")).quietTurn;
		});
		getDefaultStore().set(boardDraggingAtom, false);
	});
	afterEach(() => { jest.useRealTimers(); });

	it("leaves the first second and a half alone, then goes one by one in order", async () => {
		const done: number[] = [];
		[1, 2].forEach((n) => void quietTurn().then(() => done.push(n)));
		await jest.advanceTimersByTimeAsync(1400);
		expect(done).toEqual([]);
		await jest.advanceTimersByTimeAsync(400);
		expect(done).toEqual([1]);
		await jest.advanceTimersByTimeAsync(400);
		expect(done).toEqual([1, 2]);
	});

	it("never goes while a piece is under the finger", async () => {
		let done = false;
		getDefaultStore().set(boardDraggingAtom, true);
		void quietTurn().then(() => { done = true; });
		await jest.advanceTimersByTimeAsync(10000);
		expect(done).toBe(false);
		getDefaultStore().set(boardDraggingAtom, false);
		await jest.advanceTimersByTimeAsync(1000);
		expect(done).toBe(true);
	});
});
