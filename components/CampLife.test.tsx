import { DAY_MS, MARCH_MS } from "@/constants/CampWorld";
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { getAnimatedStyle } from "react-native-reanimated";
import CampLife, { CampWorldLife } from "./CampLife";
import { orderPlot } from "@/constants/Frontier";
import { borders, TENT_X } from "@/constants/CampWorld";
import { Walker } from "./camp/people";
import { squadPostX } from "./camp/military";
import { RESTING } from "./camp/parts";
import { FOLK } from "@/constants/CampFolk";
import { FARM_X } from "@/constants/CampWorld";
import { archerCount } from "@/constants/CampLife";
import { freshFront, posts, type Front } from "@/constants/CampFront";
import CampScene, { useBoardWave } from "./CampScene";
import { NIGHT_MS } from "./camp/BoardBattle";
import { Monster } from "./camp/raiders";
import SiegeCampStrip from "./game/SiegeCampStrip";
import { emptyCamp } from "@/constants/Camp";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@/constants/CampStore", () => ({ loadCamp: async () => ({ stones: 0, earned: 30, levels: { wall: 2, tower: 2, fire: 1, flag: 0 }, styles: { wall: "classic", tower: "classic", fire: "classic", flag: "classic" }, ownedStyles: [] }) }));

const actors = (tree: TestRenderer.ReactTestRenderer) => {
	const layer = tree.root.findAll((node) => node.props?.testID === "camp-life" && typeof node.type === "string")[0];
	return layer ? layer.children.length : -1;
};
const flush = async () => {
	for (let i = 0; i < 4; i++) await act(async () => { await Promise.resolve(); });
};

// the first test of the file also pays for loading the whole scene
jest.setTimeout(90000);

describe("people and monsters of the camp", () => {
	const camp = { earned: 24, levels: { wall: 2, tower: 1, fire: 0, flag: 0 } };

  it("fills the camp with villagers, guards and archers by how far it has come", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampLife camp={camp} scale={4} />);
		});
		// 1 villager (24 stones), 1 knight (wall 2), 1 archer (tower 1), the sky and grass scenery, no monsters by day
		expect(actors(tree)).toBe(1 + 1 + 1 + 1);
		await act(async () => tree.unmount());
	});

	it("gathers monsters as the night nears and sends one more at the wall when it falls", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampLife camp={camp} scale={4} threat={0.2} />);
		});
		const calm = actors(tree);
		await act(async () => {
			tree.update(<CampLife camp={camp} scale={4} threat={0.95} />);
		});
		const near = actors(tree);
		expect(near).toBeGreaterThan(calm);
		await act(async () => {
			tree.update(<CampLife camp={camp} scale={4} threat={0.95} surge={1} />);
		});
		expect(actors(tree)).toBe(near + 1);
		await act(async () => tree.unmount());
	});

	it("draws nothing when the device is weak", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampLife camp={camp} scale={4} lively={false} threat={1} />);
		});
		expect(actors(tree)).toBe(-1);
		await act(async () => tree.unmount());
	});

	it("is part of the camp scene, and can be switched off there", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampScene levels={{ ...emptyCamp().levels, wall: 1 }} earned={9} width={256} />);
		});
		expect(tree.root.findAll((node) => node.props?.testID === "camp-life").length).toBeGreaterThan(0);
		await act(async () => {
			tree.update(<CampScene levels={{ ...emptyCamp().levels, wall: 1 }} earned={9} width={256} lively={false} />);
		});
		expect(tree.root.findAll((node) => node.props?.testID === "camp-life").length).toBe(0);
		await act(async () => tree.unmount());
	});
});

