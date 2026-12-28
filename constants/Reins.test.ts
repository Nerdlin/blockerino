import { createReins, FAR, HOLD, PULL, SLIDE, type Rein } from "./Reins";

const play = (act: (reins: ReturnType<typeof createReins>) => void) => {
	const said: Rein[] = [];
	act(createReins((rein) => said.push(rein)));
	return said;
};

it("rides the way the finger slides, gallops when it goes far, and stops when it is lifted", () => {
	expect(play((r) => { r.down(200, 100, 0); r.move(200 + SLIDE, 102); r.move(200 + FAR, 104); r.move(200 + FAR + 5, 160); r.up(900); })).toEqual([
		{ t: "ride", dir: 1, fast: false }, { t: "ride", dir: 1, fast: true }, { t: "ride", dir: 0, fast: false },
	]);
});
it("turns round without lifting the finger", () => {
	expect(play((r) => { r.down(200, 100, 0); r.move(240, 100); r.move(160, 100); }).map((s) => s.t === "ride" && s.dir)).toEqual([1, -1]);
});
it("held still means the side it lies on", () => {
	expect(play((r) => { r.down(100, 100, 0); r.rest(HOLD - 1, 700); })).toEqual([]);
	expect(play((r) => { r.down(100, 100, 0); r.rest(HOLD, 700); r.up(800); })).toEqual([{ t: "ride", dir: -1, fast: false }, { t: "ride", dir: 0, fast: false }]);
	expect(play((r) => { r.down(600, 100, 0); r.rest(HOLD, 700); })).toEqual([{ t: "ride", dir: 1, fast: false }]);
});
it("pays while it is pulled down, and never rides in the middle of that", () => {
	expect(play((r) => { r.down(300, 100, 0); r.move(304, 100 + PULL); r.move(380, 180); r.rest(900, 700); r.up(1200); })).toEqual([{ t: "pull", on: true }, { t: "pull", on: false }]);
});
it("a short touch is one coin or one blow; a finger taken away by the system is nothing", () => {
	expect(play((r) => { r.down(300, 100, 0); r.move(303, 104); r.up(90); })).toEqual([{ t: "tap" }]);
	expect(play((r) => { r.down(300, 100, 0); r.drop(); r.up(50); })).toEqual([]);
	expect(play((r) => { r.down(300, 100, 0); r.move(340, 100); r.drop(); })).toEqual([{ t: "ride", dir: 1, fast: false }, { t: "ride", dir: 0, fast: false }]);
});
describe("where something can be paid for", () => {
	const at = (act: (reins: ReturnType<typeof createReins>) => void) => { const said: Rein[] = []; act(createReins((rein) => said.push(rein), () => true)); return said; };
	it("a finger that lies still pays for as long as it lies there", () => {
		expect(at((r) => { r.down(300, 100, 0); r.rest(HOLD, 700); r.rest(900, 700); r.up(1200); })).toEqual([{ t: "pull", on: true }, { t: "pull", on: false }]);
	});
	it("a slide leads the horse away at once, out of the middle of paying too", () => {
		expect(at((r) => { r.down(300, 100, 0); r.move(300 - SLIDE, 100); r.up(90); })[0]).toEqual({ t: "ride", dir: -1, fast: false });
		expect(at((r) => { r.down(300, 100, 0); r.rest(HOLD, 700); r.move(300 + FAR, 104); r.up(900); })).toEqual([
			{ t: "pull", on: true }, { t: "pull", on: false }, { t: "ride", dir: 1, fast: true }, { t: "ride", dir: 0, fast: false },
		]);
	});
	it("the edges of the picture still mean their side", () => {
		expect(at((r) => { r.down(20, 100, 0); r.rest(HOLD, 700); })).toEqual([{ t: "ride", dir: -1, fast: false }]);
	});
});
