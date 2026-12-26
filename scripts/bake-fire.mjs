// The fire that burns on the ground, painted by the brush of the engine (siege-engine/brush.ts) into files for the scene's own
// components: one pixel of the picture is one pixel of the grid. Run: node scripts/bake-fire.mjs
import fs from "node:fs";
import { PNG } from "pngjs";
import { registerHooks } from "node:module";

// the engine leaves the endings of its files out
registerHooks({ resolve: (name, context, next) => next(/^\.\/\w+$/.test(name) ? name + ".ts" : name, context) });
const { ART } = await import("../siege-engine/brush.ts");

for (const [name, id] of [["burn-low", "burn16"], ["burn-high", "burn28"]]) {
	const s = ART[id](), png = new PNG({ width: s.w * s.frames, height: s.h });
	png.data.set(s.data);
	fs.writeFileSync(new URL(`../assets/camp/${name}.png`, import.meta.url), PNG.sync.write(png));
	console.log(name, s.w, s.h, s.frames);
}