describe("the camp above the board in Siege", () => {
	it("keeps the purse inside the board scene, and after a sortie shows the camp as it stands", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		const props = { nights: 1, movesToNight: 3, surge: 0, width: 350 };
		await act(async () => { tree = TestRenderer.create(<SiegeCampStrip {...props} coins={12} />); });
		await flush();
		expect(tree.root.findByProps({ testID: "siege-camp-strip" }).findByProps({ testID: "siege-purse" })).toBeTruthy();
		expect(tree.root.findAllByProps({ testID: "camp-fence" }).length).toBeGreaterThan(0);
		await act(async () => tree.update(<SiegeCampStrip {...props} summary />));
		expect(tree.root.findAllByProps({ testID: "siege-purse" })).toHaveLength(0);
		expect(tree.root.findAllByProps({ testID: "camp-fence" }).length).toBeGreaterThan(0);
		await act(async () => tree.unmount());
	});

	it("shows the player's own camp with the night coming", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<SiegeCampStrip nights={2} movesToNight={1} surge={0} width={350} />);
		});
		await flush();
		expect(tree.root.findAll((node) => node.props?.testID === "siege-camp-strip").length).toBeGreaterThan(0);
		expect(tree.root.findAll((node) => node.props?.testID === "camp-scene").length).toBeGreaterThan(0);
		await act(async () => tree.unmount());
	});

	it("renders paid orders and fires only when the board confirmed a hit", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		const props = { nights: 1, movesToNight: 2, surge: 0, width: 350 };
		const has = (id: string) => tree.root.findAllByProps({ testID: id }).length > 0;
		await act(async () => {
			tree = TestRenderer.create(<SiegeCampStrip {...props} activity={{ deposit: 3, route: 0, charge: 2 }} />);
		});
		for (const id of ["siege-treasury", "siege-caravan", "siege-engine"]) expect(has(id)).toBe(true);
		expect(has("siege-boulder")).toBe(false);
		await act(async () => tree.update(<SiegeCampStrip {...props} surge={1} activity={{ shot: 5, proceeds: 7, charge: 0 }} />));
		expect(has("siege-boulder")).toBe(true);
		expect(has("siege-caravan")).toBe(true);
		await act(async () => tree.update(<SiegeCampStrip {...props} activity={{ charge: 0 }} />));
		expect(has("siege-boulder")).toBe(false);
		expect(has("siege-treasury")).toBe(false);
		expect(has("siege-caravan")).toBe(false);
		expect(has("siege-engine")).toBe(true);
		await act(async () => tree.unmount());
	});

	it("shows the wide camp over the board, where the raid follows the night on the board and nothing can be steered", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<SiegeCampStrip nights={2} movesToNight={1} surge={0} width={350} />);
		});
		await flush();
		// the world's own life (raid, riders, stands) is there ...
		expect(tree.root.findAll((node) => node.props?.testID === "camp-world-life").length).toBeGreaterThan(0);
		// ... and the buttons that steer the monarch are not
		expect(tree.root.findAll((node) => node.props?.accessibilityLabel === "Ride left").length).toBe(0);
		await act(async () => tree.unmount());
	});

	it("gathers the monsters before the wall as the night nears, sends a wave when it falls and keeps them away by day", async () => {
		const foesAt = async (movesToNight: number, surge = 0) => {
			let tree!: TestRenderer.ReactTestRenderer;
			await act(async () => {
				tree = TestRenderer.create(<SiegeCampStrip nights={0} movesToNight={movesToNight} surge={surge} width={350} />);
			});
			await flush();
			const stage = tree.root.findAllByType(CampWorldLife)[0]?.props.stage;
			const count = { lurking: tree.root.findAllByType(Monster).length, wave: tree.root.findAll((n) => typeof n.type === "string" && n.props.testID === "board-foe").length };
			await act(async () => tree.unmount());
			// the raid of the camp itself has its own nights: the strip never starts it
			expect(stage).toBe("away");
			return count;
		};
		expect((await foesAt(1)).lurking).toBeGreaterThan(1);
		expect(await foesAt(40)).toEqual({ lurking: 0, wave: 0 });
		expect((await foesAt(10, 1)).wave).toBeGreaterThan(2);
	});

	it("finishes the night once, even when another move lands during the attack", async () => {
		jest.useFakeTimers();
		let tree!: TestRenderer.ReactTestRenderer;
		let current = "";
		function Probe({ threat, surge }: { threat: number; surge: number }) {
			current = useBoardWave(true, surge, threat);
			return null;
		}
		const scene = (threat: number, surge: number) => <Probe threat={threat} surge={surge} />;
		try {
			await act(async () => { tree = TestRenderer.create(scene(0.5, 0)); });
			const stage = () => current;
			expect(stage()).toBe("walk");
			await act(async () => tree.update(scene(0, 1)));
			expect(stage()).toBe("attack");
			await act(async () => tree.update(scene(0.1, 1)));
			await act(async () => { jest.advanceTimersByTime(NIGHT_MS - 600); });
			expect(stage()).toBe("die");
			await act(async () => { jest.advanceTimersByTime(1800); });
			expect(stage()).toBe("away");
		} finally {
			await act(async () => tree?.unmount());
			jest.useRealTimers();
		}
	});

	it("keeps manual riding available with reduced effects and disables the hidden hub", async () => {
		const fx = jest.spyOn(require("./SkinFx"), "useReducedFx").mockReturnValue(true);
		let tree!: TestRenderer.ReactTestRenderer;
		const props = { levels: { wall: 2, tower: 2, fire: 1, flag: 0 }, earned: 30, width: 384, wide: true };
		try {
			await act(async () => { tree = TestRenderer.create(<CampScene {...props} />); });
			expect(tree.root.findByProps({ testID: "camp-quiet" })).toBeTruthy();
			expect(tree.root.findByProps({ accessibilityLabel: "Ride left" })).toBeTruthy();
			expect(tree.root.findAllByProps({ testID: "camp-world-life" })).toHaveLength(0);
			await act(async () => tree.update(<CampScene {...props} lively={false} />));
			expect(tree.root.findAllByProps({ accessibilityLabel: "Ride left" })).toHaveLength(0);
		} finally {
			await act(async () => tree?.unmount());
			fx.mockRestore();
		}
	});

	it("keeps both flanks, drops and board workers in reduced motion", async () => {
		jest.useFakeTimers();
		const fx = jest.spyOn(require("./SkinFx"), "useReducedFx").mockReturnValue(true);
		let tree!: TestRenderer.ReactTestRenderer;
		const props = { levels: { wall: 0, tower: 0, fire: 0, flag: 0 }, earned: 0, width: 384, wide: true };
		try {
			await act(async () => { tree = TestRenderer.create(<CampScene {...props} />); });
			const count = (testID: string) => tree.root.findAllByProps({ testID }).length;
			expect(count("camp-invader-west")).toBe(0);
			await act(async () => { jest.advanceTimersByTime(DAY_MS + MARCH_MS); });
			// the first night comes from one side only
			expect(count("camp-invader-west")).toBeGreaterThan(0);
			expect(count("camp-invader-east")).toBe(0);
			// a raid is on, but nobody stands near the rider in the middle of the camp: nothing to strike, no button
			await act(async () => { jest.advanceTimersByTime(300); });
			expect(count("camp-strike")).toBe(0);
			expect(count("camp-rain")).toBe(0);
			// there is not one archer in this camp: nobody falls by himself
			await act(async () => { jest.advanceTimersByTime(1250); });
			expect(count("camp-invader-west")).toBeGreaterThan(0);
			expect(count("camp-drop")).toBe(0);
			await act(async () => tree.update(<CampScene {...props} raids={false} surge={1} activity={{ charge: 0, shot: 5, proceeds: 7 }} crew={{ farmers: 1, builders: 1 }} />));
			expect(count("siege-boulder")).toBe(0);
			for (const id of ["siege-engine", "siege-caravan", "siege-treasury", "camp-still-farmer", "camp-still-builder", "board-foe"]) expect(count(id)).toBeGreaterThan(0);
			expect(count("camp-strike")).toBe(0);
			await act(async () => tree.update(<CampScene {...props} lively={false} />));
			expect(count("camp-quiet")).toBe(0);
		} finally {
			await act(async () => tree?.unmount());
			fx.mockRestore();
			jest.useRealTimers();
		}
	}, 90000);

	it("turns the morning hunt and harvest into separate pickups before nightfall", async () => {
		jest.useFakeTimers();
		const fx = jest.spyOn(require("./SkinFx"), "useReducedFx").mockReturnValue(true);
		let tree!: TestRenderer.ReactTestRenderer;
		try {
			await act(async () => {
				tree = TestRenderer.create(<CampScene levels={{ wall: 0, tower: 2, fire: 1, flag: 0 }} districts={{ mill: 1 }} earned={30} width={384} wide />);
			});
			const count = (testID: string) => tree.root.findAllByProps({ testID }).length;
			expect(count("camp-hare")).toBeGreaterThan(0);
			expect(count("camp-drop")).toBe(0);
			await act(async () => { jest.advanceTimersByTime(5900); });
			expect(count("camp-hare")).toBe(0);
			const hunt = count("camp-drop");
			expect(hunt).toBeGreaterThan(0);
			await act(async () => { jest.advanceTimersByTime(20400); });
			// the harvest of the mill: a coin, and one more for the farms of the first level
			expect(count("camp-drop")).toBe(3 * hunt);
			await act(async () => { jest.advanceTimersByTime(DAY_MS - 26300); });
			expect(count("camp-drop")).toBe(0);
		} finally {
			await act(async () => tree?.unmount());
			fx.mockRestore();
			jest.useRealTimers();
		}
	}, 90000);

	it("gives the hub scene its steering buttons", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => {
			tree = TestRenderer.create(<CampScene levels={{ wall: 2, tower: 2, fire: 1, flag: 0 }} earned={30} width={384} wide />);
		});
		await flush();
		expect(tree.root.findAll((node) => node.props?.accessibilityLabel === "Ride left").length).toBeGreaterThan(0);
		expect(tree.root.findAll((node) => node.props?.accessibilityLabel === "Ride right").length).toBeGreaterThan(0);
		await act(async () => tree.unmount());
	});
});

