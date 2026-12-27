const mockLock = jest.fn(async (_lock: number) => undefined);
jest.mock("expo-screen-orientation", () => ({ lockAsync: (lock: number) => mockLock(lock), OrientationLock: jest.requireActual("expo-screen-orientation").OrientationLock }));
import { OrientationLock } from "expo-screen-orientation";
import { lieDown, standUp, systemTurns } from "./ScreenTurn";

test("the camp lies on either side by the sensor, everything else stands upright", async () => {
	expect(systemTurns).toBe(true);
	await lieDown();
	expect(mockLock).toHaveBeenLastCalledWith(OrientationLock.LANDSCAPE);
	await standUp();
	expect(mockLock).toHaveBeenLastCalledWith(OrientationLock.PORTRAIT_UP);
});

test("a system that refuses does not stop the camp", async () => {
	mockLock.mockRejectedValueOnce(new Error("no"));
	await expect(lieDown()).resolves.toBeUndefined();
});
