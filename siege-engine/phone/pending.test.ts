import { createFarewell } from "./pending";

it("waits for every page to tell what it has, and for a silent one not for ever", async () => {
	jest.useFakeTimers();
	try {
		const farewell = createFarewell(700), asked: number[] = [];
		const leave = farewell.join((n) => asked.push(n));
		let done = false;
		void farewell.all().then(() => { done = true; });
		await Promise.resolve();
		expect(asked).toEqual([1]);
		expect(done).toBe(false);
		farewell.answered(1);
		for (let i = 0; i < 5; i++) await Promise.resolve();
		expect(done).toBe(true);
		done = false;
		void farewell.all().then(() => { done = true; });
		jest.advanceTimersByTime(701);
		for (let i = 0; i < 5; i++) await Promise.resolve();
		expect(done).toBe(true);
		leave();
		await farewell.all();
		expect(asked).toEqual([1, 2]);
	} finally {
		jest.useRealTimers();
	}
});
