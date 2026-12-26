import { Rectangle, Texture } from "pixi.js";
import { textureOf } from "./baker";
import { ART, LOOPS, type ArtId } from "./brush";

/** pictures a second of a strip that goes round */
const LOOP_FPS = 11;

/** The strips of the brush as textures. One is painted the first time it is asked for; `warm` paints the rest ahead of need. */
export class Brushes {
	private made = new Map<ArtId, Texture[]>();
	private waiting = Object.keys(ART) as ArtId[];

	private strip(id: ArtId): Texture[] {
		let frames = this.made.get(id);
		if (frames) return frames;
		const s = ART[id](), canvas = document.createElement("canvas");
		canvas.width = s.w * s.frames;
		canvas.height = s.h;
		canvas.getContext("2d")!.putImageData(new ImageData(s.data as Uint8ClampedArray<ArrayBuffer>, canvas.width, canvas.height), 0, 0);
		const { source } = textureOf(canvas);
		frames = Array.from({ length: s.frames }, (_, i) => new Texture({ source, frame: new Rectangle(i * s.w, 0, s.w, s.h) }));
		this.made.set(id, frames);
		return frames;
	}
	/** The picture of a thing that has lived `age` of its `life` seconds. */
	at(id: ArtId, age: number, life: number): Texture {
		const frames = this.strip(id);
		return frames[LOOPS.has(id) ? Math.floor(Math.max(0, age) * LOOP_FPS) % frames.length : Math.min(frames.length - 1, Math.max(0, Math.floor((age / life) * frames.length)))];
	}
	/** Paints one more strip, a few milliseconds of work: called while nothing burns yet. */
	warm() {
		const id = this.waiting.pop();
		if (id) this.strip(id);
	}
	destroy() {
		for (const frames of this.made.values()) for (const [i, t] of frames.entries()) t.destroy(i === frames.length - 1);
		this.made.clear();
	}
}
/** Flames, smoke and thrown earth stand on the place they are given; everything else has its middle there. */
export const stands = (id: ArtId) => /^(lick|burn|scuff|wisp|soot)/.test(id);
