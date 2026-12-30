import { campNow, campStopped, dropFrame, liveFrame } from "@/constants/CampTime";
import "pixi.js/unsafe-eval"; // pages with a strict content policy
import "pixi.js/mesh";
import { BufferImageSource, Container, GlProgram, Matrix, Mesh, MeshGeometry, Rectangle, RenderTexture, Shader, Sprite, Texture, UniformGroup, WebGLRenderer } from "pixi.js";
import { Baker, textureOf } from "./baker";
import { Brushes, stands } from "./brushes";
import { CaveFall } from "./caveFall";
import { DENSITY, LAYERS, PIX, px, RES, SIEGE_CONFIG, type LayerId } from "./config";
import { Mirror, type Lamp, type Shot } from "./mirror";
import { Particles, type Speck } from "./particles";
import { GRASS_BENDS, GRASS_LEAN, MOUNTAIN_SIZE, Turning, grass, GRASS_KINDS, mountains, veil, type Season } from "./scenery";
import { groundKin, type Glade, type Stand } from "@/constants/Wildwood";
import { glowAt, type Glow } from "@/constants/Glow";
import { dawnFrame } from "@/constants/DawnCounter";
import { PLANTS } from "@/constants/ForestArt";
import { UNDERGROWTH } from "@/constants/Undergrowth";
import { ATMOSPHERE } from "./shaders/atmosphere";
import { CAVE_BACK, CAVE_LAMPS } from "./shaders/caveBack";
import { CAVE_WATER } from "./shaders/caveWater";
import { VERTEX } from "./shaders/common";
import { LIGHT } from "./shaders/light";
import { SKY } from "./shaders/sky";
import { WATER } from "./shaders/water";
import { forestEdge, openAt, thickAt, treeStands } from "./shore";
import { biomeIndex, biomeOf, blendLook, cameraTarget, clampCamera, daySky, fixedSteps, flicker, heroAt, heroPlaced, heroStep, isSpent, leadStep, lookOf, nextSeason, nightFactor, overcast, phaseFor, phasePace, rgb, skyAt, shakeOffset, shakeStep, shouldDraw, springStep, windAt, type DaySky, type Gait, type HeroMotion, type Look, type PhaseId, type Spring } from "./sim";
import { CAMERA_WEST, SHORE_X } from "@/constants/CampLayout";
import { WORLD_W } from "@/constants/CampWorld";
import { onFx, emitFx, type HoofGait, type SiegeFx } from "./fx";
import { Effects, type EffectStage, type EffectStep } from "./effects";
import { blownBy, TORCH, torchArt, type TorchArt } from "./torch";
import { beats, siegeAudio, surfaceAt } from "./audio";
import type { SiegeWorld } from "./state";

const { width: VW, height: VH, cell: CELL } = SIEGE_CONFIG.view;
/** What flies about is reckoned in sixths of a cell (particles.ts, effects.ts, caveFall.ts), whatever the grid. */
const SIXTHS = 6;
/** pixels of the grid to a pixel of the sheets of the forest */
const PLANT = CELL / DENSITY.forest;
const hex = (c: readonly number[]) => (Math.round(Math.min(1, c[0]) * 255) << 16) | (Math.round(Math.min(1, c[1]) * 255) << 8) | Math.round(Math.min(1, c[2]) * 255);

type Uniform = { value: number | Float32Array; type: "f32" | "vec3<f32>" | "vec4<f32>"; size?: number };
const f = (value = 0): Uniform => ({ value, type: "f32" });
const v3 = (): Uniform => ({ value: new Float32Array(3), type: "vec3<f32>" });
const v4 = (size?: number): Uniform => ({ value: new Float32Array(4 * (size ?? 1)), type: "vec4<f32>", ...(size ? { size } : {}) });

/** Pixi has no "paint only over what is already there"; the scene never needs its "max", so that name is given this meaning. */
const ATOP = "max";
/** Nor its "min": here it means "whichever is the brighter". */
const BRIGHTER = "min";
/** How much each flame adds to the crackle that is heard. */
const CRACKLE: Partial<Record<Lamp["kind"], number>> = { fire: 1, forge: 0.7, torch: 0.25, blast: 1.5 };

/** Colour of the closed wood behind the trunks. */
const WALL: Record<Season, number> = { spring: 0x2c4a34, summer: 0x26432d, autumn: 0x54412a, winter: 0x43566a };

/** How much of the island's own colour its far forest keeps in a season. */
const WOODEN: Record<Season, number> = { spring: 0.8, summer: 1, autumn: 0.5, winter: 0.35 };

/** What is known of every column of the screen (siege-engine/shore.ts), as a picture two pixels high for the shaders. */
class Columns {
	private data = new Uint8Array(VW * 2 * 4).fill(255);
	readonly source = new BufferImageSource({ resource: this.data, width: VW, height: 2, format: "rgba8unorm", scaleMode: "nearest", autoGenerateMipmaps: false });
	private was = "";
	/** the lists as shown: every entry on its way to what the scene has told */
	glades: Glade[] = [];
	stands: Stand[] = [];
	private island = 0;
	/** The axe opens the wood slowly, whole seconds long; on a new island everything is in its place at once. */
	step(glades: readonly Glade[], stands: readonly Stand[], island: number, dt: number) {
		const jump = !dt || this.island !== island || this.glades.length !== glades.length || this.stands.length !== stands.length;
		const near = (from: number, to: number) => jump || Math.abs(to - from) < 0.004 ? to : from + (to - from) * Math.min(1, dt * 0.8);
		this.glades = glades.map((g, i) => ({ ...g, open: near(this.glades[i]?.open ?? g.open, g.open) }));
		this.stands = stands.map((g, i) => ({ ...g, dark: near(this.stands[i]?.dark ?? g.dark, g.dark) }));
		this.island = island;
	}
	paint(middle: number, cave: boolean) {
		const key = cave ? "cave" : middle.toFixed(2) + this.glades.map((g) => g.open.toFixed(2)) + this.stands.map((g) => g.dark.toFixed(2) + g.from);
		if (key === this.was) return;
		this.was = key;
		const P = SIEGE_CONFIG.parallax, d = this.data;
		for (let x = 0; x < VW; x++) {
			d[x * 4] = cave ? 0 : 255 * thickAt(x, middle, this.stands, this.glades);
			d[x * 4 + 1] = cave ? 0 : 255 * openAt(x, middle, P.farForest, this.glades);
			d[x * 4 + 2] = cave ? 0 : 255 * openAt(x, middle, P.midForest, this.glades);
			d[(VW + x) * 4] = cave ? 0 : 255 * thickAt(x, middle, this.stands, this.glades, P.wall);
			d[(VW + x) * 4 + 1] = cave ? 0 : 255 * thickAt(x, middle, this.stands, this.glades, P.wall * 0.78);
		}
		this.source.update();
	}
}

/** One shader over the whole picture, drawn into a texture of its size (or on the canvas). */
class Pass {
	readonly mesh: Mesh<MeshGeometry, Shader>;
	private group: UniformGroup;
	constructor(name: string, fragment: string, uniforms: Record<string, Uniform>, textures: Record<string, Texture | { source: Texture["source"] }>) {
		this.group = new UniformGroup(uniforms as never);
		const sources = Object.fromEntries(Object.entries(textures).map(([key, texture]) => [key, texture.source]));
		const shader = new Shader({ glProgram: new GlProgram({ name, vertex: VERTEX, fragment }), resources: { values: this.group, ...sources } });
		const geometry = new MeshGeometry({ positions: new Float32Array([0, 0, VW, 0, VW, VH, 0, VH]), uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) });
		this.mesh = new Mesh({ geometry, shader });
	}
	set(values: Record<string, number | readonly number[]>) {
		const to = this.group.uniforms as Record<string, number | Float32Array>;
		for (const [key, value] of Object.entries(values)) {
			if (typeof value === "number") to[key] = value;
			else (to[key] as Float32Array).set(value);
		}
		this.group.update();
	}
}

/** Sprites kept from frame to frame, so nothing is allocated while the scene runs. */
class Pool {
	readonly box = new Container();
	private used = 0;
	begin() { this.used = 0; }
	next(texture: Texture): Sprite {
		let s = this.box.children[this.used] as Sprite | undefined;
		if (!s) this.box.addChild((s = new Sprite(texture)));
		else if (s.texture !== texture) s.texture = texture;
		s.visible = true;
		this.used++;
		return s;
	}
	end() {
		for (let i = this.used; i < this.box.children.length; i++) this.box.children[i].visible = false;
	}
}

/** How far past the edges of the picture things are drawn, virtual pixels: whatever comes into view was ready long before. */
const AHEAD = SIEGE_CONFIG.view.ahead;
const NO_GLADES: readonly Glade[] = [];
/** plants the wind does not move */
/** half the width of such a place, cells */
const CLEAR = 7;
const STIFF = /^(boulder|stones|log|stump|mushrooms)/;

export type EngineStats = { frame: number; items: number; lamps: number; nodes: number; textures: number; phase: PhaseId; hero: HeroMotion; camera: number; /** what is heard now, and how often each sound was */ sound: typeof siegeAudio.stats };

/** The side of a crumb in pixels: the smallest thing there is stays one pixel. */
const crumb = (side: number, exact?: boolean) => exact || side <= 1 ? side : px(side);

/** One colour laid over another, as a sprite's tint. */
const times = (a: number, b: number) => (b === 0xffffff ? a : ((((a >> 16) * (b >> 16)) / 255) << 16) | (((((a >> 8) & 255) * ((b >> 8) & 255)) / 255) << 8) | (((a & 255) * (b & 255)) / 255));
const darker = (c: number, by: number) => (by === 1 ? c : (Math.round((c >> 16) * by) << 16) | (Math.round(((c >> 8) & 255) * by) << 8) | Math.round((c & 255) * by));

