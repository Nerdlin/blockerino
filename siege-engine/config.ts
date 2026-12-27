import { DAY_MS, GOLDEN_MS, MARCH_MS } from "@/constants/CampClock";
import { CELL, DENSITY, PIX, px } from "./grid";
import type { SelOut } from "./selout";

export { CELL, DENSITY, PIX, px };

// Every number worth tuning in the Siege renderer. Lengths are pixels of the canvas unless a name says "cells";
// times are seconds; colours are 0xRRGGBB.

export const SIEGE_CONFIG = {
	view: { /** wide enough for a long phone to show it at four screen pixels to one of ours: 780x360 on an S25 Ultra; a full HD screen shows 640x360 at three */ width: 99 * CELL, height: 45 * CELL, cell: CELL, /** pixels past either edge that are drawn already, so nothing comes into being in sight */ ahead: px(170) },
	loop: { step: 1 / 60, maxSteps: 5, maxFps: 105 },

	/** The rider on the screen follows the rider of the game rules on a spring, so he speeds up, coasts and turns with weight. */
	hero: { stiffness: 190, damping: 25, snapCells: 30, idleBelow: 0.45, trotFrom: 3.6, gallopFrom: 7.4,
		bobTrot: 0.7 * PIX, /** the sheet of the gallop flies by itself: lifted once more its hooves would tread on air */ bobGallop: 0, /** a layered mount has no gallop sheet: a longer bounce tells it is running */ bobLayered: 2 * PIX,
		/** the rider's own colours are a little brighter than the art, so he is found at a glance */ lift: 1.22 },
	/** By night people, beasts and raiders are lifted out of the dark: brighter colours and a rim of moonlight. */
	moonlit: { lift: 1.7, rim: 0x9fb6ee, bloodRim: 0xff8a78, rimAmount: 0.62, /** smaller things than this get no rim, grid pixels */ minHeight: px(8),
		/** the raiders are not lifted at all: away from every flame they are drawn at `dark` of their brightness, a black shape with one bright `eye`. In a light of `seen` and more they have all their colours */
		foe: { dark: 0.24, seen: 0.42, eye: 0xa02890 },
		/** by day the sun lies on the shoulders of the people */ sun: { rim: 0xfff0c8, amount: 0.24 } },
	/** The black line round every sprite takes the sprite's own colour (siege-engine/selout.ts). */
	selOut: {
		/** 0 leaves the art as it was drawn, 1 has no black line at all */ selOutStrength: 0.92,
		/** the new line is this much darker than the pixels next to it */ darken: 0.5,
		/** the brightest channel of a pixel of the line, 0..1 */ threshold: 0.27,
		/** deepest line, and how far to look for a colour, in pixels of the art */ width: 2, reach: 3,
		/** how far along the line a colour travels to a part that has none near it */ spread: 10,
		/** the raiders have to stand out: most of their line stays, and nothing changes round a glowing eye or a mask */
		/** sheets drawn a pixel to a pixel (scripts/grid_folk.py) carry a tinted line of their own: it is left as it is */ exact: /(?:[\\/_]|%2F)grid(?:[\\/_]|%2F)(?!mount)/i,
		enemies: { files: /colossus|greed|monster|fiend|nest|abyss|kidnap|grid(?:[\\/_]|%2F)(?:mask|brute|flyer|hunter)/i, selOutStrength: 0.4, width: 1, eyes: 2, eyeLight: 0.72 },
	},
	/** Air between us and a layer: how far its colours go towards the sky by day (`haze`), and how rich they are (`rich`, 1 as drawn). */
	air: {
		haze: { forest: 0.22, back: 0.07 },
		/** the haze is thicker or thinner with the fog of the hour: 0 not at all, 1 fully */ withFog: 0.35,
		rich: { forest: 0.88, back: 0.95, build: 1.06, fire: 1, units: 1.1, hero: 1.12, front: 1.12, bank: 1.04 },
		/** layers this rich or richer move towards `warmRich` under dusk light */ warmFrom: 1.1, warmRich: 0.88,
	},
	/** The deep wood: how much darker the sky and the far trees, the trees by the road, and the road itself; the light that falls through; the mist. */
	woods: { sky: 0.9, trees: 0.45, road: 0.66, /** over how many pixels round the rider the wood has to stand before it is dark enough for a torch */ gloom: px(90), shafts: 0.3, moonShafts: 0.09, mist: 0.5, /** the roof moves a little faster than the road */ roof: 1.14, roofBack: 0.8, roofStep: px(70), /** pixels between the five places over which the roof is evened out */ roofFade: px(44), /** seconds for the trees of a new glade to go */ fade: 2.4 },
	/** Things behind the road are a little darker than things on it. */
	depth: { forest: 1, back: 0.8, build: 1, fire: 1, units: 1, hero: 1, front: 1, bank: 1 },
	/** Spring camera: cells ahead of the rider at rest and at full gallop. */
	camera: { /** the camera that watches a place */ stiffness: 26, damping: 10.2, /** the view past the rider */ leadStiffness: 14, leadDamping: 7.5, leadRest: 2.5, leadPerSpeed: 0.62, leadMax: 9, /** of the width in view */ leadShare: 0.22 },
	/** Multiplies the light and the haze of every hour. */
	seasons: { spring: [0.97, 1.02, 1], summer: [1.04, 1, 0.94], autumn: [1.07, 0.94, 0.84], winter: [0.92, 0.97, 1.09] },

	wind: { strength: 1, gustSpeed: 1.05, /** radians a pixel */ travel: 0.03 / PIX, bushPixels: 1.2 * PIX, grassPixels: 2 * PIX, stormBoost: 1.7 },

	water: {
		/** The mirror stands still. Share of its rows that are a pixel out of place, and how many times a second a row changes. */
		slip: 0.3, slipRate: 1.6,
		/** Above 1 the reflection is squashed, so high roofs fit in. */
		squash: 1.28,
		/** How much of the reflection is lost at the bank and at the bottom of the picture, and how much darker the bottom is. */
		mixNear: 0.12, mixFar: 0.5, darker: 0.22,
		/** The ripples: share of the places that hold a dash, its brightness, changes a second, drift in pixels a second, length at the bank and at the bottom. */
		dashes: 0.12, dashLight: 0.62, dashRate: 0.45, dashDrift: 1.6 * PIX, dashNear: 3 * PIX, dashFar: 9 * PIX,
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
			/** the skills of the Frost and of the Toxic knight lie on the road */
			frost: { radius: 17, power: 1.1, flicker: 0.04, halo: 0.22 },
			venom: { radius: 10, power: 0.9, flicker: 0.12, halo: 0.26 },
			blast: { radius: 30, power: 2, flicker: 0.2, halo: 0.4 },
			/** the crown in the air and in the grass: small, soft, round and yellow */
			crown: { radius: 4.5, power: 0.7, flicker: 0.05, halo: 0.6 },
			/** the light on what the rider can pay for */
			glow: { radius: 7, power: 0.75, flicker: 0, halo: 0.1 },
		},
		/** Side light on the edges of sprites facing a lamp: what makes them look round. */
		relief: 0.75,
		/** By day the lamps are barely seen. */
		dayPower: 0.16,
		contactShadow: 0.32,
	},

	fog: { ground: 0.3, water: 0.34, groundHeight: px(26), waterHeight: px(20), speed: 5 * PIX, scale: 46 * PIX, steps: 5, vignette: 0.2, /** and on the open sea */ seaVignette: 0.72, /** air between the near forest and the village */ veil: 0.5 },

	/** The fog of the second island and the air round a cursed crypt (constants/Isles.ts): how thick at most, and in cells how far the lantern shows everything and where it is lost. */
	murk: { fog: { most: 0.86, clear: 9, lost: 25 }, curse: { most: 0.78, clear: 7, lost: 21, /** from the place itself: fully here, not at all there */ near: 15, far: 34, tint: [0.105, 0.06, 0.15] } },

	/** The look of each time of day. `ambient` multiplies the world, `haze` colours the distance and the fog. */
	phases: {
		dawn: { top: 0x46588f, mid: 0xb98fab, low: 0xffd8a2, ambient: 0xdcc8c6, haze: 0xd9b3b0, tint: 0xfff0e6, stars: 0.12, fog: 1.35, sun: 0xffd98c, water: 0x3c4a6a },
		day: { top: 0x4f86c0, mid: 0x93bdd8, low: 0xe9e4c8, ambient: 0xfffaf0, haze: 0xb2cbd2, tint: 0xffffff, stars: 0, fog: 0.5, sun: 0xfff3c4, water: 0x2e5672 },
		dusk: { top: 0x3b3a72, mid: 0xb3597c, low: 0xffb257, ambient: 0xf0b48c, haze: 0xc98679, tint: 0xfff0dc, stars: 0.1, fog: 0.9, sun: 0xffc06a, water: 0x43385e },
		/** the evening before the red moon: the sun itself is a dull red disc in a broad red glow, the sky goes grey-mauve */
		omen: { top: 0x3d3a50, mid: 0x5f5672, low: 0x80708c, ambient: 0xb09aa8, haze: 0x766a84, tint: 0xf8ecf0, stars: 0.35, fog: 1, sun: 0xc85a4a, water: 0x2e2a3e },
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
	/** the broad red glow round the sun and the moon of such a day */
	redGlow: { omen: 1, blood: 0.75 },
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
	 *  how bright above, how solid        lift: sixths of a cell the far mountains and the hills are raised
	 *  air: share of the haze on mountains, hills, far forest, middle forest     sink: sixths of a cell the two far forests stand lower
	 *  wood: [colour, amount, brightness] of the far forests     leaf, grass: multiply the near trees and the grass
	 *  rock: three near tones (lit, middle, shade) of the far land and of the nearer row, and the second colour of each
	 *  the colour of a day is the day's own: a land gives it a light touch; `night`: what it gives the dark hours, where that is more
	 */
	biomes: {
		/** how much of a biome shows at each hour: the blood moon stays red, the night stays blue */
		strength: { dawn: 0.8, day: 1, dusk: 0.75, omen: 0.25, night: 0.6, blood: 0.3, wrath: 0.25, cave: 0 },
		list: [
			{ // 1. the green shore
				sky: { top: [0x4f8ab8, 0.3, 1], mid: [0x97c4c0, 0.35, 1], low: [0xffe2a0, 0.55, 1.02], haze: [0xc2d2a4, 0.5, 1], water: [0x2e6668, 0.3, 1] },
				ambient: 0xfffcf2, sun: 0xfff2cc, grade: 0xfffdf4, fog: 1.1,
				clouds: { cover: 0, height: 0.42, spread: 0.36, stretch: 1, dark: 1, bright: 1, alpha: 1 },
				lift: [20, 24], air: [0.4, 0.34, 0.58, 0.38], sink: [34, 14], wood: [0x8aa84a, 0.14, 1],
				leaf: 0xffffff, grass: 0xffffff,
				rock: { far: [0x9cb6ae, 0x8faba6, 0x7f9d9c], farSecond: 0xc2d0b0, near: [0x7fa263, 0x6f955c, 0x5c8455], nearSecond: 0x9aa39c },
			},
			{ // 2. the quarry hills
				/** blue above and lilac low down by day, pale sand low in the morning */ sky: { top: [0x6b9ade, 0.6, 1], mid: [0x9fb0ea, 0.75, 1], low: [0xbcbcf0, 0.85, 1], haze: [0xa8add6, 0.8, 0.98], water: [0x48587c, 0.5, 1] },
				dawn: { low: [0xcdb99a, 0.82, 0.96], mid: [0xaaa196, 0.7, 0.98], haze: [0xb3a998, 0.74, 0.97] },
				ambient: 0xf6f6fa, sun: 0xfff0d8, grade: 0xf8f8fc, fog: 1.2,
				clouds: { cover: 0.05, height: 0.34, spread: 0.45, stretch: 0.8, dark: 0.98, bright: 1, alpha: 1 }, /** small clouds go by before the far land: how many of them */ puffs: 0.2,
				lift: [18, 28], air: [0.3, 0.22, 0.56, 0.4], sink: [56, 36], wood: [0x5a6e62, 0.4, 0.9],
				leaf: 0xf0f4ec, grass: 0xe6e8d2,
				rock: { far: [0x93a1bd, 0x7c8aa8, 0x6b7796], farSecond: 0x77778f, near: [0xa9b7d0, 0x8b9ab8, 0x6f7d9e], nearSecond: 0x6f8a86 },
			},
			{ // 3. the pine ridge
				sky: { top: [0x5f92d6, 0.25, 1], mid: [0x9db8ec, 0.3, 0.96], low: [0xcfd6f6, 0.35, 1], haze: [0xb2bee4, 0.45, 1], water: [0x3c5a7a, 0.3, 1] },
				night: { sky: { top: [0x2f6484, 0.75, 0.9], mid: [0x6fa4b4, 0.75, 0.94], low: [0xcfe8ea, 0.8, 1], haze: [0x8ab4bc, 0.8, 0.98], water: [0x1f5060, 0.55, 0.95] }, ambient: 0xe8f6ff, sun: 0xeaf6ff, grade: 0xeef9ff, fog: 1.55 },
				ambient: 0xf6faff, sun: 0xfaf8f0, grade: 0xf8fcff, fog: 1.25,
				clouds: { cover: 0.02, height: 0.44, spread: 0.34, stretch: 0.85, dark: 0.98, bright: 1.02, alpha: 1 },
				lift: [18, 28], air: [0.44, 0.24, 0.6, 0.4], sink: [46, 26], wood: [0x4f7f80, 0.2, 1],
				leaf: 0xeef6f4, grass: 0xeaf2ea,
				rock: { far: [0x96a4d4, 0x8492c4, 0x7583b4], farSecond: 0x8a9cb4, near: [0xb2bfdc, 0x95a4c6, 0x7a89ac], nearSecond: 0x7f9a8c },
			},
			{ // 4. the iron thicket
				sky: { top: [0x7f8c9c, 0.2, 1], mid: [0xc4b68c, 0.25, 1], low: [0xf2dc96, 0.4, 1], haze: [0xb8b49c, 0.4, 1], water: [0x4a4e48, 0.3, 1] },
				night: { sky: { top: [0x3e4454, 0.88, 0.66], mid: [0x6e6a72, 0.88, 0.74], low: [0xc08a68, 0.82, 0.84], haze: [0x7e6c6c, 0.82, 0.78], water: [0x3a3236, 0.6, 0.85] }, ambient: 0xeee2dc, sun: 0xe8c8a8, grade: 0xfaf0ea, fog: 1.25 },
				ambient: 0xfaf6f0, sun: 0xffeec4, grade: 0xfcf8f2, fog: 1.1,
				clouds: { cover: 0.03, height: 0.36, spread: 0.36, stretch: 0.85, dark: 0.94, bright: 1, alpha: 1 },
				lift: [18, 28], air: [0.3, 0.22, 0.56, 0.38], sink: [58, 34], wood: [0x7a6e58, 0.2, 0.96],
				leaf: 0xf6eee2, grass: 0xf2e8d8,
				rock: { far: [0x858a88, 0x737977, 0x646a69], farSecond: 0x6f7468, near: [0xa9a898, 0x8a897c, 0x6e6d63], nearSecond: 0x7d7f60 },
			},
			{ // 5. the last crown
				sky: { top: [0x8f95a2, 0.3, 1], mid: [0xbabcc4, 0.3, 1], low: [0xdcdce2, 0.4, 1], haze: [0xbfc0c8, 0.45, 1], water: [0x4c5058, 0.3, 1] },
				night: { sky: { top: [0x2c2c50, 0.85, 0.56], mid: [0x5a4c62, 0.8, 0.68], low: [0xd8a26a, 0.8, 0.9], haze: [0x564660, 0.8, 0.64], water: [0x2a2040, 0.7, 0.8] }, ambient: 0xf0e2f0, sun: 0xffc05a, grade: 0xfff2f4, fog: 0.62 },
				ambient: 0xf8f6fa, sun: 0xfff0d8, grade: 0xfaf8fc, fog: 1.6,
				clouds: { cover: 0.08, height: 0.4, spread: 0.42, stretch: 0.75, dark: 0.95, bright: 1.02, alpha: 1 },
				lift: [18, 28], air: [0.42, 0.26, 0.56, 0.38], sink: [62, 40], wood: [0x5f6a70, 0.25, 0.94],
				leaf: 0xf2eef4, grass: 0xeeeaec,
				rock: { far: [0x9a9ba4, 0x86888f, 0x75777f], farSecond: 0x8a8c90, near: [0xb0b2b7, 0x94969c, 0x7a7c84], nearSecond: 0x7f8878 },
			},
		],
	},

	/**
	 * Every day has a sky of its own, laid over the hour, the season and the island; the red hours and the cave take nothing from it.
	 * `plain` is the hour as it stands above, `wet` belongs to the days of rain; the dry ones come in an order drawn for each island,
	 * and each leans a little towards another, so no two days are quite alike (daySky in sim.ts).
	 *  top, mid, low, haze, water: [colour, how far the hue goes to it, brightness]    fog, stars, ambient: multiply those of the hour
	 *  clouds: more or fewer, how dark below, how bright above, how solid; `veil`: more air before the far land
	 */
	skies: {
		/** how much of it each island takes: the farther ones have a stronger air of their own */ share: [1, 0.72, 0.78, 0.62, 0.62],
		/** how far a day may lean to another sky */ lean: 0.32,
		/** how far the rain greys a sky that is not grey itself, and one that is */ rain: { dry: 0.62, wet: 0.22 },
		list: {
			plain: { clouds: { cover: 0.02, dark: 1, bright: 1, solid: 1, veil: 0 }, hours: {} },
			/** pink and violet in the evening, a violet night with broad grey clouds */
			rose: { clouds: { cover: 0.12, dark: 0.95, bright: 1, solid: 1.18, veil: 0.06 }, hours: {
				dawn: { top: [0x5c5088, 0.7, 1], mid: [0xc890a8, 0.6, 1], low: [0xf4b4a4, 0.5, 0.98], haze: [0xb498b8, 0.6, 1], water: [0x4a4068, 0.5, 1], fog: 1, stars: 1, ambient: 0xfff4f8 },
				day: { top: [0x7488c4, 0.7, 1.02], mid: [0xb8aed4, 0.75, 1.02], low: [0xf2cfcc, 0.7, 1], haze: [0xb6a8cc, 0.75, 1], water: [0x4a4a78, 0.55, 1], fog: 1.15, stars: 1, ambient: 0xfff6fa },
				dusk: { top: [0x56508c, 0.85, 1.15], mid: [0xa87090, 0.85, 1.1], low: [0xd88890, 0.85, 0.94], haze: [0x7c6ca0, 0.9, 1], water: [0x4a4066, 0.7, 1.05], fog: 1.05, stars: 1, ambient: 0xf0e6ff },
				night: { top: [0x170c2e, 0.85, 1.1], mid: [0x281a46, 0.85, 1.05], low: [0x46365e, 0.8, 1], haze: [0x362a50, 0.85, 1], water: [0x180e2c, 0.7, 1], fog: 1, stars: 0.9, ambient: 0xfff2ff },
			} },
			/** a warm grey-brown haze in the morning that turns into a pale, pinkish-white day */
			pale: { clouds: { cover: 0.15, dark: 0.98, bright: 1.05, solid: 1.15, veil: 0.2 }, hours: {
				dawn: { top: [0x6e6660, 0.8, 1], mid: [0x9a8f88, 0.8, 0.94], low: [0xb8a89a, 0.75, 0.86], haze: [0xa89a90, 0.8, 0.94], water: [0x4a4444, 0.7, 1], fog: 1.3, stars: 0.3, ambient: 0xfff6ec },
				day: { top: [0xc4b8c4, 0.85, 1.34], mid: [0xd8ccd4, 0.85, 1.12], low: [0xf0e0e2, 0.8, 1], haze: [0xd0c0c2, 0.8, 1.04], water: [0x5a5658, 0.7, 1.06], fog: 1.5, stars: 1, ambient: 0xfffafa },
				dusk: { top: [0x5a4c58, 0.8, 1], mid: [0x9a7a80, 0.7, 0.9], low: [0xc89a90, 0.6, 0.84], haze: [0x94808a, 0.7, 0.94], water: [0x4a4048, 0.6, 1], fog: 1.2, stars: 0.5, ambient: 0xf6eef0 },
				night: { top: [0x0e2028, 0.85, 1.1], mid: [0x1a3038, 0.8, 1.05], low: [0x34484e, 0.75, 1], haze: [0x2c3e46, 0.8, 1], water: [0x10222a, 0.7, 1], fog: 1.1, stars: 0.5, ambient: 0xf2fffe },
			} },
			/** bright blue, white heaps of cloud, violet air along the ground */
			clear: { clouds: { cover: 0.08, dark: 1.12, bright: 1.12, solid: 1.2, veil: 0 }, hours: {
				dawn: { top: [0x4a5ea8, 0.5, 1], mid: [0xa89ccc, 0.55, 1.02], low: [0xffd0b0, 0.3, 1], haze: [0xb8a8d0, 0.55, 1], water: [0x3c4a78, 0.5, 1], fog: 0.9, stars: 1, ambient: 0xffffff },
				day: { top: [0x3f86e0, 0.9, 1.05], mid: [0x8fb8f0, 0.85, 1.08], low: [0xcfc6f2, 0.8, 1.03], haze: [0xb4b0e0, 0.85, 1.02], water: [0x3c4c88, 0.65, 1.05], fog: 0.85, stars: 1, ambient: 0xfcfbff },
				dusk: { top: [0x3a4488, 0.45, 1.05], mid: [0x9a6aa8, 0.45, 1], low: [0xffa878, 0.3, 1], haze: [0x9a80b4, 0.5, 1], water: [0x3c3a6c, 0.45, 1], fog: 0.9, stars: 1.2, ambient: 0xfffaff },
				night: { top: [0x0a1234, 0.7, 1.12], mid: [0x16245a, 0.7, 1.12], low: [0x30407c, 0.7, 1.05], haze: [0x2a3868, 0.7, 1], water: [0x0e1a40, 0.6, 1.05], fog: 0.85, stars: 1.15, ambient: 0xf8fbff },
			} },
			/** rain: flat grey with a breath of lavender, the far land fades; the night after it is blue-black */
			wet: { clouds: { cover: 0.2, dark: 0.9, bright: 0.74, solid: 1.1, veil: 0.34 }, hours: {
				dawn: { top: [0x544c68, 0.85, 0.9], mid: [0x7a7088, 0.85, 0.84], low: [0x988a98, 0.8, 0.72], haze: [0x807890, 0.85, 0.84], water: [0x3c3a48, 0.75, 0.95], fog: 1.3, stars: 0.2, ambient: 0xf4f0fa },
				day: { top: [0x6a6a76, 0.9, 0.92], mid: [0x84828e, 0.9, 0.86], low: [0x9c98a2, 0.9, 0.76], haze: [0x8a8894, 0.9, 0.86], water: [0x44464c, 0.8, 0.92], fog: 1.7, stars: 1, ambient: 0xf0f0f4 },
				dusk: { top: [0x40343f, 0.85, 0.95], mid: [0x5c4c62, 0.85, 0.76], low: [0x7a647a, 0.8, 0.62], haze: [0x5c5064, 0.85, 0.76], water: [0x342c38, 0.75, 0.92], fog: 1.3, stars: 0.4, ambient: 0xe8e2f0 },
				night: { top: [0x0c1424, 0.8, 1.05], mid: [0x152034, 0.8, 1], low: [0x26344c, 0.8, 0.9], haze: [0x202c42, 0.8, 0.92], water: [0x0c1626, 0.7, 1], fog: 1.1, stars: 0.35, ambient: 0xf2f8ff },
			} },
		},
	},

	/** Share of the camera's movement each distant row follows. */
	parallax: { clouds: 0.03, mountains: 0.06, hills: 0.13, farForest: 0.26, midForest: 0.46, /** the trees behind the road and the wall of leaves behind them */ wall: 0.74 },

	/** in the air at once over the whole width of the canvas; speeds are sixths of a cell a second */
	particles: { embersPerSecond: 5, motes: 29, fireflies: 16, rain: 236, snow: 135, leaves: 11, rainSpeed: 300, snowSpeed: 21, max: 420 },
} as const;

/** The settings of the line for one picture. */
export function selOutFor(url: string): SelOut {
	const { selOutStrength, darken, threshold, width, reach, spread, enemies } = SIEGE_CONFIG.selOut;
	const base = { strength: selOutStrength, darken, threshold, width, reach, spread, eyes: 0, eyeLight: 1 };
	if (SIEGE_CONFIG.selOut.exact.test(url)) return { ...base, strength: 0 };
	if (url.startsWith("data:") || !enemies.files.test(url)) return base;
	return { ...base, strength: enemies.selOutStrength, width: enemies.width, spread: 0, eyes: enemies.eyes, eyeLight: enemies.eyeLight };
}

export type PhaseId = keyof typeof SIEGE_CONFIG.phases;
export type SkyId = keyof typeof SIEGE_CONFIG.skies.list;
export type LightKind = keyof typeof SIEGE_CONFIG.light.kinds;

/** Depth order of the scene, back to front. The sky, the mountains and the far forests are one shader behind all of these. */
export const LAYERS = ["forest", "back", "build", "fire", "units", "hero", "front", "bank"] as const;
export type LayerId = (typeof LAYERS)[number];
