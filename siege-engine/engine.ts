import "pixi.js/unsafe-eval"; // pages with a strict content policy
import "pixi.js/mesh";
import { Container, GlProgram, Matrix, Mesh, MeshGeometry, RenderTexture, Shader, Sprite, Texture, UniformGroup, WebGLRenderer } from "pixi.js";
import { Baker } from "./baker";
import { LAYERS, SIEGE_CONFIG, type LayerId } from "./config";
import { Mirror, type Lamp, type Shot } from "./mirror";
import { Particles, type Speck } from "./particles";
import { GRASS_BENDS, forests, grass, mountains, veil, type Season } from "./scenery";
import { dawnFrame } from "@/constants/DawnCounter";
import { ATMOSPHERE } from "./shaders/atmosphere";
import { VERTEX } from "./shaders/common";
import { LIGHT } from "./shaders/light";
import { SKY } from "./shaders/sky";
import { WATER } from "./shaders/water";
import { blendLook, cameraTarget, clampCamera, fixedSteps, heroAt, heroStep, lookOf, phaseFor, springStep, windAt, type HeroMotion, type Look, type PhaseId, type Spring } from "./sim";
import type { SiegeWorld } from "./state";

const { width: VW, height: VH, cell: CELL } = SIEGE_CONFIG.view;
const hex = (c: readonly number[]) => (Math.round(Math.min(1, c[0]) * 255) << 16) | (Math.round(Math.min(1, c[1]) * 255) << 8) | Math.round(Math.min(1, c[2]) * 255);

type Uniform = { value: number | Float32Array; type: "f32" | "vec3<f32>" | "vec4<f32>"; size?: number };
const f = (value = 0): Uniform => ({ value, type: "f32" });
const v3 = (): Uniform => ({ value: new Float32Array(3), type: "vec3<f32>" });
const v4 = (size?: number): Uniform => ({ value: new Float32Array(4 * (size ?? 1)), type: "vec4<f32>", ...(size ? { size } : {}) });

