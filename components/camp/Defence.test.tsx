import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { freshFront, type Front } from "@/constants/CampFront";
import { FoesContext, type Foes } from "@/constants/CampFoes";
import { BREAK_MS, borders, engineAt, pursuitMs } from "@/constants/CampWorld";
import { FOLK_RUN } from "@/constants/Stride";
import { SITE } from "@/constants/CampLayout";
import type { Party } from "@/constants/Raids";
import { FOLK } from "@/constants/CampFolk";
import { CampWorldLife } from "../CampLife";
import { Catapult } from "./Catapult";
import { Fence } from "./Fence";
import { Invaders } from "./Invaders";
import { Greed } from "./raiders";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/CampStore", () => ({ loadCamp: async () => ({ stones: 0, earned: 0, levels: { wall: 0, tower: 0, fire: 0, flag: 0 }, styles: {}, ownedStyles: [] }) }));
jest.setTimeout(30000);
// one fake clock for the whole file, after reanimated has set itself up on the real one
beforeAll(async () => { await new Promise(done => setTimeout(done, 100)); jest.useFakeTimers(); });
afterAll(() => jest.useRealTimers());

type Tree = TestRenderer.ReactTestRenderer;
const step = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const all = (tree: Tree, testID: string) => tree.root.findAll(n => n.props?.testID === testID && typeof n.type === "string");
const inner = borders(4), whole = { west: 115, east: 466 };
const draw = async (node: React.ReactElement) => { let tree!: Tree; await act(async () => { tree = TestRenderer.create(node); }); return tree; };

describe("the fence", () => {
	const scale = 6;
	const fence = (line: typeof whole, west = false) => <Fence inner={inner} line={line} fallen={{ west, east: false }} stone scale={scale} season="summer" quiet={false} live />;
	const reach = (tree: Tree) => ["camp-fence-west", "camp-fence-inner", "camp-fence-east"].map(id => all(tree, id).map(n => [n.props.style.left / scale, (n.props.style.left + n.props.style.width) / scale])[0]);

	it("runs from the castle to the outermost whole wall of each side and not a step farther", async () => {
		const tree = await draw(fence(inner));
		const [before, only, after] = reach(tree);
		expect([before, after]).toEqual([undefined, undefined]);
		expect(only[0]).toBeCloseTo(inner.west + 3);
		expect(only[1]).toBeCloseTo(inner.east - 3);
		await act(async () => tree.update(fence(whole)));
		const [west, middle, east] = reach(tree);
		expect([west[0], east[1]]).toEqual([118, 477]);
		// without a gap at the inner walls
		expect(west[1]).toBeCloseTo(middle[0]);
		expect(east[0]).toBeCloseTo(middle[1]);
		await act(async () => tree.unmount());
	});

	it("comes down behind a wall that is lost, and leaves splinters", async () => {
		const tree = await draw(fence(whole));
		await act(async () => tree.update(fence({ west: inner.west, east: whole.east }, true)));
		expect(all(tree, "camp-fence-west")).toHaveLength(0);
		expect(all(tree, "camp-fence-east")).toHaveLength(1);
		expect(all(tree, "fence-falls").length).toBeGreaterThan(8);
		await step(1500);
		expect(all(tree, "fence-falls")).toHaveLength(0);
		expect(all(tree, "fence-debris").length).toBeGreaterThan(5);
		await act(async () => tree.unmount());
	});
});

