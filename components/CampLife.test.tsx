import { MARCH_MS } from "@/constants/CampWorld";
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import CampLife, { CampWorldLife } from "./CampLife";
import CampScene, { useBoardWave } from "./CampScene";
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
jest.setTimeout(20000);

describe("people and monsters of the camp", () => {
	const camp = { earned: 24, levels: { wall: 2, tower: 1, fire: 0, flag: 0 } };

	it("only releases arrows at a living target on the attacked flank", async () => {
    jest.useFakeTimers();
    let tree!: TestRenderer.ReactTestRenderer;
    const scene=(east:number)=><CampWorldLife camp={camp} scale={6} stage="attack" side="right" daylight={false}
      heroX={{value:310} as any} gallop={{value:0} as any} rifts={{west:0,east}}/>;
    try {
      await act(async()=>{ tree=TestRenderer.create(scene(0)); });
      const arrows=()=>tree.root.findAllByProps({testID:"siege-arrow"}).length;
      expect(arrows()).toBe(0);
      await act(async()=>tree.update(scene(3)));
      expect(arrows()).toBeGreaterThan(0);
      // Three first-night attackers fall at 1.4, 2.5 and 3.6 seconds on the defended flank.
      await act(async()=>{jest.advanceTimersByTime(4000);});
      expect(arrows()).toBe(0);
    } finally {
      await act(async()=>tree?.unmount());
      jest.useRealTimers();
    }
  });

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
	it("keeps the purse inside the board scene and replaces it with the fleeing thief on crown loss", async () => {
		let tree!: TestRenderer.ReactTestRenderer;
		const props = { nights: 1, movesToNight: 3, surge: 0, width: 350 };
		await act(async () => { tree = TestRenderer.create(<SiegeCampStrip {...props} coins={12} />); });
		await flush();
		expect(tree.root.findByProps({ testID: "siege-camp-strip" }).findByProps({ testID: "siege-purse" })).toBeTruthy();
		expect(tree.root.findAllByProps({ testID: "camp-fence" }).length).toBeGreaterThan(0);
		await act(async () => tree.update(<SiegeCampStrip {...props} summary fallen />));
		expect(tree.root.findAllByProps({ testID: "siege-purse" })).toHaveLength(0);
		expect(tree.root.findByProps({ testID: "siege-crown-lost" })).toBeTruthy();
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

	it("sends the monsters at the wall in the strip as the night nears, and keeps them away by day", async () => {
		const stageAt = async (movesToNight: number) => {
			let tree!: TestRenderer.ReactTestRenderer;
			await act(async () => {
				tree = TestRenderer.create(<SiegeCampStrip nights={0} movesToNight={movesToNight} surge={0} width={350} />);
			});
			await flush();
			const stage = tree.root.findAllByType(CampWorldLife)[0]?.props.stage;
			await act(async () => tree.unmount());
			return stage;
		};
		expect(await stageAt(1)).toBe("attack");
		expect(await stageAt(40)).toBe("away");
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
			await act(async () => { jest.advanceTimersByTime(800); });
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
			await act(async () => { jest.advanceTimersByTime(12000 + MARCH_MS); });
			expect(count("camp-invader-west")).toBeGreaterThan(0);
			expect(count("camp-invader-east")).toBeGreaterThan(0);
			expect(count("camp-strike")).toBeGreaterThan(0);
			expect(count("camp-rain")).toBe(0);
			await act(async () => { jest.advanceTimersByTime(1550); });
			expect(count("camp-drop")).toBeGreaterThan(0);
			await act(async () => tree.update(<CampScene {...props} raids={false} surge={1} activity={{ charge: 0, shot: 5, proceeds: 7 }} crew={{ farmers: 1, builders: 1 }} />));
			expect(count("siege-boulder")).toBe(0);
			for (const id of ["siege-engine", "siege-caravan", "siege-treasury", "camp-still-farmer", "camp-still-builder", "camp-invader-east"]) expect(count(id)).toBeGreaterThan(0);
			expect(count("camp-strike")).toBe(0);
			await act(async () => tree.update(<CampScene {...props} lively={false} />));
			expect(count("camp-quiet")).toBe(0);
		} finally {
			await act(async () => tree?.unmount());
			fx.mockRestore();
			jest.useRealTimers();
		}
	});

	it("turns the morning hunt and harvest into separate pickups before nightfall", async () => {
		jest.useFakeTimers();
		const fx = jest.spyOn(require("./SkinFx"), "useReducedFx").mockReturnValue(true);
		let tree!: TestRenderer.ReactTestRenderer;
		try {
			await act(async () => {
				tree = TestRenderer.create(<CampScene levels={{ wall: 0, tower: 2, fire: 1, flag: 0 }} earned={30} width={384} wide />);
			});
			const count = (testID: string) => tree.root.findAllByProps({ testID }).length;
			expect(count("camp-hare")).toBeGreaterThan(0);
			expect(count("camp-drop")).toBe(0);
			await act(async () => { jest.advanceTimersByTime(5900); });
			expect(count("camp-hare")).toBe(0);
			const hunt = count("camp-drop");
			expect(hunt).toBeGreaterThan(0);
			await act(async () => { jest.advanceTimersByTime(1400); });
			expect(count("camp-drop")).toBe(2 * hunt);
			await act(async () => { jest.advanceTimersByTime(4700); });
			expect(count("camp-drop")).toBe(0);
		} finally {
			await act(async () => tree?.unmount());
			fx.mockRestore();
			jest.useRealTimers();
		}
	}, 15000);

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