export class SiegeEngine {
	private baker = new Baker();
	private mirror: Mirror;
	private particles = new Particles();
	private effects = new Effects();
	private brushes = new Brushes();
	private caveFall = new CaveFall();
	private torchArt: TorchArt | null = null;
	/** how dark the wood is where he rides, 0..1 */
	private gloom = 0;
	/** the torch in the rider's hand: where its flame burns on the screen, and how much of it there is */
	private torch = { x: 0, y: 0, way: 1 as 1 | -1, lit: 0, /** how far its flame is blown back, in strips of torch.ts */ blown: 0 };
	private flame = new Pool();
	/** what the effects are told at every step, filled anew */
	private weatherNow: EffectStep = { dt: 0, time: 0, left: 0, width: VW, height: VH, line: null, wind: 0, rain: false, night: false, chimneys: [], chimneyCount: 0 };
	/** seconds to the next spark off the torch */
	private sputter = 0;
	private targets: Record<"sky" | "world" | "lit" | "wet", RenderTexture>;
	private passes: Record<"sky" | "light" | "water" | "air" | "caveBack" | "caveWater", Pass>;
	private columns = new Columns();
	private world = new Container();
	private layers: Record<LayerId, Pool>;
	private dust = new Pool();
	private glow = new Pool();
	/** masks and eyes the night does not put out */
	private masks = new Pool();
	private front = new Pool();
	private numeral = new Pool();
	private veil = new Sprite();
	/** the colour of the sky laid over what is drawn so far, and only over it: the further a layer, the more of it */
	private hazes: { id: keyof typeof SIEGE_CONFIG.air.haze; sheet: Sprite }[] = [];
	private grass = new Map<Season, Texture[][]>();
	private tufts: { x: number; kind: number }[] = [];
	/** till the next fish leaps, s */
	private fishIn = 40;
	private hero: HeroMotion = heroAt(0);
	private heroWas = 0;
	private camera: Spring = { x: 0, v: 0 };
	private cameraWas = 0;
	/** how far the camera looks past the rider, cells */
	private lead: Spring = { x: 0, v: 0 };
	private shake = 0;
	private spent = false;
	private breeze = 0;
	private wet = 0;
	private crown = { x: 0, y: 0 };
	private hasCrown = false;
	/** where the hooves were last counted, and when the sounds of the scene were last told */
	private heard = 0;
	private trod = 0;
	private unhear: () => void;
	/** the season that was, the one that is, and how far the second has come over the land, 0..1 */
	private turn: { was: Season; now: Season; t: number };
	/** how much snow lies on the roofs, 0..1, and how closed the sky is */
	private snow = 0;
	private cloudy = 0;
	/** the season the far forest is drawn for */
	private forest: Season | null = null;
	private forestArt: Turning | null = null;
	/** the island and the season whose mountains are loaded */
	private ridges: { island: number; season: Season; art: Turning };
	private placed = false;
	private time = 0;
	private rest = 0;
	private last = 0;
	private cost = 0;
	private phase: PhaseId = "day";
	private look: Look = lookOf("day");
	private stage = "";
	private dayGone = 0;
	private stageAge = 0;
	private disc = { x: 0, y: 60, moon: false };
	/** seconds since the rider went under the hill or came out of it, or landed on another island: until then the light changes at once */
	private abrupt = { cave: false, island: 0, age: 9 };
	private dayNo: number | undefined;
	private handle = 0;
	private dirty = true;
	private arrivals = -1;
	private gone = false;

	static async create(canvas: HTMLCanvasElement, host: HTMLElement, state: SiegeWorld): Promise<SiegeEngine> {
		const renderer = new WebGLRenderer();
		await renderer.init({
			canvas, width: VW, height: VH, resolution: RES, autoDensity: false, antialias: false, roundPixels: true,
			backgroundAlpha: 1, backgroundColor: 0, clearBeforeRender: true, powerPreference: "low-power", preferWebGLVersion: 2, hello: false,
			// no accessibility or pointer layers: the canvas is only a picture, touches go to the page
			skipExtensionImports: true,
		});
		return new SiegeEngine(renderer, host, state);
	}

	private constructor(private renderer: WebGLRenderer, host: HTMLElement, public state: SiegeWorld) {
		this.mirror = new Mirror(host, this.baker);
		this.weatherNow.chimneys = this.mirror.smokes;
		const { gl } = renderer;
		(renderer.state as unknown as { blendModesMap: Record<string, number[]> }).blendModesMap[ATOP] = [gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE];
		(renderer.state as unknown as { blendModesMap: Record<string, number[]> }).blendModesMap[BRIGHTER] = [gl.ONE, gl.ONE, gl.ONE, gl.ONE, gl.MAX, gl.MAX];
		const target = (resolution: number) => RenderTexture.create({ width: VW, height: VH, resolution, antialias: false, scaleMode: "nearest", autoGenerateMipmaps: false });
		this.targets = { sky: target(1), world: target(RES), lit: target(RES), wet: target(RES) };
		const L = SIEGE_CONFIG.light;
		const island = biomeIndex(state.island);
		this.turn = { was: state.season, now: state.season, t: 1 };
		this.snow = state.season === "winter" ? 1 : 0;
		this.ridges = { island, season: state.season, art: new Turning(null, mountains(island, state.season), ...this.ridgeSize) };
		this.passes = {
			sky: new Pass("siege-sky", SKY, { uTop: v3(), uMid: v3(), uLow: v3(), uHaze: v3(), uSun: v3(), uAmbient: v3(), uDisc: v4(), uTime: f(), uStars: f(), uHorizon: f(180), uDay: f(1), uScroll: v4(), uShore: v4(), uWater: v3(), uCloud: v4(), uCloudTone: v4(), uGlow: v3(), uAir: v4(), uLift: v4(), uGrove: v4(), uShade: f(1), uWall: v4() }, { uColumns: this.columns, uMountains: this.ridges.art.texture, uForest: Texture.EMPTY }),
			light: new Pass("siege-light", LIGHT, { uAmbient: v3(), uLamps: v4(L.max), uColors: v4(L.max), uCount: f(), uRelief: f(L.relief), uGround: f(), uShadow: f(L.contactShadow), uDusk: v4(), uShaft: v3(), uTime: f(), uCamera: f() }, { uSky: this.targets.sky, uWorld: this.targets.world, uColumns: this.columns }),
			water: new Pass("siege-water", WATER, { uDeep: v3(), uGlint: v3(), uTime: f(), uLine: f(), uBottom: f(VH), uCamera: f(), uShore: f(), uMirror: v4(), uDash: v4(), uMix: v4(), uTorch: v4() }, { uScene: this.targets.lit, uColumns: this.columns }),
			air: new Pass("siege-atmosphere", ATMOSPHERE, { uHaze: v3(), uTint: v3(), uFog: v4(), uFogMove: v4(), uDusk: v4(), uTime: f(), uCamera: f(), uGround: f(), uLine: f(), uVignette: f(), uBottom: f(VH), uWidth: f(VW), uGlare: f(), uMurk: v4(), uMurkTint: v3() }, { uScene: this.targets.wet, uColumns: this.columns }),
			// the hall and the water under the eastern portal
			caveBack: new Pass("siege-cave-back", CAVE_BACK, { uTime: f(), uCamera: f(), uGround: f(), uLamps: v4(CAVE_LAMPS), uColors: v4(CAVE_LAMPS), uCount: f() }, { uFar: Texture.EMPTY, uMid: Texture.EMPTY, uNear: Texture.EMPTY }),
			caveWater: new Pass("siege-cave-water", CAVE_WATER, { uTime: f(), uLine: f(), uBottom: f(VH), uCamera: f(), uLamps: v4(CAVE_LAMPS), uColors: v4(CAVE_LAMPS), uCount: f() }, { uScene: this.targets.lit }),
		};
		this.layers = Object.fromEntries(LAYERS.map((id) => [id, new Pool()])) as Record<LayerId, Pool>;
		this.veil.texture = veil();
		for (const id of LAYERS) {
			if (id === "ui") continue;
			this.world.addChild(this.layers[id].box);
			if (id === "forest" || id === "back") {
				const sheet = new Sprite(Texture.WHITE);
				sheet.scale.set(VW / Texture.WHITE.width, VH / Texture.WHITE.height);
				sheet.blendMode = ATOP;
				this.hazes.push({ id, sheet });
				this.world.addChild(sheet);
			}
			// the air between the near forest and the village
			if (id === "forest") this.world.addChild(this.veil);
			if (id === "hero") this.world.addChild(this.dust.box);
		}
		let seed = 17;
		const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
		for (let x = SHORE_X * SIXTHS; x < WORLD_W * SIXTHS; x += 4 + random() * 9) this.tufts.push({ x, kind: Math.floor(random() ** 1.6 * 8) });
		// flowers come in patches of one colour, with a stray of another here and there
		for (let x = SHORE_X * SIXTHS; x < WORLD_W * SIXTHS; x += 70 + random() * 190) {
			const kind = Math.floor(random() * 4);
			for (let n = 3 + Math.floor(random() * 6), at = x; n > 0; n--, at += 5 + random() * 9)
				this.tufts.push({ x: at, kind: GRASS_KINDS + (random() < 0.15 ? Math.floor(random() * 4) : kind) });
		}
		this.unhear = onFx((e) => this.react(e));
	}

