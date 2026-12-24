import type { SelOut } from "./selout";

// Every number worth tuning in the Siege renderer. Lengths are virtual pixels of the 480x270 canvas unless a name says
// "cells" (one world cell is 6 virtual pixels); times are seconds; colours are 0xRRGGBB.

export const SIEGE_CONFIG = {
	view: { width: 480, height: 270, cell: 6 },
	loop: { step: 1 / 60, maxSteps: 5, maxFps: 105 },

	/** The rider on the screen follows the rider of the game rules on a spring, so he speeds up, coasts and turns with weight. */
	hero: { stiffness: 190, damping: 25, snapCells: 30, idleBelow: 0.45, trotFrom: 3.6, gallopFrom: 7.4,
		strideWalk: 4.2, strideRun: 7, bobTrot: 0.7, bobGallop: 1.5, /** a layered mount has no gallop sheet: a longer bounce tells it is running */ bobLayered: 2,
		/** the rider's own colours are a little brighter than the art, so he is found at a glance */ lift: 1.22 },
	/** By night people, beasts and raiders are lifted out of the dark: brighter colours and a rim of moonlight. */
	moonlit: { lift: 1.7, rim: 0x9fb6ee, bloodRim: 0xff8a78, rimAmount: 0.62, /** smaller things than this get no rim, grid pixels */ minHeight: 8 },
	/** The black line round every sprite takes the sprite's own colour (siege-engine/selout.ts). */
	selOut: {
		/** 0 leaves the art as it was drawn, 1 has no black line at all */ selOutStrength: 0.92,
		/** the new line is this much darker than the pixels next to it */ darken: 0.5,
		/** the brightest channel of a pixel of the line, 0..1 */ threshold: 0.27,
		/** deepest line, and how far to look for a colour, in pixels of the art */ width: 2, reach: 3,
		/** how far along the line a colour travels to a part that has none near it */ spread: 10,
		/** the raiders have to stand out: most of their line stays, and nothing changes round a glowing eye or a mask */
		enemies: { files: /greed|monster|fiend|nest|abyss|kidnap/i, selOutStrength: 0.4, width: 1, eyes: 2, eyeLight: 0.72, /** the eyes shine on every frame: 0 as the reduced art has them, 1 in their full colour */ eyesLit: 0.9 },
	},
	/** Air between us and a layer: how far its colours go towards the sky by day (`haze`), and how rich they are (`rich`, 1 as drawn). */
	air: {
		haze: { forest: 0.22, back: 0.07 },
		/** the haze is thicker or thinner with the fog of the hour: 0 not at all, 1 fully */ withFog: 0.35,
		rich: { forest: 0.88, back: 0.95, build: 1.06, fire: 1, units: 1.1, hero: 1.12, front: 1.12, bank: 1.04 },
		/** layers this rich or richer move towards `warmRich` under dusk light */ warmFrom: 1.1, warmRich: 0.88,
	},
	/** The deep wood: how much darker the sky and the far trees, the trees by the road, and the road itself; the light that falls through; the mist. */
	woods: { sky: 0.5, trees: 0.3, road: 0.1, shafts: 0.3, moonShafts: 0.09, mist: 0.5, /** cells over which the wood closes */ fade: 14, /** the roof moves a little faster than the road */ roof: 1.14, roofBack: 0.8, roofStep: 70, roofFade: 46 },
	/** Things behind the road are a little darker than things on it. */
	depth: { forest: 1, back: 0.8, build: 1, fire: 1, units: 1, hero: 1, front: 1, bank: 1 },
	/** Spring camera: cells ahead of the rider at rest and at full gallop. */
	camera: { /** the camera that watches a place */ stiffness: 26, damping: 10.2, /** the view past the rider */ leadStiffness: 14, leadDamping: 7.5, leadRest: 2.5, leadPerSpeed: 0.62, leadMax: 9, /** of the width in view */ leadShare: 0.22 },
	/** Multiplies the light and the haze of every hour. */
	seasons: { spring: [0.97, 1.02, 1], summer: [1.04, 1, 0.94], autumn: [1.07, 0.94, 0.84], winter: [0.92, 0.97, 1.09] },

	wind: { strength: 1, gustSpeed: 1.05, travel: 0.03, treePixels: 2.4, bushPixels: 1.2, grassPixels: 2, stormBoost: 1.7 },

	water: {
		/** Sideways shift of a row: at the bank, and how much it grows towards the viewer. */
		amplitude: 0.7, amplitudeDepth: 2.6,
		rowFrequency: 0.34, speed: 1.5, secondFrequency: 0.9, secondSpeed: 0.7,
		/** Above 1 the reflection is squashed, so high roofs fit in. */
		squash: 1.55,
		/** How much of the reflection is lost at the bank and at the bottom of the picture. */
		mixNear: 0.16, mixFar: 0.62,
		glints: 0.5, glintDensity: 0.055, foam: 0.35,
	},

	light: {
		max: 28,
		/** Radius in cells, brightness, how much it flickers (0..1), glow in the air. */
		kinds: {
			fire: { radius: 15, power: 1.35, flicker: 0.16, halo: 0.2 },
			torch: { radius: 9, power: 1.05, flicker: 0.2, halo: 0.16 },
			forge: { radius: 10, power: 1.1, flicker: 0.12, halo: 0.14 },
			window: { radius: 6.5, power: 0.95, flicker: 0.03, halo: 0.12 },
			beacon: { radius: 26, power: 1.5, flicker: 0.05, halo: 0.3 },
			rift: { radius: 13, power: 0.95, flicker: 0.1, halo: 0.2 },
			gem: { radius: 6, power: 0.8, flicker: 0.06, halo: 0.16 },
			/** a small lantern on the saddle, so the rider is never lost in the dark */
			rider: { radius: 11, power: 0.7, flicker: 0.05, halo: 0.03 },
			cave: { radius: 17, power: 1.35, flicker: 0.12, halo: 0.12 },
			blast: { radius: 30, power: 2, flicker: 0.2, halo: 0.4 },
		},
		/** Side light on the edges of sprites facing a lamp: what makes them look round. */
		relief: 0.75,
		/** Steps of brightness, joined by a pixel dither. */
		steps: 22,
		/** By day the lamps are barely seen. */
		dayPower: 0.16,
		contactShadow: 0.32,
	},

	fog: { ground: 0.3, water: 0.34, groundHeight: 26, waterHeight: 20, speed: 5, scale: 46, steps: 5, vignette: 0.2, /** air between the near forest and the village */ veil: 0.5 },

	/** The look of each time of day. `ambient` multiplies the world, `haze` colours the distance and the fog. */
	phases: {
		dawn: { top: 0x46588f, mid: 0xb98fab, low: 0xffd8a2, ambient: 0xdcc8c6, haze: 0xd9b3b0, tint: 0xfff0e6, stars: 0.12, fog: 1.35, sun: 0xffd98c, water: 0x3c4a6a },
		day: { top: 0x4f86c0, mid: 0x93bdd8, low: 0xe9e4c8, ambient: 0xfffaf0, haze: 0xb2cbd2, tint: 0xffffff, stars: 0, fog: 0.5, sun: 0xfff3c4, water: 0x2e5672 },
		dusk: { top: 0x3b3a72, mid: 0xb3597c, low: 0xffb257, ambient: 0xf0b48c, haze: 0xc98679, tint: 0xfff0dc, stars: 0.1, fog: 0.9, sun: 0xffc06a, water: 0x43385e },
		night: { top: 0x080c22, mid: 0x171d42, low: 0x3a3b68, ambient: 0x64719f, haze: 0x323b66, tint: 0xeef2ff, stars: 1, fog: 1.1, sun: 0xdfe9ff, water: 0x0f1734 },
		blood: { top: 0x16030d, mid: 0x460d20, low: 0x94293a, ambient: 0x8d4a56, haze: 0x51182a, tint: 0xffe2dc, stars: 0.35, fog: 1.3, sun: 0xff6a5a, water: 0x2a0a1c },
		cave: { top: 0x05030c, mid: 0x0b0716, low: 0x130c22, ambient: 0x5c5286, haze: 0x2a1c44, tint: 0xfff4ea, stars: 0, fog: 0.8, sun: 0, water: 0 },
	},
	/** How quickly one look turns into another (share a second). */
	phaseSpeed: 0.85,
	/** Seconds of the daytime spent on the sunrise and, before the raid, on the golden sunset. */
	dawnSeconds: 3.2, duskFrom: 7.5, duskIntoNight: 3.5,

	/** The number of the day: its top edge (a share of the picture's height) and the share of the width it may take. */
	dawn: { top: 0.135, room: 0.7 },

	/** Share of the camera's movement each distant row follows. */
	parallax: { clouds: 0.03, mountains: 0.06, hills: 0.13, farForest: 0.26, midForest: 0.46 },

	particles: { embersPerSecond: 5, motes: 26, fireflies: 14, rain: 110, snow: 120, leaves: 10, rainSpeed: 300, snowSpeed: 21, max: 420 },
} as const;

/** The settings of the line for one picture. */
export function selOutFor(url: string): SelOut {
	const { selOutStrength, darken, threshold, width, reach, spread, enemies } = SIEGE_CONFIG.selOut;
	const base = { strength: selOutStrength, darken, threshold, width, reach, spread, eyes: 0, eyeLight: 1 };
	if (url.startsWith("data:") || !enemies.files.test(url)) return base;
	return { ...base, strength: enemies.selOutStrength, width: enemies.width, spread: 0, eyes: enemies.eyes, eyeLight: enemies.eyeLight };
}

export type PhaseId = keyof typeof SIEGE_CONFIG.phases;
export type LightKind = keyof typeof SIEGE_CONFIG.light.kinds;

/** Depth order of the scene, back to front. The sky, the mountains and the far forests are one shader behind all of these. */
export const LAYERS = ["forest", "back", "build", "fire", "units", "hero", "front", "bank"] as const;
export type LayerId = (typeof LAYERS)[number];
