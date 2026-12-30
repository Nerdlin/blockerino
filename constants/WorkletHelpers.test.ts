import { transformSync } from "@babel/core";
import fs from "fs";
import path from "path";

// The React compiler moves a small function that captures nothing out of its component, as `_temp`. When that function was
// written inside a worklet, the UI thread of a phone is left with a reference it cannot call: "Object is not a function",
// and the app closes. The browser has one thread and hides it, so the compiled code of every worklet is looked at here.
const root = path.join(__dirname, "..");

function sources(dir: string): string[] {
	return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
		const file = path.join(dir, entry.name);
		if (entry.isDirectory()) return sources(file);
		return /\.tsx?$/.test(entry.name) && !entry.name.includes(".test.") ? [file] : [];
	});
}

function liftedHelpers(code: string): string[] {
	const worklets = [...code.matchAll(/code:\s*("(?:[^"\\]|\\.)*")/g)].map((match) => JSON.parse(match[1]) as string);
	return worklets.filter((worklet) => /\b_temp\d*\b/.test(/const\{([^}]*)\}=this\.__closure/.exec(worklet)?.[1] ?? ""));
}

function compile(source: string, file: string): string {
	return transformSync(source, {
		filename: path.join(root, file),
		cwd: root,
		caller: { name: "metro", platform: "android", isDev: false, engine: "hermes" } as never,
	})!.code!;
}

describe("worklets", () => {
	it("notices a helper that is lifted out of a worklet", () => {
		const broken = `
			import { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
			import { View } from "react-native";
			export function Broken() {
				const x = useSharedValue(0);
				const style = useAnimatedStyle(() => { const step = (to) => withTiming(to); return { opacity: x.value > 0 ? step(1) : step(0) }; });
				return <View style={style} />;
			}`;
		expect(liftedHelpers(compile(broken, "components/game/GameHud.tsx"))).toHaveLength(1);
	});

	it("call no function the UI thread does not have", () => {
		const animated = ["app", "components", "hooks", "constants"].flatMap(sources)
			.map((file) => [file, fs.readFileSync(path.join(root, file), "utf8")] as const)
			.filter(([, source]) => /worklet|useAnimated|useDerivedValue/.test(source));
		expect(animated.length).toBeGreaterThan(50);
		expect(animated.filter(([file, source]) => liftedHelpers(compile(source, file)).length > 0).map(([file]) => file)).toEqual([]);
	}, 120000);
});
