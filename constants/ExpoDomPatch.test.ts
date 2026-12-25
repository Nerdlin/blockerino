import { readFileSync } from "node:fs";
import { join } from "node:path";

// scripts/patch-expo-dom.js: without it the Siege falls back to its slow old scene in every build installed from a file or a store
const read = (name: string) => readFileSync(join(__dirname, "..", "node_modules", "expo", "src", "dom", name), "utf8");

describe("the patch of Expo's DOM components", () => {
	it("asks at every use whether the page runs inside the app", () => {
		const text = read("marshal.tsx");
		expect(text).toContain("const isDom = () =>");
		expect(text.match(/if \(!isDom\(\)\)/g)).toHaveLength(3);
		expect(text).not.toContain("IS_DOM");
	});

	it("waits for the start values before the first render", () => {
		expect(read("dom-entry.tsx")).toContain("setTimeout(() => registerDOMComponent(AppModule), 4)");
	});

	it("runs after every install", () => {
		expect(JSON.parse(readFileSync(join(__dirname, "..", "package.json"), "utf8")).scripts.postinstall).toContain("patch-expo-dom.js");
	});
});
