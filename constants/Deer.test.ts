import { CLOSE, FLEE_CELLS, freshDeer, MARK_GRACE_MS, MARK_WAIT_MS, stepHunted, type Deer } from "./Deer";

const mark = 200, start = 150;
const run = (deer: Deer, ms: number, over: Partial<Parameters<typeof stepHunted>[2]> = {}) => {
	const events: string[] = [];
	for (let t = 0; t < ms; t += 50) {
		const step = stepHunted(deer, 50, { rider: null, west: 105, east: mark, mark, start, loose: false, ...over });
		deer = step.deer;
		if (step.event) events.push(step.event);
	}
	return { deer, events };
};
/** driven by a rider behind him until he stands before the bows */
const driven = () => {
	let deer = freshDeer(190);
	for (let i = 0; i < 100 && deer.held === undefined; i++)
		deer = stepHunted(deer, 50, { rider: deer.x - 12, speed: 8, west: 105, east: mark, mark, start, loose: false }).deer;
	return deer;
};

it("is driven up to the mark and stands there for the archer", () => {
	const deer = driven();
	expect([deer.x, deer.mode, deer.held]).toEqual([mark, "look", 0]);
	expect(run(deer, MARK_WAIT_MS - 100).events).toEqual([]);
});

it("with nobody to shoot him turns for the wood instead of standing for ever, and can be driven up again", () => {
	const away = run(driven(), MARK_WAIT_MS + 100);
	expect(away.events).toEqual(["fled"]);
	expect(away.deer.way).toBe(-1);
	const rested = run(away.deer, FLEE_CELLS / 14.5 * 1000 + 100).deer;
	expect(rested.x).toBe(mark - FLEE_CELLS);
	expect([rested.flee, rested.held]).toEqual([undefined, undefined]);
	// and he grazes and strolls as before
	expect(run(rested, 20000).deer.gone).toBeGreaterThan(rested.gone);
});

it("bolts sooner from a rider who comes right up to him, though not while the archer draws", () => {
	const rider = mark - CLOSE + 1;
	expect(run(driven(), MARK_GRACE_MS - 100, { rider }).events).toEqual([]);
	expect(run(driven(), MARK_GRACE_MS + 100, { rider }).events).toEqual(["fled"]);
	expect(run(driven(), MARK_WAIT_MS * 2, { rider, loose: true }).events).toEqual([]);
});