	/** What happened in the scene, shown: a shake, sparks off a coin or a hammer. */
	private react(e: SiegeFx) {
		if (this.state.still) return;
		const shaken = this.effects.handle(e, this.stageNow());
		if (shaken && (e.t === "caveBlast" || e.t === "stoneHit" || e.t === "collapse")) this.shake = Math.max(this.shake, shaken);
		if (e.t === "pounce") this.leap = 0;
		if (e.t === "shake") this.shake = Math.max(this.shake, e.px);
		const x = "x" in e && e.x !== undefined ? e.x * SIXTHS : 0, ground = this.state.ground * SIXTHS;
		if (e.t === "coinSlot") this.particles.burst(x, e.row * SIXTHS, 5);
		else if (e.t === "coinPick") this.particles.burst(x, ground - 6, 5);
		else if (e.t === "hammer") this.particles.chips(x, ground - 11, e.kind === "chop" ? 5 : 3, e.kind);
		else if (e.t === "spark") this.particles.sparkle(x, ground);
		else if (e.t === "raise") this.particles.cloud(x, ground, e.w * SIXTHS);
		else if (e.t === "treeFall") this.particles.foliage(x, ground, e.h * SIXTHS, e.way, this.state.season);
	}

	/** seconds since the wolf took off */
	private leap = 9;
	private stageNow(): EffectStage {
		const s = this.state;
		return { ground: Math.round(s.ground * CELL) / PIX, line: s.water === null || s.day.cave ? null : Math.round(s.water * CELL) / PIX, season: s.season, snow: s.season === "winter" || s.weather === "snow" };
	}

	start() {
		if (this.handle || this.gone) return;
		if (this.state.sound) siegeAudio.start(this);
		this.last = 0;
		const turn = (now: number) => {
			this.handle = liveFrame(turn);
			const elapsed = this.last ? (now - this.last) / 1000 : SIEGE_CONFIG.loop.step;
			if (!shouldDraw(elapsed)) return;
			this.last = now;
			const from = performance.now();
			this.tick(elapsed);
			this.cost += (performance.now() - from - this.cost) * 0.05;
		};
		this.handle = liveFrame(turn);
	}
	stop() {
		dropFrame(this.handle);
		this.handle = 0;
		siegeAudio.release(this);
	}
	/** The scene was laid out again (another scale): read every size afresh. */
	relayout() {
		this.mirror.reset();
		this.dirty = true;
	}
	update(state: SiegeWorld) {
		this.state = state;
		this.dirty = true;
		if (!this.handle) return;
		if (state.sound) siegeAudio.start(this);
		else siegeAudio.release(this);
	}

	private tick(elapsed: number) {
		const s = this.state;
		if (s.sound) this.hear(elapsed);
		this.trees();
		this.land();
		if (s.still) {
			this.shake = 0;
			this.hero = heroPlaced(this.hero, s.hero.value, s.castOff !== undefined && campNow() >= s.castOff - 500 ? -1 : this.mirror.facing);
			this.hero.bob = -this.sunk();
			const moved = Math.abs(this.hero.x - this.heroWas) > 0.02;
			if (!moved && !this.dirty && !this.mirror.changed && this.baker.arrivals === this.arrivals) return;
			const dx = Math.abs(this.hero.x - this.heroWas);
			if (dx <= 1) this.footfalls(this.trod, (this.trod += dx / (s.legs?.walk ?? 2.2)), "trot");
			this.heroWas = this.hero.x;
			this.shine(0);
			this.age(0);
			this.phase = phaseFor({ ...s.day, age: this.stageAge });
			this.seasons(0);
			this.look = this.wanted();
			this.settleDisc(99);
			this.camera = { x: this.aim(), v: 0 };
			this.cameraWas = this.camera.x;
			this.lead = { x: this.camera.x - this.hero.x, v: 0 };
			this.draw(1);
			// the chimneys are known only once the scene has been read: their quiet wisps go into a second drawing
			this.effects.calm(this.mirror.smokes, this.mirror.chimneys, this.drawnLeft / PIX);
			if (this.mirror.chimneys) this.draw(1);
			return;
		}
		const { steps, rest } = fixedSteps(this.rest, elapsed);
		this.rest = rest;
		for (let i = 0; i < steps; i++) this.step(SIEGE_CONFIG.loop.step);
		this.draw(rest / SIEGE_CONFIG.loop.step);
	}

	private age(dt: number) {
		const { stage, n, gone = 0 } = this.state.day;
		// opened in the middle of a day
		if (gone !== this.dayGone) {
			this.dayGone = gone;
			if (stage === "away") { this.stage = stage; this.dayNo = n; this.stageAge = gone; return; }
		}
		if (this.stage !== stage || this.dayNo !== n) {
			// the count of the days goes up in the middle of the dawn: that is the same morning
			if (this.stage === stage && stage !== "away") { this.dayNo = n; this.stageAge += dt; return; }
			this.stage = stage;
			this.dayNo = n;
			this.stageAge = 0;
		} else this.stageAge += dt;
	}
	/** the sky of this day */
	private sky: { key: string; day: DaySky } | null = null;
	/** The light the hour, the season, the island, the day and the weather ask for. */
	private wanted(): Look {
		const s = this.state;
		if (s.day.cave) return lookOf(this.phase, s.season, s.island);
		const wet = s.weather === "rain", key = `${biomeIndex(s.island)} ${s.day.n} ${wet}`;
		if (this.sky?.key !== key) this.sky = { key, day: daySky(s.island, s.day.n, wet) };
		return overcast(lookOf(this.phase, s.season, s.island, this.sky.day), this.cloudy, SIEGE_CONFIG.skies.rain[wet ? "wet" : "dry"]);
	}
	/** A season comes over the land from plant to plant; one that is not the next in turn (a saved game was loaded) is there at once. */
	private seasons(dt: number) {
		const { season, weather, day, island } = this.state, t = this.turn, whole = SIEGE_CONFIG.seasonSeconds;
		if (season !== t.now) this.turn = { was: t.now, now: season, t: season === nextSeason(t.now) && dt ? 0 : 1 };
		else t.t = dt ? Math.min(1, t.t + dt / whole) : 1;
		const cold = season === "winter" ? 1 : 0, wet = weather === "rain" ? 1 : 0;
		if (!dt || (this.turn.t === 1 && this.turn.was !== season)) { this.snow = cold; this.turn.was = season; }
		else this.snow += Math.max(-dt / whole, Math.min(dt / whole, cold - this.snow));
		this.cloudy = dt ? this.cloudy + (wet - this.cloudy) * Math.min(1, dt * 0.5) : wet;
		const a = this.abrupt, cave = !!day.cave, land = biomeIndex(island);
		if (a.cave !== cave || a.island !== land) this.abrupt = { cave, island: land, age: 0 };
		else a.age += dt;
	}
	/** The season a thing at `x` already wears. */
	private seasonOf(x: number): Season {
		const t = this.turn;
		if (t.t >= 1) return t.now;
		const v = Math.sin(x * 12.9898) * 43758.5453;
		return v - Math.floor(v) < t.t ? t.now : t.was;
	}
	/** Where a still camera, or one that has just been placed, looks. */
	private aim() {
		const s = this.state;
		const at = s.watch ? s.watch.value : s.offset !== undefined ? this.hero.x + s.offset : cameraTarget(this.hero);
		return clampCamera(at, s.width / CELL, s.bounds[0], s.bounds[1]);
	}

	private follow(dt: number, snapped: boolean) {
		const s = this.state, C = SIEGE_CONFIG.camera, view = s.width / CELL;
		this.cameraWas = this.camera.x;
		const gaze = s.gaze?.value ?? -1;
		if (s.jump?.value) {
			s.jump.value = false;
			this.camera = { x: gaze >= 0 ? clampCamera(gaze, view, s.bounds[0], s.bounds[1]) : this.aim(), v: 0 };
			this.lead = { x: this.camera.x - this.hero.x, v: 0 };
			this.cameraWas = this.camera.x;
			return;
		}
		if (gaze >= 0) {
			// an easy spring, so that the eye turns and does not jump; let go, the lead brings it back to the rider the same way
			this.camera = springStep(this.camera, clampCamera(gaze, view, s.bounds[0], s.bounds[1]), 16, 8, dt);
			this.lead = { x: this.camera.x - this.hero.x, v: 0 };
		} else if (s.watch) {
			const aim = this.aim();
			if (Math.abs(aim - this.camera.x) > 45) this.camera = { x: aim, v: 0 };
			else this.camera = springStep(this.camera, aim, C.stiffness, C.damping, dt);
			this.camera.x = Math.max(s.bounds[0] + view / 2, Math.min(s.bounds[1] - view / 2, this.camera.x));
			if (s.bounds[1] - s.bounds[0] <= view) this.camera.x = (s.bounds[0] + s.bounds[1]) / 2;
			this.lead = { x: this.camera.x - this.hero.x, v: 0 };
		} else {
			this.lead = s.offset !== undefined ? springStep(this.lead, s.offset, C.leadStiffness, C.leadDamping, dt) : leadStep(this.lead, this.hero, view, dt);
			this.camera = { x: clampCamera(this.hero.x + this.lead.x, view, s.bounds[0], s.bounds[1]), v: 0 };
		}
		// after a jump nothing is drawn in between
		if (snapped || Math.abs(this.camera.x - this.cameraWas) > 45) this.cameraWas = this.camera.x;
	}