describe("the people of the wide camp", () => {
	const camp = { earned: 30, levels: { wall: 2, tower: 2, fire: 1, flag: 0 } };
	const at = (v: number) => ({ value: v }) as never;
	const world = (props: Partial<React.ComponentProps<typeof CampWorldLife>>) =>
		<CampWorldLife camp={camp} mill={1} scale={4} heroX={at(300)} gallop={at(0)} {...props} />;
	const host = (tree: TestRenderer.ReactTestRenderer, id: string) => tree.root.findAll(n => n.props?.testID === id && typeof n.type === "string");
	beforeEach(() => jest.useFakeTimers());
	afterEach(() => jest.useRealTimers());

	it("adds no second set of villagers to the wide camp", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(<CampLife wide camp={camp} scale={4} />); });
		// only the sky scenery is left: the archer of the tower belongs to CampWorldLife too
		expect(actors(tree)).toBe(1);
		await act(async () => tree.unmount());
	});

	it("keeps the second builder on screen from day to night and back", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(world({ hammersHeld: 2 })); });
		await act(async () => { jest.advanceTimersByTime(100); });
		const first = host(tree, "camp-mate")[0];
		expect(first).toBeTruthy();
		for (const stage of ["walk", "away"] as const) {
			await act(async () => tree.update(world({ hammersHeld: 2, stage, daylight: stage === "away" })));
			await act(async () => { jest.advanceTimersByTime(3000); });
			expect(host(tree, "camp-mate")[0]).toBe(first);
		}
		await act(async () => tree.unmount());
	}, 60000);

	it("draws one archer for every bow, and nobody for a bow on the rack", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(world({ bowsHeld: 5, front: { ...freshFront, rack: { bow: 3 } } })); });
		await act(async () => { jest.advanceTimersByTime(100); });
		expect(host(tree, "camp-wall-walker")).toHaveLength(5);
		await act(async () => tree.unmount());
	});

	it("keeps a crowd in order: forty archers, ten builders, thirty farmers, and nobody outside the walls or in the shoes of his neighbour", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		const farmers = Array.from({ length: 30 }, (_, id) => ({ id, farm: "mill" as const, since: 0 }));
		const at = (over: object) => world({ bowsHeld: 40, hammersHeld: 10, front: { ...freshFront, farmers, spare: 12 }, ...over });
		await act(async () => { tree = TestRenderer.create(at({})); });
		await act(async () => { jest.advanceTimersByTime(100); });
		expect([host(tree, "camp-wall-walker").length, host(tree, "camp-mate").length, host(tree, "camp-spare").length]).toEqual([40, 9, 12]);
		const spots = tree.root.findAll(n => typeof n.type !== "string" && n.props?.spot !== undefined && n.props?.inward !== undefined).map(n => n.props.spot as number);
		const west = spots.filter(x => x < 300), { west: gate, east } = borders(2);
		expect([west.length, new Set(spots).size]).toEqual([20, 40]);
		for (const x of spots) { expect(x).toBeGreaterThan(gate); expect(x).toBeLessThan(east); }
		expect(Math.max(...west) - Math.min(...west)).toBeLessThan(17);
		await act(async () => tree.update(at({ stage: "attack", daylight: false })));
		await act(async () => { jest.advanceTimersByTime(3000); });
		await act(async () => tree.unmount());
	}, 60000);

	it("a vagrant runs for the coin on the grass, and is hired only when he has picked it up", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		const picked: number[] = [], coin = TENT_X - 20;
		const at = (front: Partial<Front>) => world({ pick: (x: number) => picked.push(x), front: { ...freshFront, ...front } });
		await act(async () => { tree = TestRenderer.create(at({})); });
		await act(async () => { jest.advanceTimersByTime(200); });
		await act(async () => tree.update(at({ tossed: [coin] })));
		expect([host(tree, "camp-tossed").length, picked]).toEqual([1, []]);
		await act(async () => { jest.advanceTimersByTime(4000); });
		expect(picked).toEqual([coin]);
		await act(async () => tree.update(at({ vagrants: 1, spare: 1, coming: [{ since: Date.now(), x: coin }] })));
		expect([host(tree, "camp-tossed").length, host(tree, "camp-vagrant").length, host(tree, "camp-spare").length]).toEqual([0, 1, 1]);
		await act(async () => tree.unmount());
	});

	it("the hammers ring only while a builder stands before the work, and stop when the night drives him in", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		const told: (string | undefined)[] = [];
		// a plot beyond the walls
		const front = orderPlot(freshFront, 3), at = (over: object) => world({ hammersHeld: 1, front, hammer: (key?: string) => told.push(key), ...over });
		await act(async () => { tree = TestRenderer.create(at({ hammersHeld: 0 })); });
		await act(async () => { jest.advanceTimersByTime(20000); });
		expect(told).toEqual([]);
		await act(async () => tree.update(at({})));
		await act(async () => { jest.advanceTimersByTime(500); });
		expect(told).toEqual([]);
		await act(async () => { jest.advanceTimersByTime(20000); });
		expect(told).toEqual(["plot3t"]);
		expect(host(tree, "camp-work-plot")).toHaveLength(1);
		await act(async () => tree.update(at({ stage: "walk", daylight: false })));
		expect(told).toEqual(["plot3t", undefined]);
		await act(async () => tree.unmount());
	}, 60000);

	it("brings the wall archers down by day and puts them up for the night", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		await act(async () => { tree = TestRenderer.create(world({ daylight: true })); });
		await act(async () => { jest.advanceTimersByTime(100); });
		expect(host(tree, "camp-wall-perch")).toHaveLength(0);
		await act(async () => tree.update(world({ stage: "walk", daylight: false })));
		// a few steps to the foot of the wall
		await act(async () => { jest.advanceTimersByTime(2000); });
		expect(host(tree, "camp-wall-perch").length).toBeGreaterThan(0);
		await act(async () => tree.unmount());
	});

	it("posts the squads behind one another, and the horn brings them all to one wall", () => {
		const squads = [{ side: "west", knight: true, archers: 4, armour: 0 }, { side: "west", knight: true, archers: 4, armour: 0 }] as Front["squads"];
		const front = { ...freshFront, squads } as Front;
		const map = posts(260, 378);
		expect(squadPostX(front, map, 0)).toBe(map.westCoin);
		expect(squadPostX(front, map, 1)).toBe(map.westCoin + 17);
		expect(squadPostX({ ...front, horn: "east" }, map, 1)).toBe(map.eastCoin - 17);
	});
});

