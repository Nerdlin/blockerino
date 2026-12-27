// The pictures of the Siege campaign (scripts/siege-campaign-art.py): one frame in its own pixels, frames side by side; `cell` of them make a cell of the world, six when it is not said.
export const CAMPAIGN = {
	ghost: { src: require("../assets/camp/campaign-ghost.png"), w: 54, h: 48, frames: 12, cell: 8 },
	ship: { src: require("../assets/camp/campaign-ship.png"), w: 200, h: 120, frames: 5, cell: 8 },
	bell: { src: require("../assets/camp/campaign-bell.png"), w: 35, h: 61, frames: 5, cell: 8 },
	mine: { src: require("../assets/camp/campaign-mine.png"), w: 112, h: 85, frames: 6, cell: 8 },
	map: { src: require("../assets/camp/campaign-map.png"), w: 384, h: 216, frames: 1 },
	islands: { src: require("../assets/camp/campaign-islands.png"), w: 72, h: 54, frames: 5 },
	marks: { src: require("../assets/camp/campaign-marks.png"), w: 20, h: 20, frames: 8 },
	trophy: { src: require("../assets/camp/campaign-trophy.png"), w: 72, h: 84, frames: 1 },
	finale: { src: require("../assets/camp/campaign-finale.png"), w: 240, h: 110, frames: 1 },
} as const;