	/** The ears follow the camera; what the scene sounds like is told ten times a second. */
	private hear(elapsed: number) {
		const s = this.state;
		siegeAudio.listen(this.camera.x);
		this.heard += elapsed;
		if (this.heard < 0.1) return;
		this.heard = 0;
		let fire = 0, rift = 0;
		for (const l of this.mirror.lamps) if (l.kind === "rift") rift = Math.max(rift, 1 - Math.abs(l.x - VW / 2) / px(330));
		for (const l of this.mirror.lamps) fire += (CRACKLE[l.kind] ?? 0) * Math.max(0, 1 - Math.abs(l.x - VW / 2) / px(260));
		siegeAudio.ambience({ wind: this.breeze, wet: this.wet, camp: this.camera.x >= s.village[0] && this.camera.x <= s.village[1], rain: s.weather === "rain" ? 1 : 0, night: 1 - this.look.day, season: s.season, cave: !!s.day.cave, fire: Math.min(1, fire), attack: s.day.stage === "attack",
			stage: s.day.stage, dawn: this.phase === "dawn", blood: s.day.blood || !!s.day.wrath, lost: s.lost, sea: s.shore === undefined || s.day.cave ? 0 : 1 - Math.max(0, this.camera.x - s.shore) / 55, rift, wood: this.thick(VW / 2), curse: this.curse,
			chase: s.wave ? Math.max(0.05, Math.min(1, 1 - (s.wave.value - this.hero.x) / 45)) : 0 }, this);
	}

	private footfalls(from: number, to: number, gait: Gait) {
		const s = this.state;
		if (!s.sound || s.watch || gait === "idle" || Math.abs(this.hero.v) > 60) return;
		const fallen = beats(from, to, gait as HoofGait);
		if (!fallen.length) return;
		const surface = surfaceAt(this.hero.x, { village: s.paved === false ? [0, -1] : s.village, pier: s.pier, season: s.season, cave: !!s.day.cave });
		for (const b of fallen) emitFx({ t: "hoof", x: this.hero.x, gait: gait as HoofGait, surface, gain: b.gain });
	}

	/** What the golden light is on, and how much of it: it goes out before it moves to another thing. */
	private gold: { on: Glow | null; amount: number } = { on: null, amount: 0 };
	private shine(dt: number) {
		const s = this.state, g = this.gold;
		const want = s.watch || s.day.cave || !s.glow?.length ? undefined : glowAt(s.glow, this.hero.x);
		// the list is made anew with every change of the rules: the same place is the same thing
		const same = !!want && !!g.on && want.x === g.on.x && want.mark === g.on.mark;
		if (same) g.on = want!;
		const step = dt / SIEGE_CONFIG.glow.seconds;
		if (dt === 0) this.gold = { on: want ?? null, amount: want ? 1 : 0 };
		else if (same) g.amount = Math.min(1, g.amount + step);
		else if ((g.amount = Math.max(0, g.amount - step * 1.5)) === 0) g.on = want ?? null;
	}

	private step(dt: number) {
		const s = this.state, C = SIEGE_CONFIG;
		this.time += dt;
		// behind a menu the water runs on, the hour does not
		if (!campStopped()) this.age(dt);
		this.seasons(this.placed ? dt : 0);
		this.shake = shakeStep(this.shake, dt);
		this.columns.step(s.glades ?? [], s.stands ?? [], biomeIndex(s.island), dt);
		const fire = s.wave?.value;
		// a third of a second from the dark of the cave to nothing but white
		this.blind = s.blinded ? Math.min(1, this.blind + dt / 0.34) : 0;
		this.wave = fire === undefined ? null : this.wave === null || Math.abs(fire - this.wave) > 12 ? fire : this.wave + (fire - this.wave) * Math.min(1, dt * 14);
		if (!this.placed) {
			this.hero = heroAt(s.hero.value);
			this.camera = { x: this.aim(), v: 0 };
			this.lead = { x: this.camera.x - this.hero.x, v: 0 };
			this.phase = phaseFor({ ...s.day, age: this.stageAge });
			this.look = this.wanted();
			this.placed = true;
			this.settleDisc(99);
		}
		this.heroWas = this.hero.x;
		if (this.hero.gait === "idle" && this.mirror.facing) this.hero.way = this.mirror.facing;
		const rode = this.hero.turns;
		this.hero = heroStep(this.hero, s.hero.value, dt, C.hero, this.mirror.layered ? C.hero.bobLayered : C.hero.bobGallop, s.legs);
		// aboard, the ship carries him: he stands on her deck, facing the bow
		// the edges of the picture go dark while she is out at sea, and light up slowly off the new shore
		const out = s.castOff !== undefined && campNow() >= s.castOff ? 1 : 0;
		this.sea = s.still ? out : this.sea + Math.max(-dt * 0.4, Math.min(dt * 0.6, out - this.sea));
		if (s.castOff !== undefined && campNow() >= s.castOff - 500) this.hero = { ...heroAt(s.hero.value), ridden: this.hero.ridden, turns: this.hero.turns, way: -1 };
		const snapped = Math.abs(this.hero.x - this.heroWas) > 3;
		if (snapped) this.heroWas = this.hero.x;
		this.footfalls(rode, this.hero.turns, this.hero.gait);
		this.shine(dt);
		const ride = s.ride?.value;
		const spent = !!ride && !s.watch && isSpent(ride);
		if (spent && !this.spent && s.sound) emitFx({ t: "snort", x: this.hero.x });
		this.spent = spent;
		// the wolf in the air over his prey
		if (this.leap < 0.42) {
			this.leap += dt;
			this.hero.bob += Math.round(px(9) * Math.sin(Math.min(1, this.leap / 0.42) * Math.PI));
		}
		this.hero.bob -= this.sunk();
		this.follow(dt, snapped);
		this.phase = phaseFor({ ...s.day, age: this.stageAge });
		this.look = blendLook(this.look, this.wanted(), phasePace(this.phase, s.day.threat !== undefined || this.abrupt.age < 3, dt));
		this.settleDisc(dt);
		// the air is told everything in sixths of a cell
		const left = this.camera.x * SIXTHS - VW / PIX / 2, wide = VW / PIX, ground = s.ground * SIXTHS;
		const wood = this.thick(VW / 2);
		const sea = s.shore === undefined ? 0 : Math.max(0, 1 - Math.max(0, this.camera.x - s.shore) / 55);
		this.wet = s.day.cave || s.weather === "snow" ? 0 : s.weather === "rain" ? 1 : Math.max(0, this.wet - dt / 12);
		const exposure = (1 + .35 * sea - .45 * wood) * (s.weather === "clear" ? 1 : SIEGE_CONFIG.wind.stormBoost);
		this.breeze = s.day.cave ? 0 : Math.max(-1, Math.min(1, windAt(this.time, this.camera.x * CELL) * exposure));
		this.particles.step({
			dt, time: this.time, left, width: wide, height: VH / PIX, ground, day: this.look.day, dark: this.look.day < 0.3, season: s.season, weather: s.weather,
			wind: this.breeze, wet: this.wet, crown: this.hasCrown ? this.crown : null, cave: !!s.day.cave,
			fires: this.mirror.lamps.filter((l) => l.kind === "fire" || l.kind === "torch" || l.kind === "forge" || l.kind === "blast" || l.kind === "cave")
				.map((l) => ({ x: (l.x + this.drawnLeft) / PIX, y: l.y / PIX - 3, rate: l.kind === "blast" ? 6 : l.kind === "torch" ? 0.5 : 1 })),
			hoof: s.watch ? undefined : { x: this.hero.x * SIXTHS, speed: this.hero.v, turns: this.hero.turns, gait: this.hero.gait, way: this.hero.way },
			breath: this.spent ? { x: this.hero.x * SIXTHS, way: this.hero.way, moving: this.hero.gait !== "idle" } : undefined,
			blood: this.phase === "blood" || this.phase === "wrath", wood: this.thick(VW / 2),
		});
		if (this.particles.flushed !== null) emitFx({ t: "flush", x: this.particles.flushed / SIXTHS });
		// rarely a fish leaps near the middle of the view
		if (s.water !== null && !s.day.cave && !s.still && (this.fishIn -= dt) <= 0) {
			this.fishIn = 30 + Math.random() * 40;
			emitFx({ t: "splash", x: (left + wide * (0.3 + Math.random() * 0.4)) / SIXTHS });
		}
		const n = this.weatherNow;
		n.dt = dt; n.time = this.time; n.left = left; n.width = wide; n.height = s.height / PIX; n.wind = this.breeze;
		n.line = s.water === null || s.day.cave ? null : Math.round(s.water * CELL) / PIX;
		n.calm = s.weather === "clear" && !s.still;
		n.rain = s.weather === "rain"; n.night = this.look.day < 0.45;
		n.chimneyCount = this.mirror.chimneys;
		this.effects.step(n);
		if (this.wave !== null) {
			// the nearer the flash, the harder the hall trembles and the thicker it rains stone
			const near = this.closeness();
			this.caveFall.step(dt, near, left, wide, ground);
			this.shake = Math.max(this.shake, 0.7 + 2.4 * near * near);
		} else if (this.caveFall.bits.length) this.caveFall.out();
		else this.brushes.warm();
		// the flame lags a moment behind the hand, both ways
		this.torch.blown += (blownBy(this.hero.v - this.breeze * 4) - this.torch.blown) * Math.min(1, dt * 7);
		if (this.torch.lit > 0.3 && (this.sputter -= dt) <= 0) {
			this.sputter = 0.08 + Math.random() * 0.3;
			this.effects.ember((this.torch.x + this.drawnLeft) / PIX - this.torch.way * Math.round(this.torch.blown * 2), this.torch.y / PIX - 6);
		}
	}
	private drawnLeft = 0;
	/** how far below the road he stands, whole pixels */
	private sunk() { return Math.round((this.state.sink?.(this.hero.x) ?? 0) * CELL); }
	/** How near the flash in the cave is to the rider: 0 far behind, 1 upon him. */
	private closeness() { return this.wave === null ? 0 : Math.max(0, Math.min(1, 1 - (this.wave - this.hero.x) / 42)); }
	private shakeNow = 0;
	/** the front of the fire in the cave: the rules move it 25 times a second, the picture glides after it */
	private wave: number | null = null;