/** One full-screen shader drawn into a 480x270 texture (or on the canvas). */
class Pass {
	readonly mesh: Mesh<MeshGeometry, Shader>;
	private group: UniformGroup;
	constructor(name: string, fragment: string, uniforms: Record<string, Uniform>, textures: Record<string, Texture>) {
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

export type EngineStats = { frame: number; items: number; lamps: number; nodes: number; textures: number; phase: PhaseId; hero: HeroMotion; camera: number };

const darker = (c: number, by: number) => (by === 1 ? c : (Math.round((c >> 16) * by) << 16) | (Math.round(((c >> 8) & 255) * by) << 8) | Math.round((c & 255) * by));

export class SiegeEngine {
	private baker = new Baker();
	private mirror: Mirror;
	private particles = new Particles();
	private targets: Record<"sky" | "world" | "lit" | "wet", RenderTexture>;
	private passes: Record<"sky" | "light" | "water" | "air", Pass>;
	private world = new Container();
	private layers: Record<LayerId, Pool>;
	private dust = new Pool();
	private glow = new Pool();
	private front = new Pool();
	private numeral = new Pool();
	private veil = new Sprite();
	private grass = new Map<Season, Texture[][]>();
	private tufts: { x: number; kind: number }[] = [];
	private hero: HeroMotion = heroAt(0);
	private heroWas = 0;
	private camera: Spring = { x: 0, v: 0 };
	private cameraWas = 0;
	private placed = false;
	private time = 0;
	private rest = 0;
	private last = 0;
	private cost = 0;
	private phase: PhaseId = "day";
	private look: Look = lookOf("day");
	private stage = "";
	private stageAge = 0;
	private disc = { y: 60, moon: false };
	private handle = 0;
	private dirty = true;
	private arrivals = -1;
	private gone = false;
	private forest = false;

	static async create(canvas: HTMLCanvasElement, host: HTMLElement, state: SiegeWorld): Promise<SiegeEngine> {
		const renderer = new WebGLRenderer();
		await renderer.init({
			canvas, width: VW, height: VH, resolution: 1, autoDensity: false, antialias: false, roundPixels: true,
			backgroundAlpha: 1, backgroundColor: 0, clearBeforeRender: true, powerPreference: "low-power", preferWebGLVersion: 2, hello: false,
			// no accessibility or pointer layers: the canvas is only a picture, touches go to the page
			skipExtensionImports: true,
		});
		return new SiegeEngine(renderer, host, state);
	}

	private constructor(private renderer: WebGLRenderer, host: HTMLElement, public state: SiegeWorld) {
		this.mirror = new Mirror(host, this.baker);
		const target = () => RenderTexture.create({ width: VW, height: VH, resolution: 1, antialias: false, scaleMode: "nearest" });
		this.targets = { sky: target(), world: target(), lit: target(), wet: target() };
		const L = SIEGE_CONFIG.light;
		this.passes = {
			sky: new Pass("siege-sky", SKY, { uTop: v3(), uMid: v3(), uLow: v3(), uHaze: v3(), uSun: v3(), uAmbient: v3(), uDisc: v4(), uTime: f(), uStars: f(), uHorizon: f(180), uDay: f(1), uScroll: v4() }, { uMountains: mountains(), uForest: Texture.EMPTY }),
			light: new Pass("siege-light", LIGHT, { uAmbient: v3(), uLamps: v4(L.max), uColors: v4(L.max), uCount: f(), uRelief: f(L.relief), uSteps: f(L.steps), uGround: f(), uShadow: f(L.contactShadow) }, { uSky: this.targets.sky, uWorld: this.targets.world }),
			water: new Pass("siege-water", WATER, { uDeep: v3(), uGlint: v3(), uTime: f(), uLine: f(), uBottom: f(VH), uCamera: f(), uWave: v4(), uWave2: v4(), uMix: v4() }, { uScene: this.targets.lit }),
			air: new Pass("siege-atmosphere", ATMOSPHERE, { uHaze: v3(), uTint: v3(), uFog: v4(), uFogMove: v4(), uTime: f(), uCamera: f(), uGround: f(), uLine: f(), uVignette: f(), uBottom: f(VH), uWidth: f(VW) }, { uScene: this.targets.wet }),
		};
		this.layers = Object.fromEntries(LAYERS.map((id) => [id, new Pool()])) as Record<LayerId, Pool>;
		this.veil.texture = veil();
		for (const id of LAYERS) {
			this.world.addChild(this.layers[id].box);
			// the air between the near forest and the village
			if (id === "forest") this.world.addChild(this.veil);
			if (id === "hero") this.world.addChild(this.dust.box);
		}
		let seed = 17;
		const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
		for (let x = 0; x < 640 * CELL; x += 4 + random() * 9) this.tufts.push({ x, kind: Math.floor(random() ** 1.6 * 8) });
	}

	start() {
		if (this.handle || this.gone) return;
		this.last = 0;
		const turn = (now: number) => {
			this.handle = requestAnimationFrame(turn);
			const elapsed = this.last ? (now - this.last) / 1000 : SIEGE_CONFIG.loop.step;
			// a fast screen gains nothing from more than about 72 pictures a second
			if (elapsed < 1 / 78) return;
			this.last = now;
			const from = performance.now();
			this.tick(elapsed);
			this.cost += (performance.now() - from - this.cost) * 0.05;
		};
		this.handle = requestAnimationFrame(turn);
	}
	stop() {
		cancelAnimationFrame(this.handle);
		this.handle = 0;
	}
	/** The scene was laid out again (another scale): read every size afresh. */
	relayout() {
		this.mirror.reset();
		this.dirty = true;
	}
	update(state: SiegeWorld) {
		this.state = state;
		this.dirty = true;
	}

	private tick(elapsed: number) {
		const s = this.state;
		this.trees();
		if (s.still) {
			this.hero = { ...heroAt(s.hero.value), way: this.hero.way, face: this.hero.way };
			const moved = Math.abs(this.hero.x - this.heroWas) > 0.02;
			if (!moved && !this.dirty && !this.mirror.changed && this.baker.arrivals === this.arrivals) return;
			this.heroWas = this.hero.x;
			this.age(0);
			this.phase = phaseFor({ ...s.day, age: this.stageAge });
			this.look = lookOf(this.phase);
			this.settleDisc(99);
			this.camera = { x: this.aim(), v: 0 };
			this.cameraWas = this.camera.x;
			this.draw(1);
			return;
		}
		const { steps, rest } = fixedSteps(this.rest, elapsed);
		this.rest = rest;
		for (let i = 0; i < steps; i++) this.step(SIEGE_CONFIG.loop.step);
		this.draw(rest / SIEGE_CONFIG.loop.step);
	}

	private age(dt: number) {
		if (this.stage !== this.state.day.stage) {
			this.stage = this.state.day.stage;
			this.stageAge = 0;
		} else this.stageAge += dt;
	}
	private aim() {
		const s = this.state;
		const at = s.watch ? s.watch.value : s.offset !== undefined ? this.hero.x + s.offset : cameraTarget(this.hero);
		return clampCamera(at, s.width / CELL, s.bounds[0], s.bounds[1]);
	}

	private step(dt: number) {
		const s = this.state, C = SIEGE_CONFIG;
		this.time += dt;
		this.age(dt);
		if (!this.placed) {
			this.hero = heroAt(s.hero.value);
			this.camera = { x: this.aim(), v: 0 };
			this.phase = phaseFor({ ...s.day, age: this.stageAge });
			this.look = lookOf(this.phase);
			this.placed = true;
			this.settleDisc(99);
		}
		this.heroWas = this.hero.x;
		if (this.hero.gait === "idle" && this.mirror.facing) this.hero.way = this.mirror.facing;
		this.hero = heroStep(this.hero, s.hero.value, dt);
		if (Math.abs(this.hero.x - this.heroWas) > 3) this.heroWas = this.hero.x;
		this.cameraWas = this.camera.x;
		const aim = this.aim();
		if (Math.abs(aim - this.camera.x) > 45) {
			this.camera = { x: aim, v: 0 };
			this.cameraWas = aim;
		} else this.camera = springStep(this.camera, aim, C.camera.stiffness, C.camera.damping, dt);
		const lo = s.bounds[0] + s.width / CELL / 2, hi = s.bounds[1] - s.width / CELL / 2;
		if (lo < hi) this.camera.x = Math.max(lo, Math.min(hi, this.camera.x));

		this.phase = phaseFor({ ...s.day, age: this.stageAge });
		this.look = blendLook(this.look, lookOf(this.phase), Math.min(1, C.phaseSpeed * dt * 2));
		this.settleDisc(dt);
		const left = this.camera.x * CELL - VW / 2;
		this.particles.step({
			dt, time: this.time, left, width: VW, ground: s.ground * CELL, day: this.look.day, dark: this.look.day < 0.3, season: s.season, weather: s.weather,
			wind: windAt(this.time, left), cave: !!s.day.cave,
			fires: this.mirror.lamps.filter((l) => l.kind === "fire" || l.kind === "torch" || l.kind === "forge" || l.kind === "blast" || l.kind === "cave")
				.map((l) => ({ x: l.x + this.drawnLeft, y: l.y - 3, rate: l.kind === "blast" ? 6 : l.kind === "torch" ? 0.5 : 1 })),
			hoof: s.watch ? undefined : { x: this.hero.x * CELL, speed: Math.abs(this.hero.v) * (Math.abs(this.hero.v) > 60 ? 0 : 1) },
		});
	}
	private drawnLeft = 0;

	/** The sun sets behind the mountains before the moon comes up. */
	private settleDisc(dt: number) {
		const horizon = this.state.ground * CELL - 4;
		const moon = this.phase === "night" || this.phase === "blood";
		const high = { dawn: 0.62, day: 0.27, dusk: 0.7, night: 0.25, blood: 0.3, cave: 0 }[this.phase] * horizon;
		if (dt > 1) { this.disc = { y: high, moon }; return; }
		const under = horizon + 6;
		const target = this.disc.moon === moon ? high : under;
		const way = Math.sign(target - this.disc.y) * Math.min(Math.abs(target - this.disc.y), 62 * dt);
		this.disc.y += way;
		if (this.disc.moon !== moon && this.disc.y > under - 1) this.disc.moon = moon;
	}

	/** The far forest is stamped from the game's own trees as soon as they load. */
	private trees() {
		if (this.forest) return;
		const pine = this.baker.source(this.art.pine), oak = this.baker.source(this.art.oak);
		if (!pine || !oak) return;
		this.forest = true;
		this.passes.sky.mesh.shader!.resources.uForest = forests(pine.image, oak.image).source;
		this.dirty = true;
	}
	art = { pine: "", oak: "" };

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
		const gust = (s.weather === "clear" ? 1 : C.wind.stormBoost) * C.wind.strength;
		const shot: Shot = {
			k: this.scale, camera: left, top: 0, time: this.time, still: s.still, gust,
			hero: { ...this.hero, x: heroX }, ruleX: s.hero.value, moonlit: !s.day.cave && look.day < C.moonlit.below, forestShift: Math.round((middle - 320) * CELL * (1 - 0.74)), width: VW, height: VH,
		};
		this.mirror.collect(shot);

		// 1. the sky and the far land
		const par = C.parallax;
		const horizon = ground - 4;
		if (!s.day.cave) {
			this.passes.sky.set({
				uTop: look.top, uMid: look.mid, uLow: look.low, uHaze: look.haze, uSun: look.sun, uAmbient: look.ambient, uTime: this.time, uStars: look.stars, uHorizon: horizon, uDay: look.day,
				uDisc: [VW / 2 - s.width * 0.18, this.disc.y, this.disc.moon ? 11 : 13, 1],
				uScroll: [Math.floor(left * par.clouds), Math.floor(left * par.hills), Math.floor(left * par.farForest), Math.floor(left * par.midForest)],
			});
			this.renderer.render({ container: this.passes.sky.mesh, target: this.targets.sky, clear: true });
		} else this.renderer.render({ container: this.empty, target: this.targets.sky, clear: true, clearColor: [look.top[0], look.top[1], look.top[2], 1] });

		// 2. the world, unlit, layer by layer
		for (const id of LAYERS) this.layers[id].begin();
		for (const item of this.mirror.items) {
			const sprite = this.layers[LAYERS[item.layer]].next(item.texture ?? Texture.WHITE);
			const w = sprite.texture.width, h = sprite.texture.height;
			if (item.tilt) {
				const m = item.tilt;
				sprite.setFromMatrix(this.matrix.set(m[0], m[1], m[2], m[3], Math.round(m[4]), Math.round(m[5])));
			} else {
				sprite.rotation = 0;
				sprite.skew.set(0, 0);
				sprite.scale.set((item.flip ? -1 : 1) * (item.w / w), item.h / h);
				sprite.position.set(item.flip ? item.x + item.w : item.x, item.y);
			}
			sprite.tint = s.day.cave ? item.tint : darker(item.tint, C.depth[LAYERS[item.layer]]);
			sprite.alpha = item.alpha;
		}
		if (!s.day.cave) this.meadow(left, ground, gust, heroX);
		for (const id of LAYERS) this.layers[id].end();
		this.veil.visible = !s.day.cave;
		this.veil.position.set(0, ground - 112);
		this.veil.scale.set(VW / 4, 1);
		this.veil.tint = hex(look.haze);
		this.veil.alpha = Math.min(0.85, C.fog.veil + 0.1 * look.fog);
		const air = this.particles.air;
		this.specks(this.dust, s.still ? [] : air.dust, left);
		this.renderer.render({ container: this.world, target: this.targets.world, clear: true, clearColor: [0, 0, 0, 0] });

		// 3. night and lamps
		this.lamps(look, left);
		this.passes.light.set({ uAmbient: look.ambient, uGround: ground });
		this.renderer.render({ container: this.passes.light.mesh, target: this.targets.lit, clear: true });
		this.specks(this.glow, s.still ? [] : air.glow, left);
		this.renderer.render({ container: this.glow.box, target: this.targets.lit, clear: false });

		this.morning();

		// 4. the water repeats everything above the line
		const W = C.water;
		this.passes.water.set({
			uDeep: look.water, uGlint: [0, 1, 2].map((i) => look.low[i] * 0.55 + look.sun[i] * 0.45), uTime: this.time, uLine: line, uBottom: s.height, uCamera: left,
			uWave: [W.amplitude, W.amplitudeDepth, W.rowFrequency, W.speed], uWave2: [W.secondFrequency, W.secondSpeed, W.squash, W.foam], uMix: [W.mixNear, W.mixFar, W.glints, W.glintDensity],
		});
		this.renderer.render({ container: this.passes.water.mesh, target: this.targets.wet, clear: true });
		this.specks(this.front, s.still ? [] : air.front, left);
		this.renderer.render({ container: this.front.box, target: this.targets.wet, clear: false });

		// 5. fog and one colour for everything, onto the canvas
		const F = C.fog;
		this.passes.air.set({
			uHaze: look.haze, uTint: look.tint, uFog: [F.ground, F.water, F.groundHeight, F.waterHeight], uFogMove: [F.speed, F.scale, F.steps, look.fog * (s.weather === "clear" ? 1 : 1.3)],
			uTime: this.time, uCamera: left, uGround: ground, uLine: line, uVignette: F.vignette, uBottom: s.height, uWidth: s.width,
		});
		this.renderer.render({ container: this.passes.air.mesh, clear: true });
	}
	private empty = new Container();
	private matrix = new Matrix();
	/** CSS pixels to virtual pixels */
	scale = 1;

	/** The number of the day shines by itself over the camp, so the water and the mist have it too. */
	private morning() {
		const s = this.state, C = SIEGE_CONFIG.dawn;
		if (!s.dawn) return;
		const { alpha, dots } = dawnFrame(s.dawn, s.still ? 0 : Math.max(0, Date.now() - s.dawn.start), Math.min(VW, s.width) * C.room, s.still);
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

	private specks(pool: Pool, list: Speck[], left: number) {
		pool.begin();
		for (const p of list) {
			const x = Math.round(p.x - left);
			if (p.alpha <= 0.02 || x < -4 || x > VW + 4) continue;
			const sprite = pool.next(Texture.WHITE);
			sprite.position.set(x, Math.round(p.y));
			sprite.scale.set(p.w / Texture.WHITE.width, p.h / Texture.WHITE.height);
			sprite.tint = p.color;
			sprite.alpha = p.alpha;
		}
		pool.end();
	}

	/** Grass at the very front: it leans in the wind and parts before the horse. */
	private meadow(left: number, ground: number, gust: number, heroX: number) {
		const s = this.state;
		let art = this.grass.get(s.season);
		if (!art) this.grass.set(s.season, (art = grass(s.season)));
		const [west, east] = s.village;
		for (const { x, kind } of this.tufts) {
			const at = Math.round(x) - left;
			if (at < -18 || at > VW) continue;
			const c = x / CELL;
			const paved = c > west - 2 && c < east + 2;
			if (c > s.pier - 17 && c < s.pier + 22) continue;
			if (paved && (kind < 6 || Math.round(x) % 3)) continue;
			const near = heroX - c - 1.4;
			const push = Math.abs(near) < 2.6 && this.hero.gait !== "idle" ? -Math.sign(near) * 2 : 0;
			const bend = s.still ? 0 : Math.max(-2, Math.min(2, Math.round(windAt(this.time, x, kind) * SIEGE_CONFIG.wind.grassPixels * gust * 0.8 + push)));
			const sprite = this.layers.front.next(art[kind][GRASS_BENDS.indexOf(bend)]);
			sprite.position.set(at, ground - 10);
			sprite.scale.set(1);
			sprite.tint = 0xffffff;
			sprite.alpha = 1;
		}
	}

	private lamps(look: Look, left: number) {
		const C = SIEGE_CONFIG.light, s = this.state;
		const night = C.dayPower + (1 - C.dayPower) * (1 - look.day);
		const list: { lamp: Lamp; far: number }[] = this.mirror.lamps.map((lamp) => ({ lamp, far: Math.abs(lamp.x - VW / 2) })).filter(({ far }) => far < VW / 2 + 160);
		if (!s.day.cave && !s.watch && look.day < 0.5) list.push({ lamp: { x: this.hero.x * CELL - left, y: s.ground * CELL - 17, kind: "rider", color: [1, 0.8, 0.52], seed: 3, size: 1 }, far: 0 });
		list.sort((a, b) => a.far - b.far);
		const spots = new Float32Array(C.max * 4), colors = new Float32Array(C.max * 4);
		const count = Math.min(C.max, list.length);
		for (let i = 0; i < count; i++) {
			const { lamp } = list[i];
			const kind = C.kinds[lamp.kind];
			const t = this.time * 7.5 + lamp.seed * 1.7;
			const flick = s.still ? 1 : 1 - kind.flicker * (0.5 + 0.28 * Math.sin(t) + 0.22 * Math.sin(t * 2.37 + 1.1));
			// a small flame gives a small light
			const size = lamp.kind === "torch" || lamp.kind === "fire" ? Math.max(0.6, Math.min(1.25, 0.55 + lamp.size / 34)) : 1;
			spots.set([lamp.x, lamp.y, kind.radius * CELL * size * (0.96 + 0.04 * flick), kind.power * flick * night], i * 4);
			colors.set([...lamp.color, kind.halo], i * 4);
		}
		this.passes.light.set({ uLamps: spots as never, uColors: colors as never, uCount: count });
	}

	get stats(): EngineStats {
		return { frame: this.cost, items: this.mirror.items.length, lamps: this.mirror.lamps.length, nodes: this.mirror.count, textures: this.baker.size, phase: this.phase, hero: this.hero, camera: this.camera.x };
	}

	destroy() {
		if (this.gone) return;
		this.gone = true;
		this.stop();
		this.mirror.destroy();
		// give the graphics context back at once: a browser allows only a few of them
		const gl = this.renderer.gl as WebGL2RenderingContext | undefined;
		// shaders let go of the pictures before the pictures go
		for (const pass of Object.values(this.passes)) { pass.mesh.shader?.destroy(); pass.mesh.destroy(); }
		this.world.destroy({ children: true });
		for (const t of Object.values(this.targets)) t.destroy(true);
		this.renderer.destroy({ removeView: false });
		this.baker.destroy();
		gl?.getExtension("WEBGL_lose_context")?.loseContext();
	}
}