// reanimated sets up its frame callbacks at import, on the real clock: let that finish before the clock is faked
beforeAll(() => new Promise(done => setTimeout(done, 100)));

it("turns a walker round at once: mirrored or not, never squashed in between", async () => {
	jest.useFakeTimers();
	const man = (to: number) => <Walker testID="turner" sheet={FOLK.classic.villager} scale={6} from={10} to={to} speed={8} />;
	let tree!: TestRenderer.ReactTestRenderer;
	await act(async () => { tree = TestRenderer.create(man(20)); });
	const seen: number[] = [];
	const sample = async (ms: number) => {
		for (let t = 0; t < ms; t += 50) {
			await act(async () => { jest.advanceTimersByTime(50); });
			const node = tree.root.findAll(n => n.props?.testID === "turner" && typeof n.type === "string")[0];
			const style = getAnimatedStyle(node as any) as { transform: { scaleX?: number }[] };
			seen.push(style.transform.find(part => part.scaleX !== undefined)!.scaleX!);
		}
	};
	await sample(600);
	await act(async () => tree.update(man(0)));
	await sample(600);
	expect(seen.every(v => v === 1 || v === -1)).toBe(true);
	expect(seen[0]).toBe(1);
	expect(seen[seen.length - 1]).toBe(-1);
	await act(async () => tree.unmount());
	jest.useRealTimers();
});