	/** The sun sets behind the mountains before the moon comes up. */
	private settleDisc(dt: number) {
		const horizon = this.state.ground * CELL - px(4);
		const moon = this.phase === "night" || this.phase === "blood" || this.phase === "wrath";
		const to = skyAt({ ...this.state.day, age: this.stageAge }, this.disc.moon), wide = this.state.width;
		if (dt > 1) {
			const at = skyAt({ ...this.state.day, age: this.stageAge }, moon);
			this.disc = { x: at.x * wide, y: at.y * horizon, moon };
			return;
		}
		const high = to.y * horizon;
		const under = horizon + px(6);
		const target = this.disc.moon === moon ? high : under;
		const way = Math.sign(target - this.disc.y) * Math.min(Math.abs(target - this.disc.y), px(62) * dt);
		this.disc.y += way;
		if (this.disc.moon === moon) this.disc.x += (to.x * wide - this.disc.x) * Math.min(1, dt * 2);
		else if (this.disc.y > under - 1) {
			this.disc.moon = moon;
			this.disc.x = skyAt({ ...this.state.day, age: this.stageAge }, moon).x * wide;
		}
	}

	/** The far forest of the season, as soon as its picture has loaded. */
	private trees() {
		const season = this.turn.now;
		if (this.forest === season) { this.forestArt!.at(this.turn.t); return; }
		const picture = this.art && this.baker.source(this.art.far[season]);
		if (!picture) return;
		this.forest = season;
		if (this.forestArt) this.forestArt.turn(picture.image);
		else {
			this.forestArt = new Turning(null, picture.image, picture.image.naturalWidth, picture.image.naturalHeight);
			this.passes.sky.mesh.shader!.resources.uForest = this.forestArt.texture.source;
		}
		this.dirty = true;
	}
	/** The far land of the island: after a voyage the new mountains take the place of the old, which are let go. */
	private land() {
		const island = biomeIndex(this.state.island), season = this.turn.now, was = this.ridges;
		if (was.island === island && was.season === season) { was.art.at(this.turn.t); return; }
		if (was.island === island) {
			was.art.turn(mountains(island, season));
			was.season = season;
		} else {
			this.ridges = { island, season, art: new Turning(null, mountains(island, season), ...this.ridgeSize) };
			this.passes.sky.mesh.shader!.resources.uMountains = this.ridges.art.texture.source;
			was.art.texture.destroy(true);
		}
		this.dirty = true;
	}
	private readonly ridgeSize = [MOUNTAIN_SIZE[0], MOUNTAIN_SIZE[1] * 2] as const;
	/** the sheets of scripts/forest-art.py */
	art: { far: Record<Season, string>; plants: Record<Season, string> } | null = null;

