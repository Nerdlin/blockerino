const mockSchedule = jest.fn(async (_request: { identifier: string; content: { title: string } }) => "id"), mockCancel = jest.fn(async (_id: string) => undefined);
const mockState = { on: true, best: 1240 };
jest.mock("expo-notifications", () => ({
	scheduleNotificationAsync: (request: never) => mockSchedule(request),
	cancelScheduledNotificationAsync: (id: string) => mockCancel(id),
	SchedulableTriggerInputTypes: { DATE: "date" },
}));
jest.mock("./Notifications", () => ({ isPushSupported: () => true, isPushEnabled: async () => mockState.on, PUSH_CHANNEL: "game" }));
jest.mock("./Storage", () => ({ getHighScores: async () => (mockState.best ? [{ score: mockState.best }] : []) }));
jest.mock("./Localization", () => ({ loadStoredLanguage: async () => "en", translate: (_language: string, key: string, vars?: { score: string }) => key + (vars ? ":" + vars.score : "") }));

import { clearReminders, planReminders, setReminders } from "./Reminders";

beforeEach(() => {
	jest.clearAllMocks();
	Object.assign(mockState, { on: true, best: 1240 });
});

test("the phone speaks up in a day, in three and in ten, in the evening, and never the same day", () => {
	const plan = planReminders(new Date(2027, 0, 30, 23, 50), 0);
	expect(plan.map(({ at }) => [at.getMonth(), at.getDate(), at.getHours()])).toEqual([[0, 31, 18], [1, 2, 18], [1, 9, 18]]);
});

test("names the record of the player, and keeps silent when notifications are off", async () => {
	await setReminders();
	expect(mockSchedule.mock.calls.map(([request]) => request.content.title)).toEqual(["remind.questsTitle", "remind.recordTitle:1240", "remind.comeTitle"]);
	mockSchedule.mockClear();
	mockState.on = false;
	await setReminders();
	expect(mockSchedule).not.toHaveBeenCalled();
});

test("coming back at once leaves no reminder behind", async () => {
	const leaving = setReminders();
	await clearReminders();
	await leaving;
	const left = new Set(mockSchedule.mock.calls.map(([request]) => request.identifier));
	mockCancel.mock.calls.forEach(([id]) => left.delete(id));
	expect(left.size).toBe(0);
});
