import { DAY_MS, GOLDEN_MS, MARCH_MS } from "@/constants/CampClock";
import type { SelOut } from "./selout";

// Every number worth tuning in the Siege renderer. Lengths are virtual pixels of the 528x270 canvas unless a name says
// "cells" (one world cell is 6 virtual pixels); times are seconds; colours are 0xRRGGBB.

export const SIEGE_CONFIG = {
	view: { /** wide enough for a long phone to show it at six screen pixels to one of ours: 520x240 on an S25 Ultra */ width: 528, height: 270, cell: 6, /** pixels past either edge that are drawn already, so nothing comes into being in sight */ ahead: 170 },
	loop: { step: 1 / 60, maxSteps: 5, maxFps: 105 },

	/** The rider on the screen follows the rider of the game rules on a spring, so he speeds up, coasts and turns with weight. */
	hero: { stiffness: 190, damping: 25, snapCells: 30, idleBelow: 0.45, trotFrom: 3.6, gallopFrom: 7.4,
		bobTrot: 0.7, /** the sheet of the gallop flies by itself: lifted once more its hooves would tread on air */ bobGallop: 0, /** a layered mount has no gallop sheet: a longer bounce tells it is running */ bobLayered: 2,
		/** the rider's own colours are a little brighter than the art, so he is found at a glance */ lift: 1.22 },
	/** By night people, beasts and raiders are lifted out of the dark: brighter colours and a rim of moonlight. */
	moonlit: { lift: 1.7, rim: 0x9fb6ee, bloodRim: 0xff8a78, rimAmount: 0.62, /** smaller things than this get no rim, grid pixels */ minHeight: 8,
		/** the raiders are of the colour of the night: they are lifted further out of it, and their edge is paler */ foe: { lift: 2.35, rim: 0xd2bcff, bloodRim: 0xffd0b8, rimAmount: 0.8 },
		/** by day the sun lies on the shoulders of the people */ sun: { rim: 0xfff0c8, amount: 0.24 } },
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
	woods: { sky: 0.9, trees: 0.45, road: 0.66, /** over how many pixels round the rider the wood has to stand before it is dark enough for a torch */ gloom: 90, shafts: 0.3, moonShafts: 0.09, mist: 0.5, /** the roof moves a little faster than the road */ roof: 1.14, roofBack: 0.8, roofStep: 70, /** pixels between the five places over which the roof is evened out */ roofFade: 44, /** seconds for the trees of a new glade to go */ fade: 2.4 },
	/** Things behind the road are a little darker than things on it. */
	depth: { forest: 1, back: 0.8, build: 1, fire: 1, units: 1, hero: 1, front: 1, bank: 1 },
	/** Spring camera: cells ahead of the rider at rest and at full gallop. */
	camera: { /** the camera that watches a place */ stiffness: 26, damping: 10.2, /** the view past the rider */ leadStiffness: 14, leadDamping: 7.5, leadRest: 2.5, leadPerSpeed: 0.62, leadMax: 9, /** of the width in view */ leadShare: 0.22 },
	/** Multiplies the light and the haze of every hour. */
	seasons: { spring: [0.97, 1.02, 1], summer: [1.04, 1, 0.94], autumn: [1.07, 0.94, 0.84], winter: [0.92, 0.97, 1.09] },

	wind: { strength: 1, gustSpeed: 1.05, travel: 0.03, bushPixels: 1.2, grassPixels: 2, stormBoost: 1.7 },

	water: {
		/** The mirror stands still. Share of its rows that are a pixel out of place, and how many times a second a row changes. */
		slip: 0.3, slipRate: 1.6,
		/** Above 1 the reflection is squashed, so high roofs fit in. */
		squash: 1.28,
		/** How much of the reflection is lost at the bank and at the bottom of the picture, and how much darker the bottom is. */
		mixNear: 0.12, mixFar: 0.5, darker: 0.22,
		/** The ripples: share of the places that hold a dash, its brightness, changes a second, drift in pixels a second, length at the bank and at the bottom. */
		dashes: 0.12, dashLight: 0.62, dashRate: 0.45, dashDrift: 1.6, dashNear: 3, dashFar: 9,
	},

	/** The golden light on the thing the rider can pay for: seconds to come up, steps, brightness of the last step, colour, gold on its upper edge. */
	glow: { seconds: 0.3, steps: 4, lift: 0.2, tint: 0xffefc0, rim: 0xffe07a, rimAmount: 0.75, /** cells: nothing wider takes it */ widest: 40 },

	light: {
		max: 28,
		/** Radius in cells, brightness, how much it flickers (0..1), glow in the air. */
		kinds: {
			fire: { radius: 15, power: 1.35, flicker: 0.16, halo: 0.2 },
			torch: { radius: 9, power: 1.05, flicker: 0.2, halo: 0.16 },
			/** a tongue of dragon's fire: bright itself, a small light round it */
			blaze: { radius: 6, power: 0.55, flicker: 0.22, halo: 0.1 },
			forge: { radius: 10, power: 1.1, flicker: 0.12, halo: 0.14 },
			window: { radius: 6.5, power: 0.95, flicker: 0.03, halo: 0.12 },
			/** the open door of a house */
			door: { radius: 8, power: 0.55, flicker: 0.05, halo: 0.08 },
			/** the small lantern on a signpost: it must not burn out the banner over it */
			lantern: { radius: 5, power: 0.4, flicker: 0.05, halo: 0.08 },
			beacon: { radius: 26, power: 1.5, flicker: 0.05, halo: 0.3 },
			rift: { radius: 13, power: 0.95, flicker: 0.1, halo: 0.2 },
			gem: { radius: 6, power: 0.8, flicker: 0.06, halo: 0.16 },
			/** the torch in the rider's hand, so the rider is never lost in the dark */
			rider: { radius: 12.5, power: 0.92, flicker: 0.17, halo: 0.1 },
			/** carved stones: a slow blue-gold breathing */
			rune: { radius: 6, power: 0.24, flicker: 0.5, halo: 0.2 },
			cave: { radius: 17, power: 1.35, flicker: 0.12, halo: 0.12 },
			blast: { radius: 30, power: 2, flicker: 0.2, halo: 0.4 },
			/** the light on what the rider can pay for */
			glow: { radius: 7, power: 0.75, flicker: 0, halo: 0.1 },
		},
		/** Side light on the edges of sprites facing a lamp: what makes them look round. */
		relief: 0.75,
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
		/** the revenge for a portal: no moon and no stars, the air itself is dark wine, and red mist creeps over the water */
		wrath: { top: 0x1c0e18, mid: 0x371c2b, low: 0x6a2f42, ambient: 0x8d5a66, haze: 0x4a2233, tint: 0xffe6e4, stars: 0, fog: 1.35, sun: 0x5a2838, water: 0x24101d },
		cave: { top: 0x05030c, mid: 0x0b0716, low: 0x130c22, ambient: 0x474062, haze: 0x1a1230, tint: 0xfff4ea, stars: 0, fog: 0.8, sun: 0, water: 0 },
	},
	/** How quickly one look turns into another (share a second, twice over): the hours glide, a night falls quicker, the light of a cave is there at once. */
	phaseSpeed: { hours: 0.09, night: 0.2, sudden: 0.85, /** a few seconds after the portal falls it is dark */ wrath: 0.45 },
	/** red mist on the water: how much of it, at each of the red hours */
	redMist: { blood: 0.4, wrath: 1 },
	/** Seconds of the daytime spent on the sunrise and, before the raid, on the golden sunset. */
	dawnSeconds: 9, duskFrom: (DAY_MS - GOLDEN_MS) / 1000, duskIntoNight: 2,
	/** Seconds from morning to the march and from the march to the first blow: the way of the sun and of the moon. */
	daySeconds: DAY_MS / 1000, marchSeconds: MARCH_MS / 1000, nightSeconds: MARCH_MS / 1000 + 22,
	/** A new season comes over the land from tree to tree, seconds; the snow on the roofs grows as long. */
	seasonSeconds: 14,

	/** The number of the day: its top edge (a share of the picture's height) and the share of the width it may take. */
	dawn: { top: 0.135, room: 0.7 },

	/**
	 * The five islands of the campaign, in order. A biome is laid over the hour and the season: it shifts hues and shapes the far
	 * land, it does not replace them. Never used underground.
	 *  sky, haze, water: [colour, how far the hue goes to it (0..1), brightness by day] -- the brightness of the hour is kept
	 *  ambient, sun, grade: multiply the world, the disc and the whole picture    fog: multiplies the fog of the hour
	 *  clouds: more or fewer, at what height of the sky (0 top, 1 horizon), how fast they thin out from it, how long, how dark below,
	 *  how bright above, how solid        lift: pixels the far mountains and the hills are raised
	 *  air: share of the haze on mountains, hills, far forest, middle forest     sink: pixels the two far forests stand lower
	 *  wood: [colour, amount, brightness] of the far forests     leaf, grass: multiply the near trees and the grass
	 *  rock: the three tones (lit, middle, shade) of the far mountains and of the hills, and the second colour of each
	 */
	biomes: {
		/** how much of a biome shows at each hour: the blood moon stays red, the night stays blue */
		strength: { dawn: 0.8, day: 1, dusk: 0.75, night: 0.6, blood: 0.3, wrath: 0.25, cave: 0 },
		list: [
			{ // 1. the green shore
				sky: { top: [0x4f8ab8, 0.3, 1], mid: [0x97c4c0, 0.35, 1], low: [0xffe2a0, 0.55, 1.02], haze: [0xc2d2a4, 0.5, 1], water: [0x2e6668, 0.3, 1] },
				ambient: 0xfffcf2, sun: 0xfff2cc, grade: 0xfffdf4, fog: 1.1,
				clouds: { cover: 0, height: 0.42, spread: 0.36, stretch: 1, dark: 1, bright: 1, alpha: 1 },
				lift: [20, 24], air: [0.4, 0.34, 0.58, 0.38], sink: [34, 14], wood: [0x8aa84a, 0.14, 1],
				leaf: 0xffffff, grass: 0xffffff,
				rock: { far: [0xa3b8b0, 0x7b989c, 0x567484], farSecond: 0xc2d0b0, near: [0x7ea261, 0x628a56, 0x4a7050], nearSecond: 0x95b56a },
			},
			{ // 2. the quarry hills
				sky: { top: [0x6b86a6, 0.6, 0.97], mid: [0xbcaa92, 0.65, 0.98], low: [0xf0c478, 0.7, 0.98], haze: [0xc69c6c, 0.72, 0.94], water: [0x5a5a52, 0.45, 1] },
				ambient: 0xfff4e4, sun: 0xffe6b4, grade: 0xfff6e8, fog: 1,
				clouds: { cover: -0.07, height: 0.34, spread: 0.45, stretch: 0.8, dark: 0.96, bright: 1, alpha: 0.8 },
				lift: [18, 28], air: [0.3, 0.22, 0.56, 0.4], sink: [56, 36], wood: [0x8c8240, 0.34, 0.86],
				leaf: 0xfff0d4, grass: 0xf0dcae,
				rock: { far: [0xd8a05c, 0xad7a50, 0x715a58], farSecond: 0x7c8294, near: [0xb48c60, 0x8c6e58, 0x605356], nearSecond: 0x7e7c80 },
			},
			{ // 3. the pine ridge
				sky: { top: [0x2f6484, 0.75, 0.9], mid: [0x6fa4b4, 0.75, 0.94], low: [0xcfe8ea, 0.8, 1], haze: [0x8ab4bc, 0.8, 0.98], water: [0x1f5060, 0.55, 0.95] },
				ambient: 0xe8f6ff, sun: 0xeaf6ff, grade: 0xeef9ff, fog: 1.55,
				clouds: { cover: 0.04, height: 0.48, spread: 0.34, stretch: 0.85, dark: 0.96, bright: 1.02, alpha: 1 },
				lift: [16, 36], air: [0.36, 0.3, 0.64, 0.42], sink: [46, 26], wood: [0x2f6a68, 0.55, 0.94],
				leaf: 0xd2ecea, grass: 0xc4ded2,
				rock: { far: [0x7f9cb8, 0x5d7a9c, 0x435c80], farSecond: 0xeef6fc, near: [0x3d6a6a, 0x2c5358, 0x213f48], nearSecond: 0xc4dce2 },
			},
			{ // 4. the iron thicket
				sky: { top: [0x3e4454, 0.88, 0.66], mid: [0x6e6a72, 0.88, 0.74], low: [0xc08a68, 0.82, 0.84], haze: [0x7e6c6c, 0.82, 0.78], water: [0x3a3236, 0.6, 0.85] },
				ambient: 0xeee2dc, sun: 0xe8c8a8, grade: 0xfaf0ea, fog: 1.25,
				clouds: { cover: 0.17, height: 0.3, spread: 0.3, stretch: 0.7, dark: 0.62, bright: 0.8, alpha: 1.45 },
				lift: [22, 42], air: [0.26, 0.2, 0.56, 0.38], sink: [58, 34], wood: [0x6e5448, 0.62, 0.84],
				leaf: 0xdcc6b8, grass: 0xd4b496,
				rock: { far: [0xa06048, 0x6a5460, 0x444254], farSecond: 0xc0764a, near: [0x5e4a4a, 0x443a42, 0x2e2a34], nearSecond: 0x8a5a40 },
			},
			{ // 5. the last crown
				sky: { top: [0x2c2c50, 0.85, 0.56], mid: [0x5a4c62, 0.8, 0.68], low: [0xd8a26a, 0.8, 0.9], haze: [0x564660, 0.8, 0.64], water: [0x2a2040, 0.7, 0.8] },
				ambient: 0xf0e2f0, sun: 0xffc05a, grade: 0xfff2f4, fog: 0.62,
				clouds: { cover: 0.03, height: 0.5, spread: 0.42, stretch: 0.45, dark: 0.66, bright: 1.05, alpha: 1.3 },
				lift: [20, 44], air: [0.16, 0.1, 0.46, 0.3], sink: [62, 40], wood: [0x3c2a5c, 0.7, 0.62],
				leaf: 0xd2bcdc, grass: 0xbc9cb4,
				rock: { far: [0x6a3668, 0x42224e, 0x2a1638], farSecond: 0xe08a50, near: [0x34183a, 0x261030, 0x1a0a24], nearSecond: 0x8c4448 },
			},
		],
	},

	/** Share of the camera's movement each distant row follows. */
	parallax: { clouds: 0.03, mountains: 0.06, hills: 0.13, farForest: 0.26, midForest: 0.46, /** the trees behind the road and the wall of leaves behind them */ wall: 0.74 },

	particles: { embersPerSecond: 5, motes: 26, fireflies: 14, rain: 210, snow: 120, leaves: 10, rainSpeed: 300, snowSpeed: 21, max: 420 },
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