	private draw(blend: number) {
		const s = this.state, C = SIEGE_CONFIG, look = this.look;
		this.dirty = false;
		this.arrivals = this.baker.arrivals;
		this.baker.tick();
		const heroX = this.heroWas + (this.hero.x - this.heroWas) * blend;
		const middle = this.cameraWas + (this.camera.x - this.cameraWas) * blend;
		const left = Math.round(middle * CELL) - VW / 2;
		this.drawnLeft = left;
		const ground = Math.round(s.ground * CELL), line = s.water === null ? 9999 : Math.round(s.water * CELL);
		const gust = this.breeze * C.wind.strength;
		// sparks, dust and grass shake with the sprites; the sky and the water stay
		const shake = s.still ? 0 : shakeOffset(this.shake, this.time);
		this.shakeNow = shake;
		const { on, amount } = this.gold;
		const shot: Shot = {
			glow: on ? { at: (on.lit ?? [on.x]).map((x) => x * CELL - left), step: Math.round(amount * C.glow.steps), mark: !!on.mark } : null,
			k: this.scale, camera: left, top: shake, time: this.time, still: s.still, gust,
			hero: { ...this.hero, x: heroX }, heaves: this.spent && this.hero.gait === "idle" && (this.time / 0.7) % 1 < 0.45, ruleX: s.hero.value, heroScreen: VW / 2 + Math.round((heroX - middle) * CELL),
			snow: s.day.cave ? 0 : Math.round(this.snow * px(3)), night: s.day.cave ? 0 : nightFactor(look.ambient), dark: s.day.cave ? 1 : nightFactor(look.ambient), blood: this.phase === "blood" || this.phase === "wrath", warm: s.day.cave ? 0 : look.warm,
			forestShift: Math.round((middle - 320) * CELL * (1 - 0.74)), width: VW, height: VH,
		};
		this.mirror.collect(shot);
		this.middle = middle;
		if (s.still || !this.columns.glades.length) this.columns.step(s.glades ?? [], s.stands ?? [], biomeIndex(s.island), 0);
		this.columns.paint(middle, !!s.day.cave);

		// 1. the sky and the far land
		const par = C.parallax;
		const shore = s.day.cave ? undefined : s.shore;
		// the column of the screen where the island ends; far left of it when there is no sea
		const toe = shore === undefined ? -100000 : Math.round(shore * CELL) - left;
		const horizon = ground - px(4);
		const biome = biomeOf(s.island), { clouds: cloud } = biome;
		if (!s.day.cave) {
			this.passes.sky.set({
				uTop: look.top, uMid: look.mid, uLow: look.low, uHaze: look.haze, uSun: look.sun, uAmbient: look.ambient, uTime: this.time, uStars: look.stars, uHorizon: horizon, uDay: look.day,
				uDisc: [VW / 2 + Math.round(this.disc.x), Math.round(this.disc.y), (this.disc.moon ? 11 : 13) * PIX, 1 - this.cloudy],
				uScroll: [Math.floor(left * par.clouds), Math.floor(left * par.hills), Math.floor(left * par.farForest), Math.floor(left * par.midForest)],
				uShore: shore === undefined ? [-100000, -100000, px(120), 0] : [forestEdge(shore, middle, par.farForest), forestEdge(shore, middle, par.midForest), px(120), 1],
				uWater: look.water,
				uCloud: [cloud.cover + look.cover, cloud.height, cloud.spread, cloud.stretch], uCloudTone: [cloud.dark * look.dark, cloud.bright * look.bright, cloud.alpha * look.solid, this.cloudy], uGlow: [look.glow, "puffs" in biome ? biome.puffs : 0, 0],
				uAir: biome.air.map((a, i) => a + (1 - a) * look.veil * (i < 2 ? 1 : 0.5)), uLift: [...biome.lift, ...biome.sink].map(px), uGrove: [...rgb(biome.wood[0]), biome.wood[1] * (WOODEN[this.turn.was] + (WOODEN[this.turn.now] - WOODEN[this.turn.was]) * this.turn.t)], uShade: biome.wood[2],
				uWall: [...this.wallTone(biome.leaf).map((c) => c * (0.5 + 0.5 * biome.wood[2])), Math.floor(left * par.wall)],
			});
			this.renderer.render({ container: this.passes.sky.mesh, target: this.targets.sky, clear: true });
		} else this.renderer.render({ container: this.empty, target: this.targets.sky, clear: true, clearColor: [look.top[0], look.top[1], look.top[2], 1] });

		// 2. the world, unlit, layer by layer
		for (const id of LAYERS) this.layers[id].begin();
		const trees = shore === undefined ? -1 : LAYERS.indexOf("forest");
		this.woodland(s.glades ?? NO_GLADES, biomeIndex(s.island));
		const paled = s.still ? 1 : Math.min(1, Math.max(0, this.time - this.paledAt) / C.woods.fade);
		this.paledAt = this.time;
		this.hasCrown = false;
		let nearest = px(110);
		for (const item of this.mirror.items) {
			// a tree behind the road stands whole or not at all: it is decided once for the tree, not anew for every place on the screen
			let shown = 1;
			if (item.layer === trees) {
				const place = item.x - shot.forestShift + left;
				// the camera and the layer are rounded each on its own, so the place of one tree wavers by a pixel or two
				let tree = this.wood.get(place) ?? this.wood.get(place - 1) ?? this.wood.get(place + 1) ?? this.wood.get(place - 2) ?? this.wood.get(place + 2);
				if (tree && Math.abs(tree.w - item.w) > 2) tree = undefined;
				if (!tree) {
					const stands = treeStands((place + item.w / 2) / CELL, par.wall, place, this.woodGlades, shore, this.woodAt.west);
					this.wood.set(place, (tree = { w: item.w, stands, shown: Number(stands) }));
				}
				// one that the axe has reached pales where it stands
				if (tree.shown !== Number(tree.stands)) tree.shown = tree.stands ? Math.min(1, tree.shown + paled) : Math.max(0, tree.shown - paled);
				shown = tree.shown;
				const center = item.x + item.w * .5;
				const ahead = (center + left - this.hero.x * CELL) * this.hero.way;
				if (shown > .6 && item.h >= px(42) && ahead > px(16) && ahead < nearest) {
					nearest = ahead;
					this.hasCrown = true;
					this.crown.x = (center + left) / PIX;
					this.crown.y = Math.max(18, (item.y + item.h * .4) / PIX);
				}
			}
			if (!shown) continue;
			// one who breathes out is drawn in two pieces, his legs where they were and the rest of him a row lower
			const parts = item.dip && item.texture && !item.tilt && item.texture.height === item.h ? this.halves(item.texture, item.dip) : null;
			const sprite = this.layers[LAYERS[item.layer]].next(parts ? parts[0] : item.texture ?? Texture.WHITE);
			const w = sprite.texture.width, h = sprite.texture.height;
			if (item.tilt) {
				const m = item.tilt;
				sprite.setFromMatrix(this.matrix.set(m[0], m[1], m[2], m[3], Math.round(m[4]), Math.round(m[5])));
			} else {
				sprite.rotation = 0;
				sprite.skew.set(0, 0);
				sprite.scale.set((item.flip ? -1 : 1) * (item.w / w), parts ? 1 : item.h / h);
				sprite.position.set(item.x + (item.flip ? item.w : 0), item.y + (parts ? item.dip! : 0));
			}
			const id = LAYERS[item.layer];
			const behind = id === "back" || id === "forest";
			sprite.tint = s.day.cave ? item.tint : darker(behind ? times(item.tint, biome.leaf) : item.tint, C.depth[id] * (behind ? 1 - C.woods.trees * this.thick(item.x + item.w / 2) : 1));
			if (item.foe && shot.dark) sprite.tint = darker(sprite.tint as number, this.unlit(item.x + item.w / 2, item.y + item.h * 0.6, shot.dark));
			sprite.alpha = item.alpha * shown;
			if (!parts) continue;
			const legs = this.layers[id].next(parts[1]);
			legs.rotation = 0;
			legs.skew.set(0, 0);
			legs.scale.set(item.flip ? -1 : 1, 1);
			legs.position.set(sprite.position.x, item.y + item.h - parts[1].height);
			legs.tint = sprite.tint;
			legs.alpha = sprite.alpha;
		}
		this.hold(look, left, ground, heroX);
		if (!s.day.cave) this.meadow(left, ground + shake, gust, heroX);
		if (!s.day.cave) this.undergrowth(left, ground + shake, line + shake, gust);
		for (const id of LAYERS) this.layers[id].end();
		this.veil.visible = !s.day.cave;
		this.veil.position.set(0, ground - px(112));
		this.veil.scale.set(VW / 4, 1);
		this.veil.tint = hex(look.haze);
		// thinner when the open sea fills the view, or it would hide the water
		this.veil.alpha = Math.min(0.85, C.fog.veil + 0.1 * look.fog) * (1 - 0.6 * Math.max(0, Math.min(1, toe / VW)));
		for (const { id, sheet } of this.hazes) {
			sheet.visible = !s.day.cave;
			sheet.alpha = Math.min(0.9, C.air.haze[id] * (1 + (look.fog - 1) * C.air.withFog) * (0.4 + 0.6 * look.day));
			// night falls on it later together with everything else, so it is taken out here
			sheet.tint = hex(look.haze.map((c, i) => c / Math.max(0.25, look.ambient[i])));
		}
		this.dust.box.y = this.glow.box.y = shake;
		const air = this.particles.air, fx = this.effects;
		this.dust.begin();
		if (!s.still) this.specks(this.dust, air.dust, left);
		if (!s.still) this.specks(this.dust, fx.dust, left);
		if (!s.still) this.specks(this.dust, this.caveFall.bits, left);
		this.specks(this.dust, fx.smoke, left);
		this.dust.end();
		this.renderer.render({ container: this.world, target: this.targets.world, clear: true, clearColor: [0, 0, 0, 0] });

		// 3. night and lamps
		this.lamps(look, left, heroX);
		if (s.day.cave) this.hall(left, ground);
		const dusk = [C.woods.sky, C.woods.road, C.woods.mist, 0];
		// by day the sun comes through the roof, by night the moon; in rain and snow hardly anything
		const beam = (C.woods.moonShafts + (C.woods.shafts - C.woods.moonShafts) * look.day) * (s.weather === "clear" ? 1 : 0.35);
		this.passes.light.set({ uAmbient: look.ambient, uGround: ground, uDusk: dusk, uShaft: look.sun.map((c) => c * beam), uTime: s.still ? 0 : this.time, uCamera: left });
		this.renderer.render({ container: this.passes.light.mesh, target: this.targets.lit, clear: true });
		this.glow.begin();
		if (!s.still) this.specks(this.glow, air.glow, left);
		if (!s.still) this.specks(this.glow, fx.glow, left);
		this.glow.end();
		this.renderer.render({ container: this.glow.box, target: this.targets.lit, clear: false });
		if (this.mirror.shines.length) {
			// over the night, and only where it is darker than they are: a mask by a fire is no brighter for it
			this.masks.begin();
			for (const { texture, x, y, w, h, flip, alpha } of this.mirror.shines) {
				const sprite = this.masks.next(texture);
				sprite.blendMode = BRIGHTER;
				sprite.scale.set((flip ? -1 : 1) * (w / texture.width), h / texture.height);
				sprite.position.set(x + (flip ? w : 0), y);
				sprite.alpha = alpha;
			}
			this.masks.end();
			this.renderer.render({ container: this.masks.box, target: this.targets.lit, clear: false });
		}
		this.burn();
		this.morning();

		// 4. the water repeats everything above the line
		const W = C.water;
		if (s.day.cave) this.passes.caveWater.set({ uTime: this.time, uLine: line, uBottom: s.height, uCamera: left, ...this.near });
		else this.passes.water.set({
			uDeep: look.water, uGlint: [0, 1, 2].map((i) => look.low[i] * 0.4 + look.sun[i] * 0.3 + (0.12 + 0.2 * look.day)), uTime: this.time, uLine: line, uBottom: s.height, uCamera: left, uShore: toe,
			uMirror: [W.slip + this.wet * .08, W.slipRate + this.wet * 1.5, W.squash, W.darker], uDash: [W.dashes, W.dashLight, W.dashRate, W.dashDrift], uMix: [W.mixNear, W.mixFar, W.dashNear, W.dashFar],
			uTorch: [this.torch.x, this.torch.lit * (1 - 0.5 * look.day * (1 - this.gloom)), look.mist, s.still ? 0 : this.breeze],
		});
		this.renderer.render({ container: this.passes[s.day.cave ? "caveWater" : "water"].mesh, target: this.targets.wet, clear: true });
		this.front.begin();
		// what is on the water takes the colour of the hour, or it would shine in the night
		const [r, g, b] = look.ambient;
		const dim = (Math.round(Math.min(1, 0.35 + 0.65 * r) * 255) << 16) | (Math.round(Math.min(1, 0.35 + 0.65 * g) * 255) << 8) | Math.round(Math.min(1, 0.35 + 0.65 * b) * 255);
		if (!s.still) this.specks(this.front, fx.water, left, dim);
		if (!s.still) this.specks(this.front, fx.leap, left, dim);
		if (!s.still) this.specks(this.front, air.front, left);
		this.front.end();
		this.renderer.render({ container: this.front.box, target: this.targets.wet, clear: false });
		this.renderer.render({ container: this.layers.ui.box, target: this.targets.wet, clear: false });

		// 5. fog and one colour for everything, onto the canvas
		const F = C.fog;
		const murk = this.murk(look);
		this.passes.air.set({
			uMurk: murk.at, uMurkTint: murk.tint,
			uDusk: dusk, uHaze: look.haze, uTint: look.tint, uFog: [F.ground, F.water, F.groundHeight, F.waterHeight], uFogMove: [F.speed, F.scale, F.steps, look.fog * (s.weather === "clear" ? 1 + this.wet * .3 : 1.3)],
			uTime: this.time, uCamera: left, uGround: ground, uLine: line, uVignette: F.vignette + (F.seaVignette - F.vignette) * this.sea, uBottom: s.height, uWidth: s.width, uGlare: this.glare(),
		});
		this.renderer.render({ container: this.passes.air.mesh, clear: true });
	}
	/** how deep he is in the air of the cursed place, 0..1: his torch is lit there at noon as well */
	private curse = 0;
	/** The fog of a land and the air of a cursed place: whichever is thicker here. */
	private murk(look: Look): { at: [number, number, number, number]; tint: readonly number[] } {
		const s = this.state, { fog, curse } = SIEGE_CONFIG.murk, lantern = this.torch.lit ? this.torch.x : VW / 2;
		const night = s.foggy && !s.day.cave ? Math.max(0, Math.min(1, (0.6 - look.day) / 0.35)) * fog.most : 0, doom = this.curse * curse.most;
		if (doom >= night) return { at: [doom, lantern, curse.clear * CELL, curse.lost * CELL], tint: curse.tint };
		return { at: [night, lantern, fog.clear * CELL, fog.lost * CELL], tint: look.haze.map((c) => c * 0.8) };
	}
	/** how far the edges of the picture have gone dark for the open sea, 0..1 */
	private sea = 0;
	/** How far the picture is burnt out, 1 is white: at the way out of the cave, and as the day comes back outside. */
	private glare(): number {
		const s = this.state;
		return s.day.cave ? this.blind : Math.max(this.effects.glare, 0.24 * this.effects.lightning);
	}
	/** A picture in two pieces without `dip` rows between them, over the legs: the same pixels, only fewer of them. */
	private halves(texture: Texture, dip: number): [Texture, Texture] {
		let cuts = this.cutUp.get(texture);
		if (!cuts) this.cutUp.set(texture, (cuts = []));
		if (cuts[dip]) return cuts[dip];
		const res = texture.source.resolution;
		const { x, y, width: w, height: h } = texture.frame;
		const legs = Math.round(h * 0.36 * res) / res;
		const top = Math.max(1 / res, h - legs - dip);
		return (cuts[dip] = [new Texture({ source: texture.source, frame: new Rectangle(x, y, w, top) }), new Texture({ source: texture.source, frame: new Rectangle(x, y + h - legs, w, legs) })]);
	}
	private cutUp = new WeakMap<Texture, [Texture, Texture][]>();
	private empty = new Container();
	private matrix = new Matrix();
	/** CSS pixels to virtual pixels */
	scale = 1;

