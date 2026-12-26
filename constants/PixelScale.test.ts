import fs from "fs";
import path from "path";
import { BUILDING_IDS, STYLE_IDS } from "./Camp";
import { BUILDING_ROWS } from "./BuildingArt";
import { CAMPAIGN } from "./CampaignArt";
import { FOLK, FOLK_LOOKS, FOLK_ROLES } from "./CampFolk";
import { PEOPLE } from "./CampPeople";
import { campSprite } from "./CampSprites";
import { KEEPS, SCAFFOLD, START } from "./CampWorld";
import { H, SIZE, riderPpc } from "./SceneScale";
import { SPOT_SHEET } from "./SpotArt";

// One pixel of a picture is one pixel of the grid of the Siege (six to a cell), for every picture of the world. A denser
// picture is redrawn smaller by the engine (siege-engine/shrink.ts) and turns to mush beside one that was drawn to size.
//
// The running engine is not asked: the density follows from the size of the file and from the size the code gives the picture,
// taken from the constants, or read out of the component where it is written only there. A number that has moved makes `num` fail.
const { PNG } = require("pngjs");
const CELL = 6, CAMP = "assets/camp/", KINGDOM = "assets/kingdom/";
const text = (file: string) => fs.readFileSync(file, "utf8");
/** the numbers caught by a pattern in a source file */
function num(file: string, pattern: RegExp): number[] {
	const found = pattern.exec(text(file));
	if (!found) throw new Error(`${file} no longer says ${pattern}: tell this test how large the picture is drawn now`);
	return found.slice(1).map(Number);
}

type Picture = { width: number; height: number; data: Buffer };
/** its size alone, out of the head of the file */
function sizeOf(file: string) {
	const head = Buffer.alloc(24), fd = fs.openSync(file, "r");
	fs.readSync(fd, head, 0, 24, 0);
	fs.closeSync(fd);
	return { width: head.readUInt32BE(16), height: head.readUInt32BE(20) };
}
/** Some files keep every pixel of the art as a block of two or four, and the art is still to size. Is this one made of blocks of `p`? */
function blocks({ width, height, data }: Picture, p: number): boolean {
	if (width % p || height % p) return false;
	let solid = 0, mixed = 0;
	for (let y = 0; y < height; y += p) for (let x = 0; x < width; x += p) {
		const at = (y * width + x) * 4;
		let same = true, seen = false;
		for (let j = 0; j < p; j++) for (let i = 0; i < p; i++) {
			const k = at + (j * width + i) * 4;
			seen ||= data[k + 3] > 8;
			for (let c = 0; c < 4 && same; c++) if (Math.abs(data[k + c] - data[at + c]) > 6 && (data[k + 3] > 8 || data[at + 3] > 8)) same = false;
		}
		if (seen) solid++;
		if (seen && !same && ++mixed > width * height / p / p * .02) return false;
	}
	return solid > 0 && mixed / solid < .02;
}

