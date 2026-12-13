// Adds a "dragGain" prop to @mgcrea/react-native-dnd: the piece follows the finger times this factor (a number or a
// Reanimated shared value; 1 = exactly under the finger). Idempotent; runs after every install (see package.json).
const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "..", "node_modules", "@mgcrea", "react-native-dnd", "dist");
const js = path.join(dir, "DndProvider.js");
const dts = path.join(dir, "DndProvider.d.ts");
if (!fs.existsSync(js)) process.exit(0);

function patch(file, edits) {
	let text = fs.readFileSync(file, "utf8");
	let changed = false;
	for (const [from, to] of edits) {
		if (text.includes(to)) continue;
		if (!text.includes(from)) {
			console.warn(`patch-dnd: anchor not found in ${path.basename(file)}: ${from.slice(0, 50)}`);
			continue;
		}
		text = text.replace(from, to);
		changed = true;
	}
	if (changed) fs.writeFileSync(file, text);
}

patch(js, [
	["shouldDropWorklet = overlapsRectangle, style, debug, }", "shouldDropWorklet = overlapsRectangle, style, debug, dragGain, }"],
	[
		"activeOffset.x.value = draggableInitialOffset.x.value + translationX;\n            activeOffset.y.value = draggableInitialOffset.y.value + translationY;",
		"const gain = dragGain == null ? 1 : typeof dragGain === \"number\" ? dragGain : dragGain.value;\n            activeOffset.x.value = draggableInitialOffset.x.value + translationX * gain;\n            activeOffset.y.value = draggableInitialOffset.y.value + translationY * gain;",
	],
]);
patch(dts, [["    debug?: boolean;\n};", "    debug?: boolean;\n    dragGain?: number | { value: number };\n};"]]);