describe("the people outside the walls", () => {
	const life = (front: Front, props = {}) => <CampWorldLife camp={{ earned: 30, levels: { wall: 4, tower: 4, fire: 4, flag: 4 } }} scale={6} tier={4} mill={1} front={front} heroX={{ value: 310 } as any} gallop={{ value: 0 } as any} rifts={{ west: 3, east: 3 }} {...props} />;
	const walk = (tree: Tree, testID: string) => tree.root.findAll(n => n.props?.testID === testID && n.props.to !== undefined).map(n => ({ to: n.props.to as number, speed: n.props.speed as number }));

	it("run behind the nearest whole wall when dusk falls, and out again in the morning", async () => {
		// a farm with no wall before it on the western side
		const open: Front = { ...freshFront, land: { cleared: 3, built: 3 } };
		const tree = await draw(life(open));
		expect(walk(tree, "camp-plot-farmer-0")[0].to).toBeLessThan(inner.west);
		expect(walk(tree, "camp-harvester")[0].to).toBeLessThan(inner.west);
		await act(async () => tree.update(life(open, { dusk: true })));
		for (const id of ["camp-plot-farmer-0", "camp-harvester"]) {
			const [{ to, speed }] = walk(tree, id);
			expect(to).toBeGreaterThan(inner.west);
			expect(speed).toBe(FOLK_RUN);
		}
		// the archers go up at once: none is left to hunt
		for (const { to } of walk(tree, "camp-wall-walker")) expect(to).toBeGreaterThan(inner.west);
		await act(async () => tree.update(life(open)));
		expect(walk(tree, "camp-plot-farmer-0")[0].to).toBeLessThan(inner.west);
		await act(async () => tree.unmount());
	});

	it("bolt their doors where an outer wall stands, and fall back to the inner one when it is lost", async () => {
		const kept: Front = { ...freshFront, pikes: true, land: { cleared: 7, built: 7 } }, lost: Front = { ...kept, land: { cleared: 7, built: 3, fallen: 4 } };
		const night = { dusk: false, stage: "attack", daylight: false };
		const tree = await draw(life(kept, night));
		await act(async () => tree.update(life(kept, night)));
		expect(walk(tree, "camp-foreman").every(({ to }) => to > whole.west && to < inner.west || to > SITE.keep)).toBe(true);
		const post = () => tree.root.findAll(n => n.props?.post !== undefined && n.props.gate !== undefined).map(n => n.props.post as number).sort((a, b) => a - b)[0];
		expect(post()).toBeGreaterThan(whole.west);
		expect(post()).toBeLessThan(whole.west + 11);
		await act(async () => tree.update(life(lost, { ...night })));
		expect(post()).toBeGreaterThan(inner.west);
		const [farmer] = walk(tree, "camp-plot-farmer-0");
		if (farmer) expect(farmer.to).toBeGreaterThan(inner.west);
		for (const { to } of walk(tree, "camp-wall-walker")) expect(to).toBeGreaterThan(inner.west);
		await act(async () => tree.unmount());
	});
});

it("sends the wave on from a lost wall to the next one, and to the castle once there is none", async () => {
	const props = { season: "summer" as const, front: { ...freshFront, land: { cleared: 7, built: 7 } } as Front, tier: 4, leftWall: 115, rightWall: 376, night: 7, burning: false, daylight: false, party: { west: ["raider", "mask", "brute"], east: [], level: 12 } as Party,
		stage: "attack" as const, heroX: { value: 310 } as any, gallop: { value: 0 } as any, scale: 6, quiet: false, folk: () => FOLK.classic.builder as any, aim: () => {}, disarm: () => {}, alert: false, bows: [] };
	const goals = (tree: Tree) => tree.root.findAll(n => n.type === Greed && !!n.props.combat && n.props.endAt !== undefined).map(n => n.props.endAt as number);
	const tree = await draw(<Invaders {...props} />);
	expect(goals(tree)).toHaveLength(3);
	for (const at of goals(tree)) expect(at).toBeLessThan(115);
	await act(async () => tree.update(<Invaders {...props} leftWall={inner.west} />));
	for (const at of goals(tree)) { expect(at).toBeGreaterThan(200); expect(at).toBeLessThan(inner.west); }
	await act(async () => tree.update(<Invaders {...props} leftWall={inner.west} westDown />));
	for (const at of goals(tree)) expect(Math.abs(at - SITE.keep)).toBeLessThan(20);
	expect(pursuitMs(115, inner.west)).toBe(BREAK_MS + (inner.west - 115) / 9 * 1000);
	await act(async () => tree.unmount());
});

