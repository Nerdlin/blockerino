// The Siege's page on a phone (siege-engine/phone) is an Expo DOM component. Expo decides once, while the page's code loads,
// whether it runs inside an app. On Android the start values arrive a moment after the page starts, and a page read from
// the APK loads faster than that: it then took itself for a browser tab, never answered the app, and the app gave up on it.
// Patched: the page waits for the start values, and the question is asked at every use. Idempotent; runs after every install.
const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "..", "node_modules", "expo", "src", "dom");

function patch(name, edits) {
	const file = path.join(dir, name);
	if (!fs.existsSync(file)) return;
	const text = fs.readFileSync(file, "utf8");
	let next = text;
	for (const [from, to] of edits) {
		if (next.includes(to)) continue;
		if (!next.includes(from)) {
			console.warn(`patch-expo-dom: anchor not found in ${name}: ${from.slice(0, 50)}`);
			continue;
		}
		next = next.split(from).join(to);
	}
	if (next !== text) fs.writeFileSync(file, next);
}

patch("marshal.tsx", [
	["const IS_DOM =\n", "const isDom = () =>\n"],
	["if (!IS_DOM)", "if (!isDom())"],
]);
patch("dom-entry.tsx", [
	[
		"export function registerDOMComponent(AppModule: any) {\n",
		"export function registerDOMComponent(AppModule: any) {\n  // patch-expo-dom: the app's values are still on their way\n  if (typeof window.$$EXPO_INITIAL_PROPS === 'undefined' || typeof (window as any).ReactNativeWebView === 'undefined') {\n    setTimeout(() => registerDOMComponent(AppModule), 4);\n    return;\n  }\n",
	],
]);