	/** The number of the day shines by itself over the camp, so the water and the mist have it too. */
	private morning() {
		const s = this.state, C = SIEGE_CONFIG.dawn;
		if (!s.dawn) return;
		const { alpha, dots } = dawnFrame(s.dawn, s.still ? 0 : Math.max(0, campNow() - s.dawn.start), Math.min(VW, s.width) * C.room, s.still, px(2));
		if (!dots.length) return;
		const top = Math.round(s.height * C.top);
		this.numeral.begin();
		for (const dot of dots) {
			const sprite = this.numeral.next(Texture.WHITE);
			sprite.position.set(VW / 2 + dot.x, top + dot.y);
			sprite.scale.set(dot.w / Texture.WHITE.width, dot.h / Texture.WHITE.height);
			sprite.tint = dot.color;
			sprite.alpha = dot.alpha * alpha;
		}
		this.numeral.end();
		this.renderer.render({ container: this.numeral.box, target: this.targets.lit, clear: false });
	}

	/** Adds to a pool between its `begin` and `end`. */
	private specks(pool: Pool, list: readonly Speck[], left: number, tint = 0xffffff) {
		for (const p of list) {
			// told in sixths of a cell, shown on whole pixels; what has to keep together is told its place in pixels as well
			const x = Math.round(p.x * PIX) - left + (p.dx ?? 0), y = Math.round(p.y * PIX) + (p.dy ?? 0), slack = px(p.art ? 40 : 4);
			if (p.alpha <= 0.02 || x < -slack || x > VW + slack) continue;
			const sprite = pool.next(p.art ? this.brushes.at(p.art, p.age, p.life) : Texture.WHITE);
			sprite.rotation = 0;
			if (p.art) {
				// whole pixels whichever way it is turned: a quarter turn goes round the corner of a pixel
				const { width: w, height: h } = sprite.texture, turn = p.turn ?? 0;
				sprite.scale.set(p.flip ? -1 : 1, 1);
				if (turn) {
					sprite.rotation = (turn * Math.PI) / 2;
					// a flame lying on its side keeps its foot at the place
					sprite.position.set(turn === 3 ? x - (stands(p.art) ? h : h >> 1) : x + (stands(p.art) ? h : h >> 1), turn === 3 ? y + (w >> 1) : y - (w >> 1));
					sprite.scale.set(1, 1);
				} else sprite.position.set(x - (w >> 1) + (p.flip ? w : 0), stands(p.art) ? y - h : y - (h >> 1));
			} else {
				sprite.position.set(x, y);
				sprite.scale.set(crumb(p.w, p.exact) / Texture.WHITE.width, crumb(p.h, p.exact) / Texture.WHITE.height);
			}
			sprite.tint = times(p.color, tint);
			sprite.alpha = p.alpha;
		}
	}

	/** As the day goes the rider takes a torch: the stick stands in his row, lit like the rest of him; not at sea or under the hill. */
	private hold(look: Look, left: number, ground: number, heroX: number) {
		const s = this.state, t = this.torch;
		const sails = s.castOff !== undefined && campNow() >= s.castOff - 500;
		// the deep wood is as dark at noon as at night: he lights it there too, and puts it out at the edge
		const here = [-1, -0.5, 0, 0.5, 1].reduce((sum, k) => sum + this.thick(VW / 2 + k * SIEGE_CONFIG.woods.gloom) / 5, 0);
		this.gloom = Math.max(0, Math.min(1, (here - 0.55) / 0.3));
		const { near, far } = SIEGE_CONFIG.murk.curse;
		this.curse = s.cursed === undefined || s.day.cave || s.watch ? 0 : Math.max(0, Math.min(1, (far - Math.abs(heroX - s.cursed)) / (far - near)));
		t.lit = s.day.cave || s.watch || sails || !this.mirror.mounted ? 0 : Math.max(this.gloom, this.curse, Math.min(1, (0.55 - look.day) / 0.25));
		if (!t.lit) return;
		const h = this.hero, gait = s.still ? "idle" : h.gait;
		// the arm gives a little with the gait, half a step behind the body
		const sway = gait === "idle" ? 0 : Math.round(Math.sin(h.ridden * Math.PI * (gait === "gallop" ? 0.3 : 0.5)) * 0.8 * PIX);
		const fist = ground + this.shakeNow - TORCH.fist + Math.round(s.saddle ?? 0) - Math.round(h.bob) + sway;
		t.way = h.way;
		t.x = VW / 2 + Math.round((heroX - this.middle) * CELL) + h.way * TORCH.reach;
		t.y = fist - TORCH.wick;
		this.torchArt ??= torchArt();
		const stick = this.layers.hero.next(this.torchArt.stick);
		this.stand(stick, t.x - (stick.texture.width >> 1), t.y + 1, false, 1);
		stick.alpha = t.lit;
	}

	/** The flame shines by itself, so the water and the mist have it too. */
	private burn() {
		const t = this.torch;
		if (!t.lit || !this.torchArt) return;
		const still = this.state.still;
		this.flame.begin();
		const { frames, foot } = this.torchArt.flames[still ? 0 : Math.round(t.blown)];
		const sprite = this.flame.next(frames[still ? 0 : Math.floor(this.time * 11) % frames.length]);
		sprite.scale.set(t.way, 1);
		sprite.position.set(t.x + t.way * -Math.floor(foot) + (t.way < 0 ? 1 : 0), t.y + 1 - sprite.texture.height);
		sprite.alpha = t.lit;
		this.flame.end();
		this.renderer.render({ container: this.flame.box, target: this.targets.lit, clear: false });
	}

	/** Grass at the very front: it leans in the wind and parts before the horse. */
	private meadow(left: number, ground: number, gust: number, heroX: number) {
		const s = this.state;
		const [west, east] = s.village;
		const tint = biomeOf(s.island).grass;
		for (const { x, kind } of this.tufts) {
			const at = Math.round(x * PIX) - left;
			if (at < -px(18) || at > VW) continue;
			const c = x / SIXTHS;
			const paved = c > west - 2 && c < east + 2;
			if (c < s.pier + 22 || (s.rock !== undefined && c > s.rock)) continue;
			// the road through the camp is trodden short, the quay is of stone
			if (paved && (s.paved === false ? kind < 5 || Math.round(x) % 4 === 0 : kind < 6 || Math.round(x) % 3)) continue;
			const season = this.seasonOf(x);
			// flowers want the light of an open glade, and there are none in the snow
			if (kind >= GRASS_KINDS && (paved || season === "winter" || this.thick(at) > 0.35)) continue;
			let art = this.grass.get(season);
			if (!art) this.grass.set(season, (art = grass(season)));
			const near = heroX - c - 1.4;
			const push = Math.abs(near) < 2.6 && this.hero.gait !== "idle" ? -Math.sign(near) * (1 - Math.abs(near) / 2.6) * 3 * PIX : 0;
			const bend = s.still ? 0 : Math.max(-GRASS_LEAN, Math.min(GRASS_LEAN, Math.round((gust * .72 + windAt(this.time, x * PIX, kind) * .32) * SIEGE_CONFIG.wind.grassPixels + push + this.effects.gustAt(x) * PIX)));
			const sprite = this.layers.front.next(art[kind][GRASS_BENDS.indexOf(bend)]);
			// a beast that goes on its belly lies on the grass, not under it
			const pressed = (s.saddle ?? 0) >= px(7) && Math.abs(heroX - c - 1.4) < 5.2 ? px(5) : 0;
			sprite.position.set(at, ground + px(4) - sprite.texture.height + pressed);
			sprite.scale.set(1);
			sprite.tint = tint;
			sprite.alpha = 1;
		}
	}

	/** the cell of the world in the middle of the picture */
	private middle = 0;
	/** How deep in the wood a column of the screen is, 0..1. */
	private thick(x: number, cells?: number) {
		return this.state.day.cave ? 0 : thickAt(x, this.middle, this.columns.stands, this.columns.glades, 1, cells);
	}

