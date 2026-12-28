import { createReins, FAR, HOLD, SLIDE, type Rein } from "./Reins";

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
it("knows no pull down: neither from a standstill nor on the ride", () => {
	expect(play((r) => { r.down(300, 100, 0, 700); r.move(304, 260); })).toEqual([]);
	expect(play((r) => { r.down(300, 100, 0, 700); r.move(304, 260); r.up(120); })).toEqual([{ t: "tap" }]);
	expect(play((r) => { r.down(340, 10, 0, 700); r.move(445, 10); r.move(444, 160); r.move(444, 210); r.up(500); })).toEqual([{ t: "ride", dir: 1, fast: true }, { t: "ride", dir: 0, fast: false }]);
});
it("a short touch is one coin or one blow; a finger taken away by the system is nothing", () => {
	expect(play((r) => { r.down(300, 100, 0); r.move(303, 104); r.up(90); })).toEqual([{ t: "tap" }]);
	expect(play((r) => { r.down(300, 100, 0); r.drop(); r.up(50); })).toEqual([]);
	expect(play((r) => { r.down(300, 100, 0); r.move(340, 100); r.drop(); })).toEqual([{ t: "ride", dir: 1, fast: false }, { t: "ride", dir: 0, fast: false }]);
});
describe("where something can be paid for", () => {
	const at = (act: (reins: ReturnType<typeof createReins>) => void) => { const said: Rein[] = []; act(createReins((rein) => said.push(rein))); return said; };
	it("a finger that lies still pays for as long as it lies there", () => {
		expect(at((r) => { r.down(300, 100, 0); r.rest(HOLD, 700); r.rest(900, 700); r.up(1200); })).toEqual([{ t: "pull", on: true }, { t: "pull", on: false }]);
	});
	it("a slide before the hold rides, but committed payments stay locked", () => {
		expect(at((r) => { r.down(300, 100, 0); r.move(300 - SLIDE, 100); r.up(90); })[0]).toEqual({ t: "ride", dir: -1, fast: false });
		expect(at((r) => { r.down(300, 100, 0); r.rest(HOLD, 700); r.move(300 + FAR, 104); r.up(900); })).toEqual([
			{ t: "pull", on: true }, { t: "pull", on: false },
		]);
	});
	it("the edges of the picture still mean their side", () => {
		expect(at((r) => { r.down(20, 100, 0); r.rest(HOLD, 700); })).toEqual([{ t: "ride", dir: -1, fast: false }]);
	});
});

it("protects the middle without any offer even under a long drifting hold", () => {
	for (const x of [301, 500, 699]) {
		expect(play(r => {
			r.down(x, 80, 0, 1000);
			r.move(x + 25, 82);
			r.rest(200, 1000);
			r.move(x - 38, 70);
			r.up(2100);
		})).toEqual([{ t: "pull", on: true }, { t: "pull", on: false }]);
	}
});
it("gallops on a second press on the same side without a coin", () => {
	const events = play(r => {
		r.down(60, 100, 0, 700); r.up(80);
		r.down(70, 110, 200, 700); r.rest(500, 700); r.up(600);
	});
	expect(events.map(e => e.t === "ride" && [e.dir, e.fast])).toEqual([[-1,false],[0,false],[-1,true],[0,false]]);
});