/** what is drawn: its file, and the whole of it (all its frames) on the grid of the canvas */
const drawn = new Map<string, readonly [w: number, h: number]>();
const add = (file: string, w: number, h: number) => { drawn.set(file, [w, h]); };
const fileOf = (src: unknown) => (src as { testUri: string }).testUri.replace(/^.*?assets\//, "assets/");
/** drawn at `density` art pixels to one of the grid, whatever its frames */
const dense = (file: string, density: number, dy = density) => { const { width, height } = sizeOf(file); add(file, width / density, height / dy); };

for (const [name, sheet] of Object.entries(PEOPLE)) if (name.startsWith("hero_")) {
	const legend = /legend_[a-z]+/.exec(name);
	dense(fileOf(sheet.src), riderPpc(legend ? "hero_" + legend[0] : name) / CELL);
}
dense(KINGDOM + "monarch-idle.png", riderPpc("hero_legend_silver") / CELL);

const folk = num("constants/SceneScale.ts", /STANDING=(\d+)/)[0] / (SIZE.foot * CELL);
for (const look of FOLK_LOOKS) for (const role of FOLK_ROLES) dense(fileOf(FOLK[look][role].src), folk);
for (const pose of ["rest-archer", "rest-builder", "rest-poor", "rest-villager", "rest-farmer", "hammer-builder", "shot-archer"]) dense(`${CAMP}folk/${pose}.png`, folk);
for (const pose of ["squad-archer", "squad-archer-idle", "squad-archer-attack"]) dense(`${CAMP}${pose}.png`, folk);
for (const who of ["squire", "knight", "spear"]) dense(`${CAMP}front-${who}.png`, num("components/FrontArt.tsx", new RegExp(`front-${who}\\.png"\\), \\d+, (\\d+)`))[0] / (SIZE.foot * CELL));
dense(CAMP + "front-stag.png", num("components/FrontArt.tsx", /front-stag\.png"\), \d+, (\d+)/)[0] / (num("components/camp/people.tsx", /MarchArt name="stag" height=\{([\d.]+) \* scale\}/)[0] * CELL));
for (const act of ["walk", "attack", "death"]) dense(`${KINGDOM}greed-${act}.png`, num("components/camp/greed.tsx", new RegExp(`greed-${act}\\.png"\\).*ppc: (\\d+)`))[0] / CELL);
for (const who of ["cart", "donkey", "man"]) dense(`${CAMP}merchant-${who}.png`, num("components/camp/Merchant.tsx", new RegExp(`merchant-${who}\\.png"\\), \\d+, \\d+, (\\d+)`))[0] / CELL);
dense(CAMP + "dog.png", num("components/camp/people.tsx", /DOG=\{.*stands:(\d+)/)[0] / (SIZE.dog * CELL));
const [reach, tall] = num("components/SiegeMachine.tsx", /ppc: (\d+) \/ ([\d.]+)/);
dense(CAMP + "catapult.png", reach / tall / CELL);

// in the wide camp the hearth burns in the gate of the keep, smaller than on the card of the menu
const [hearth] = num("components/CampScene.tsx", /const factor = wide \? ([\d.]+) : 1/);
for (const look of STYLE_IDS) for (let level = 0; level < 7; level++) for (const id of BUILDING_IDS) {
	// the walls of the world are cut from ramparts.png; of these only the first is seen, on its card
	if (id === "wall" && level) continue;
	const { src, w, h } = campSprite(id, look, level), rows = level ? BUILDING_ROWS[id][look][level - 1] : 0;
	const k = !level ? 1 : id === "fire" ? hearth : id === "flag" ? SIZE.banner(level) * CELL / rows : id === "tower" ? SIZE.tower(level) * CELL / rows : 1;
	add(fileOf(src), w * CELL * k, h * CELL * k);
	if (id === "fire" && level) dense(`${CAMP}flame-${look}-${level}.png`, 1 / hearth);
}
const [tileW, tileH] = num("components/camp/Rampart.tsx", /TILE_W = (\d+), TILE_H = (\d+)/);
add(CAMP + "ramparts.png", 6 * tileW, 18 * tileH);
KEEPS.forEach(([h, aspect], i) => add(`${CAMP}keep-${i + 1}.png`, h * aspect * CELL, h * CELL));
add(fileOf(START.src), START.w * CELL, START.h * CELL);
add(fileOf(SCAFFOLD.src), SCAFFOLD.w * CELL, SCAFFOLD.h * CELL);
const [tentW, tentH] = num("constants/CampTents.ts", /tent-main\.png"\).*w: (\d+), h: (\d+)/), [tent] = num("components/CampScene.tsx", /CAMP_TENTS\[1\]\.w \* scale\*([\d.]+)/);
add(CAMP + "tent-main.png", tentW * tent * CELL, tentH * tent * CELL);
for (const tool of ["bow", "hammer", "scythe"]) dense(`${KINGDOM}stand-${tool}.png`, 40 / (SIZE.stand * CELL));
dense(KINGDOM + "target.png", 56 / (SIZE.target * CELL));
dense(KINGDOM + "flag1.png", 64 / (SIZE.banner(3) * CELL));

const districts = text("components/camp/Districts.tsx");
for (const id of ["mill", "forge", "range"]) {
	const levels = [...districts.split(`\t${id}: [`)[1].split("\n\t],")[0].matchAll(/rows: (\d+)/g)].map(m => Number(m[1]));
	if (levels.length !== 3) throw new Error("the rows of the " + id + " are not where they were");
	for (const name of fs.readdirSync(CAMP)) {
		const level = Number(new RegExp(`^${id}-(\\d)[-.]`).exec(name)?.[1]);
		if (level) dense(CAMP + name, levels[level - 1] / (SIZE.house(level) * CELL));
		if (id === "forge" && level === 2) add(CAMP + "forge-lamp.png", 8 * SIZE.house(2) * CELL / levels[1], 8 * SIZE.house(2) * CELL / levels[1]);
	}
}

for (const { src, w, h, frames } of Object.values(CAMPAIGN)) add(fileOf(src), w * frames, h);
for (const [, name, w, h, frames] of text("components/camp/CaveArt.tsx").matchAll(/assets\/camp\/([\w-]+\.png)"\), w: (\d+), h: (\d+), (?:from: \d+, rows: \d+|frames: (\d+))/g)) add(CAMP + name, Number(w) * Number(frames ?? 1), Number(h));
for (const [, name, w, h, frames] of text("components/camp/MountPowers.tsx").matchAll(/assets\/camp\/([\w-]+\.png)"\), (\d+), (\d+), (\d+)\)/g)) add(CAMP + name, Number(w) * Number(frames), Number(h));
for (const [, name, w, h] of text("components/camp/raiders.tsx").matchAll(/assets\/camp\/(burn-\w+\.png)"\), w: (\d+), h: (\d+) \}/g)) add(CAMP + name, Number(w) * 8, Number(h));
add(CAMP + "spots.png", ...SPOT_SHEET);
add(CAMP + "huts.png", ...num("components/CampExpedition.tsx", /sheet: \[(\d+), (\d+)\]/) as [number, number]);
add(CAMP + "torch-grip.png", ...num("components/CaveTunnel.tsx", /torch-grip\.png"\)\}.*width:(\d+)\*px,height:(\d+)\*px/).map(n => n * CELL / 12) as [number, number]);
const [rockW, rockH] = num("components/Shore.tsx", /ROCKS=\{w:(\d+),h:(\d+)\}/);
add(CAMP + "shore-rocks.png", rockW * CELL, rockH * CELL);
const [bank] = num("components/Shore.tsx", /strip\(west,east,(\d+),require\("\.\.\/assets\/camp\/bank/), [top] = num("components/Shore.tsx", /src:number,top=([\d.]+)/);
add(CAMP + "bank.png", bank * CELL, (27 - top) * CELL);
const [pier, deck] = num("components/Shore.tsx", /strip\(pier-9,.*,(\d+),require\("\.\.\/assets\/camp\/jetty\.png"\),(\d+)\)/);
add(CAMP + "jetty.png", pier * CELL, (27 - deck) * CELL);
const [field] = num("constants/CampWorld.ts", /K\("farm"\).*w: (\d+)/);
add(CAMP + "field.png", field * CELL, 40);
dense(CAMP + "field.png", 144 / (field * CELL));
dense(CAMP + "coin-tiny.png", 20 / (num("components/camp/drops.tsx", /const DROP = (\d+) \/ 6/)[0]));
dense(CAMP + "purse-small.png", 28 / (num("components/camp/drops.tsx", /const BIG = (\d+) \/ 6/)[0]));

/** Read by the shaders and by the renderer of the wood, a pixel for a pixel: there is no size to tell. */
const AS_DRAWN = /^(forest-(far-)?(spring|summer|autumn|winter)|loam-(spring|summer|autumn|winter)|fence|fence-stone|cliff(-sealed|-foot|-portal)?|cave-back-near)\.png$/;
/** The portal of the raiders is drawn at the size of RIFT_WIDTH, in CampLayout or CampWorld. */
const RIFT = CAMP + "forest-rift.png";
/** On the glass or on a page, not on the grid of the world; or only in the plain renderer; or worn by another picture, in its own pixels. */
const OFF_GRID = /^(purse-(shadow|back-\d|front-\d|gem|coin)|campaign-(map|islands|marks|trophy|finale)|cave-card|disc-\w+|haze-\w+|rainfall|snowfall|torch-light|crest-\w+)\.png$/;
/** Nobody sees them: no code asks for them, or only the old narrow scene and a fallback. */
const UNSEEN = /^(cave-portal|daylight|front-bat|front-ogre|loam|people-hero_legend_silver_run|sign-\w+|vault-chip|wallstrip|wall-\w+-[1-6]|tree-[ab]|tent-(back|left|right)|people-(v\d|guard|archer|monster))\.png$/;
for (const file of [...drawn.keys()]) if (OFF_GRID.test(path.basename(file))) drawn.delete(file);

/**
 * What is still drawn at another density. This list only gets shorter: whoever draws one of them to size takes its name out, and
 * nothing is added to it.
 */
const each = (names: string, ends: string) => names.split(" ").flatMap(name => ends.split(" ").map(end => name + end));
const LOOKS = "classic ember jade bone royal crystal", WEAR = "hero_cape_red hero_cape_blue hero_cape_violet hero_cape_green hero_cape_starry hero_cape_flame hero_body_human hero_body_skeleton hero_body_orc hero_body_robot hero_body_demon hero_outfit_king hero_outfit_king_bare hero_outfit_knight hero_outfit_ranger hero_outfit_wizard hero_outfit_pirate hero_outfit_ninja hero_weapon_sword hero_weapon_spear hero_weapon_bow hero_weapon_hammer hero_weapon_staff hero_weapon_flame";
const MOUNTS = "chestnut bone unicorn fire wolf crocodile stag griffin", LEGENDS = "fire frost toxic void sun";
const OFFENDERS: readonly string[] = [
	...each(WEAR, " _run").map(n => `people-${n}`),
	...MOUNTS.split(" ").flatMap(m => [`people-hero_mount_${m}`, `people-hero_mount_${m}_run`, `people-hero_graze_${m}`]), "people-hero_mount_griffin_flap",
	...LEGENDS.split(" ").flatMap(l => [`people-hero_legend_${l}`, `people-hero_legend_${l}_run`, `people-hero_graze_legend_${l}`]),
	"people-hero_legend_silver", "people-hero_graze_legend_silver", "monarch-idle", "monarch-run",
	...FOLK_LOOKS.flatMap(look => each(look, "-poor -villager -farmer -builder -archer")),
	"rest-archer", "rest-builder", "rest-poor", "rest-villager", "rest-farmer", "hammer-builder", "shot-archer", "squad-archer", "squad-archer-idle", "squad-archer-attack",
	"front-squire", "front-knight", "front-spear", "front-stag", "greed-walk", "greed-attack", "greed-death",
	"merchant-cart", "merchant-donkey", "merchant-man", "dog", "catapult",
	...LOOKS.split(" ").flatMap(look => each(`flag-${look} fire-${look} flame-${look}`, "-1 -2 -3 -4 -5 -6")),
	"keep-2", "keep-3", "keep-4", "keep-5", "keep-6", "tent-main",
	"mill-1", "mill-1-glow", "mill-2", "mill-2-body", "mill-2-sails", "mill-2-glow", "mill-3", "mill-3-body", "mill-3-sails", "mill-3-window",
	"forge-1", "forge-1-fire", "forge-2", "forge-2-fire", "forge-3", "forge-3-fire", "forge-lamp", "range-1", "range-2", "range-2-cloth", "range-3", "range-3-cloth",
	"stand-bow", "stand-hammer", "stand-scythe", "target", "flag1", "bank", "jetty", "field", "forest-rift", "torch-grip",
];

const [riftW] = (() => {
	for (const file of ["constants/CampLayout.ts", "constants/CampWorld.ts"]) { const m = /RIFT_WIDTH\s*=\s*([\d.]+)/.exec(text(file)); if (m) return [Number(m[1])]; }
	throw new Error("RIFT_WIDTH is not where it was");
})();
dense(RIFT, 80 / (riftW * CELL));

const nameOf = (file: string) => path.basename(file, ".png");
/** how far a picture is from one to one, across and down, or null when it is to size: sizes are whole pixels on the grid */
function off(file: string): string | null {
	const { width, height } = sizeOf(file), [w, h] = drawn.get(file)!;
	const fits = (p: number) => Math.abs(width / p / w - 1) <= .02 && Math.abs(height / p / h - 1) <= .02;
	if (fits(1)) return null;
	// to look inside a file takes time: those on the list are not opened, a new picture of blocks shows once its name is out
	if (!OFFENDERS.includes(nameOf(file)) && [2, 4].some(p => fits(p) && blocks(PNG.sync.read(fs.readFileSync(file)), p))) return null;
	return `${(width / w).toFixed(2)} x ${(height / h).toFixed(2)}`;
}
const found = new Map([...drawn.keys()].map(file => [nameOf(file), off(file)] as const));

it("draws every picture a pixel to a pixel, but for those still waiting to be redrawn", () => {
	const news = [...found].filter(([name, d]) => d && !OFFENDERS.includes(name)).map(([name, d]) => name + " " + d);
	expect(news).toEqual([]);
});

it("keeps nobody on the waiting list who has been drawn to size, and nobody who is gone", () => {
	expect(OFFENDERS.filter(name => !found.get(name))).toEqual([]);
	expect(new Set(OFFENDERS).size).toBe(OFFENDERS.length);
});

it("knows how large every picture of the camp is drawn", () => {
	const files = [...fs.readdirSync(CAMP), ...fs.readdirSync(CAMP + "folk").map(f => "folk/" + f)].filter(f => f.endsWith(".png"));
	const strange = files.filter(f => !drawn.has(CAMP + f) && ![AS_DRAWN, OFF_GRID, UNSEEN].some(list => list.test(f)));
	expect(strange).toEqual([]);
});

it("measures the rider in whole pixels", () => {
	expect(H * CELL).toBe(31);
});