	/** Bushes, ferns, stones and fallen trunks behind the road, reeds at the water. */
	private undergrowth(left: number, ground: number, line: number, gust: number) {
		const s = this.state, C = SIEGE_CONFIG, sheets = this.art?.plants;
		if (!sheets) return;
		const [west, east] = s.village;
		const land = (s.shore ?? -99) + 7;
		const island = biomeIndex(s.island), leaf = biomeOf(island).leaf;
		for (const [i, g] of UNDERGROWTH.entries()) {
			const plant = g.shore ? g.plant : groundKin(g.plant, i, island);
			const [u, v, pw, ph] = PLANTS[plant], w = Math.round(pw * PLANT), h = Math.round(ph * PLANT);
			const x = Math.round(g.x * CELL - w / 2) - left;
			if (x > VW + AHEAD) break;
			if (x < -w - AHEAD || g.x < land || (g.x > west - 3 && g.x < east + 3) || (g.shore && g.x < s.pier + 22) || (s.rock !== undefined && g.x > s.rock - 2) || (s.clear !== undefined && !g.shore && s.clear.some((at) => Math.abs(g.x - at) < CLEAR)) || s.gone?.includes(i)) continue;
			const soft = !STIFF.test(plant);
			const bend = s.still || !soft ? 0 : Math.max(-px(2), Math.min(px(2), Math.round((gust * .72 + windAt(this.time, g.x * CELL, g.seed) * .32) * C.wind.bushPixels * (h < px(13) ? 1 : 1.3) + this.effects.gustAt(g.x * SIXTHS) * PIX)));
			const texture = this.baker.get(sheets[this.seasonOf(g.x)], { x: u, y: v, w: pw, h: ph }, w, h, bend, false, 1, 0, g.shore ? C.air.rich.bank : C.air.rich.back);
			if (!texture) continue;
			const sprite = this.layers[g.shore ? "bank" : "back"].next(texture);
			const tint = g.shore ? 0.94 : 0.9 * (1 - C.woods.trees * 0.7 * this.thick(x + w / 2));
			this.stand(sprite, x - (texture.width - w) / 2, (g.shore ? line + 1 : ground + 1) - h, g.flip, tint);
			sprite.tint = times(sprite.tint as number, leaf);
		}
	}
	/** Every tree of the forest layer by its place in it: does it stand, and how much of it is still seen. */
	/** how far he is blinded at the way out of the cave, 0..1 */
	private blind = 0;
	private wood = new Map<number, { w: number; stands: boolean; shown: number }>();
	private woodGlades: readonly Glade[] = [];
	private woodAt = { island: -1, shore: 0 as number | undefined, west: 0 };
	private paledAt = 0;
	/** The trees are judged anew only when the land changes: another island, or a glade the axe has opened. */
	private woodland(glades: readonly Glade[], island: number) {
		const { shore, bounds, width } = this.state, was = this.woodAt;
		// the bound goes out to sea with a ship under way; the trees of the shore stay where they were
		const west = (shore === undefined ? bounds[0] : Math.max(bounds[0], shore + CAMERA_WEST - SHORE_X)) + width / CELL / 2;
		const moved = was.island !== island || was.shore !== shore || was.west !== west;
		if (!moved && this.woodGlades === glades) return;
		if (moved) this.wood.clear();
		this.woodAt = { island, shore, west };
		this.woodGlades = glades;
		for (const [place, tree] of this.wood) tree.stands = treeStands((place + tree.w / 2) / CELL, SIEGE_CONFIG.parallax.wall, place, glades, shore, west);
	}
	private wallTone(leaf: number) {
		const { was, now, t } = this.turn, a = rgb(times(WALL[was], leaf)), b = rgb(times(WALL[now], leaf));
		return a.map((c, i) => c + (b[i] - c) * t);
	}
	private stand(sprite: Sprite, x: number, y: number, flip: boolean, light: number) {
		sprite.rotation = 0;
		sprite.skew.set(0, 0);
		sprite.scale.set(flip ? -1 : 1, 1);
		sprite.position.set(x + (flip ? sprite.texture.width : 0), y);
		sprite.tint = darker(0xffffff, light);
		sprite.alpha = 1;
	}

	private lamps(look: Look, left: number, heroX: number) {
		const C = SIEGE_CONFIG.light, s = this.state;
		const night = C.dayPower + (1 - C.dayPower) * (1 - look.day);
		const list: { lamp: Lamp; far: number }[] = this.mirror.lamps.map((lamp) => ({ lamp, far: Math.abs(lamp.x - VW / 2) })).filter(({ far }) => far < VW / 2 + px(160));
		// the torch comes up as the day goes, not at a switch; its light comes from the flame itself
		const t = this.torch;
		// by a fire of the village the torch adds little: two warm lights on one red cloak would leave no colour of its own
		let beside = 0;
		for (const { lamp } of list) if (lamp.kind === "fire" || lamp.kind === "torch" || lamp.kind === "window") beside = Math.max(beside, 1 - Math.abs(lamp.x - t.x) / px(70));
		if (t.lit > 0) list.push({ lamp: { x: t.x, y: t.y - px(3), kind: "rider", color: [1, 0.72, 0.4], seed: 3, size: 1, power: (1 - 0.68 * Math.max(0, beside)) * t.lit * Math.max(1, (C.dayPower + (1 - C.dayPower) * Math.max(1 - look.day, this.gloom)) / night) }, far: 0 });
		const gold = this.gold;
		if (gold.on && gold.amount > 0) for (const x of gold.on.lit ?? [gold.on.x]) list.push({ lamp: { x: x * CELL - left, y: s.ground * CELL - px(12), kind: "glow", color: [1, 0.8, 0.36], seed: 1, size: 1, power: gold.amount * (0.55 + 0.45 * look.day) }, far: 1 });
		list.sort((a, b) => a.far - b.far);
		const spots = new Float32Array(C.max * 4), colors = new Float32Array(C.max * 4);
		const count = Math.min(C.max, list.length);
		for (let i = 0; i < count; i++) {
			const { lamp } = list[i];
			const kind = C.kinds[lamp.kind];
			// flames waver unevenly, windows and crystals breathe
			const flame = lamp.kind === "fire" || lamp.kind === "blaze" || lamp.kind === "torch" || lamp.kind === "cave" || lamp.kind === "forge" || lamp.kind === "rider";
			const t = this.time * 7.5 + lamp.seed * 1.7;
			// carved stones breathe slowly, from blue to gold and back
			const rune = lamp.kind === "rune";
			const breath = rune ? 0.5 + 0.5 * Math.sin(this.time * 1.6 + lamp.seed) : 0;
			const waver = flame ? flicker(this.time * 11 + lamp.seed) : rune ? breath : 0.5 + 0.28 * Math.sin(t) + 0.22 * Math.sin(t * 2.37 + 1.1);
			const flick = s.still ? 1 : 1 - kind.flicker * waver;
			// a small flame gives a small light
			const size = lamp.kind === "torch" || lamp.kind === "fire" ? Math.max(0.6, Math.min(1.25, 0.55 + lamp.size / px(34))) : 1;
			spots.set([lamp.x, lamp.y, kind.radius * CELL * size * (0.94 + 0.06 * flick), kind.power * flick * (lamp.kind === "crown" ? Math.max(night, 0.8) : night) * (lamp.power ?? 1)], i * 4);
			const warm = s.still ? 0.5 : 0.5 + 0.5 * Math.sin(this.time * 0.45 + lamp.seed * 0.3);
			if (rune) colors.set([0.45 + 0.55 * warm, 0.62 + 0.2 * warm, 1 - 0.58 * warm, kind.halo], i * 4);
			else colors.set([...lamp.color, kind.halo], i * 4);
		}
		this.spots = spots.subarray(0, count * 4);
		this.passes.light.set({ uLamps: spots as never, uColors: colors as never, uCount: count });
		this.near = { uLamps: spots.subarray(0, CAVE_LAMPS * 4) as never, uColors: colors.subarray(0, CAVE_LAMPS * 4) as never, uCount: Math.min(CAVE_LAMPS, count) };
	}
	/** the lamps as they were last laid on the picture: x, y, radius, power */
	private spots = new Float32Array(0);
	/** How much is left of the colours of a raider here: all of them in the light of a flame, hardly any out of it. */
	private unlit(x: number, y: number, dark: number): number {
		const { dark: least, seen } = SIEGE_CONFIG.moonlit.foe;
		let light = 0;
		for (let i = 0; i < this.spots.length; i += 4) {
			const d = Math.hypot(this.spots[i] - x, (this.spots[i + 1] - y) * 1.18) / this.spots[i + 2];
			if (d < 1) light += this.spots[i + 3] * (1 - d) * (1 - d) * (1 + 1.2 * d);
		}
		return 1 - dark * (1 - least) * (1 - Math.min(1, light / seen));
	}
	/** the lamps nearest to the middle of the picture, for the cave */
	private near: Record<string, number | number[]> = {};

	/** The back of the cave, laid where the sky would be. Its planes are the game's own pictures, taken as drawn. */
	private hall(left: number, ground: number) {
		const urls = this.state.cave?.plates;
		if (!urls) return;
		const resources = this.passes.caveBack.mesh.shader!.resources;
		for (const [i, name] of ["uFar", "uMid", "uNear"].entries()) {
			const url = urls[i];
			let plate = this.plates.get(url);
			if (!plate) {
				const source = this.baker.source(url);
				if (!source) return;
				const canvas = document.createElement("canvas");
				canvas.width = source.image.naturalWidth;
				canvas.height = source.image.naturalHeight;
				canvas.getContext("2d")!.drawImage(source.image, 0, 0);
				this.plates.set(url, (plate = textureOf(canvas, true)));
			}
			resources[name] = plate.source;
		}
		this.passes.caveBack.set({ uTime: this.time, uCamera: left, uGround: ground, ...this.near });
		this.renderer.render({ container: this.passes.caveBack.mesh, target: this.targets.sky, clear: true });
	}
	private plates = new Map<string, Texture>();

	/** The scene has been drawn and none of its pictures is missing. */
	get settled() {
		return this.mirror.items.length > 0 && this.baker.pending === 0;
	}
	get stats(): EngineStats {
		return { frame: this.cost, items: this.mirror.items.length, lamps: this.mirror.lamps.length, nodes: this.mirror.count, textures: this.baker.size, phase: this.phase, hero: this.hero, camera: this.camera.x, sound: siegeAudio.stats };
	}

	destroy() {
		if (this.gone) return;
		this.gone = true;
		this.stop();
		this.unhear();
		this.mirror.destroy();
		// give the graphics context back at once: a browser allows only a few of them
		const gl = this.renderer.gl as WebGL2RenderingContext | undefined;
		// shaders let go of the pictures before the pictures go
		for (const pass of Object.values(this.passes)) { pass.mesh.shader?.destroy(); pass.mesh.destroy(); }
		this.world.destroy({ children: true });
		for (const t of Object.values(this.targets)) t.destroy(true);
		this.forestArt?.texture.destroy(true);
		this.ridges.art.texture.destroy(true);
		if (this.torchArt) { this.torchArt.stick.destroy(true); for (const { frames } of this.torchArt.flames) frames.forEach((t, i) => t.destroy(i === frames.length - 1)); }
		this.flame.box.destroy({ children: true });
		this.masks.box.destroy({ children: true });
		this.brushes.destroy();
		for (const t of this.plates.values()) t.destroy(true);
		this.renderer.destroy({ removeView: false });
		this.baker.destroy();
		gl?.getExtension("WEBGL_lose_context")?.loseContext();
	}
}