describe("the engine", () => {
	const grown: Front = { ...freshFront, land: { cleared: 7, built: 7 } };
	const ready = { current: false };
	const engine = (front: Front, props = {}) => <Catapult front={front} line={115} shelter={128} battle={false} asleep={false} shot={0} incendiary={false} scale={6} quiet={false} sheet={FOLK.classic.builder as any} season="summer" gone={{}} back={() => undefined} ready={ready} {...props} />;
	const men = (tree: Tree) => tree.root.findAll(n => n.props?.testID === "siege-operator" && n.props.to !== undefined).map(n => n.props.to as number);

	it("is fetched from the workshop by two builders, who roll it to the outermost wall", async () => {
		const tree = await draw(engine(grown));
		expect(men(tree)).toHaveLength(0);
		await act(async () => tree.update(engine({ ...grown, engine: true })));
		expect(all(tree, "siege-engine")).toHaveLength(1);
		// both run to it first, and it does not shoot before it stands at the wall
		expect(men(tree)).toHaveLength(2);
		for (const to of men(tree)) expect(Math.abs(to - SITE.workshop)).toBeLessThan(8);
		expect(ready.current).toBe(false);
		// in steps: what a man does on arriving is decided between them
		for (let ms = 0; ms < 16000; ms += 1000) await step(1000);
		for (const to of men(tree)) expect(to).toBeLessThan(engineAt(115) + 12);
		for (let ms = 0; ms < 14000; ms += 1000) await step(1000);
		expect(ready.current).toBe(true);
		await act(async () => tree.unmount());
	});

	it("is struck by raiders who reach it; at the first blow its men let go and run", async () => {
		const blow = jest.fn(), foes: Foes = new Map([["a", { kind: "raider", at: () => engineAt(115) + 3, left: () => 1, hurt: () => {} }]]);
		const scene = (front: Front) => <FoesContext.Provider value={foes}>{engine(front, { battle: true, blow, shelter: 275 })}</FoesContext.Provider>;
		const tree = await draw(scene({ ...grown, engine: true }));
		await step(300);
		expect(blow).toHaveBeenCalledTimes(1);
		await act(async () => tree.update(scene({ ...grown, engine: true, cracked: true })));
		for (const to of men(tree)) expect(to).toBeGreaterThanOrEqual(275);
		await step(1800);
		expect(blow).toHaveBeenCalledTimes(2);
		await act(async () => tree.update(scene(grown)));
		expect(all(tree, "siege-engine")).toHaveLength(0);
		expect(men(tree)).toHaveLength(2);
		expect(tree.root.findAll(n => n.props?.testID === "engine-wreck").length).toBeGreaterThan(0);
		await act(async () => tree.unmount());
	});

	it("works with one man when the other has been robbed", async () => {
		const tree = await draw(engine({ ...grown, engine: true }, { gone: { gunner0: {} } }));
		expect(men(tree)).toHaveLength(1);
		await act(async () => tree.unmount());
	});
});

it("puts the archer of the castle on the floor of his own tower, however high the best one is", async () => {
	jest.useRealTimers();
	const CampScene = require("../CampScene").default, { freshFront: fresh, frontAtom } = require("@/constants/CampFront"), { createStore, Provider } = require("jotai");
	const row = async (tower: number, own: number) => {
		const store = createStore();
		store.set(frontAtom, { ...fresh, heights: { west: 1, east: 1, tower: own } });
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<Provider store={store}><CampScene wide lively={false} width={384} earned={30} levels={{ wall: 1, tower, fire: 1, flag: 0 }} shop={{ coins: 1, price: () => 1, buy: async () => true, label: () => "" }} /></Provider>); });
		const life = tree.root.findAll(n => n.props?.wide === true && n.props?.towerReady !== undefined && n.props?.camp)[0].props.camp.levels.tower;
		await act(async () => tree.unmount());
		return life;
	};
	expect(await row(3, 1)).toBe(1);
	expect(await row(3, 3)).toBe(3);
});
