import React, { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { Image, PixelRatio, View, type ImageSourcePropType } from "react-native";
import { FOREST_ART } from "@/components/camp/Wood";
import { RES, SIEGE_CONFIG } from "./config";
import { curtain as raiseCurtain } from "./fx";
import type { SiegeEngine } from "./engine";
import type { SiegeStageProps } from "./SiegeStage";

export type { SiegeStageProps };

// behind the switch as a whole: a build without the Siege does not carry its synthesizer
const audio = process.env.EXPO_PUBLIC_SIEGE === "1" ? (require("./audio") as typeof import("./audio")).siegeAudio : null;

// The WebGL window of the Siege. The scene's components live on inside it, laid out but never painted: they are the game,
// the canvas over them is the picture. If WebGL is missing or fails, the scene goes back to drawing itself.

let supported: boolean | undefined;
let failed = false;
const listeners = new Set<() => void>();
function giveUp(reason: unknown) {
	console.warn("Siege renderer is off:", reason);
	failed = true;
	listeners.forEach((listener) => listener());
}
function available(): boolean {
	if (failed || typeof document === "undefined") return false;
	if (supported === undefined) {
		try {
			const gl = document.createElement("canvas").getContext("webgl2");
			supported = !!gl;
			gl?.getExtension("WEBGL_lose_context")?.loseContext();
		} catch {
			supported = false;
		}
	}
	return supported;
}
export function useSiegeEngine(wanted: boolean): boolean {
	const ready = useSyncExternalStore((listener) => {
		listeners.add(listener);
		return () => listeners.delete(listener);
	}, () => wanted && available(), () => false);
	return ready;
}

const uri = (source: ImageSourcePropType) => Image.resolveAssetSource?.(source as number)?.uri ?? (source as { uri?: string }).uri ?? "";

export function SiegeStage({ hubHidden = false, width, height, zoom, scale, world, children }: SiegeStageProps) {
	const host = useRef<View>(null);
	const frame = useRef<View>(null);
	const engine = useRef<SiegeEngine | null>(null);
	// One gate for native visibility, hub tabs and browser intersection. Stopping
	// the engine releases only world effects. The music seat below stays mounted.
	const covered = useRef(hubHidden);
	const seen = useRef(true);
	useLayoutEffect(() => {
		covered.current = hubHidden;
		if (hubHidden) engine.current?.stop();
		else if (seen.current) engine.current?.start();
	}, [hubHidden]);
	const latest = useRef({ world, scale });
	latest.current = { world, scale };

	useEffect(() => {
		let live = true;
		let made: SiegeEngine | undefined;
		// the world comes out of the dark as a whole, not tree by tree while its pictures arrive
		let curtain: ReturnType<typeof setInterval> | undefined;
		// a canvas of its own for every engine: a released context cannot be used again
		const canvas = document.createElement("canvas");
		canvas.width = SIEGE_CONFIG.view.width * RES;
		canvas.height = SIEGE_CONFIG.view.height * RES;
		canvas.setAttribute("aria-hidden", "true");
		canvas.style.cssText = "display:block;width:100%;height:100%;image-rendering:pixelated;pointer-events:none;opacity:0;transition:opacity .35s";
		(frame.current as unknown as HTMLElement).appendChild(canvas);
		const lost = (e: Event) => {
			e.preventDefault();
			if (live) giveUp("the graphics context was lost");
		};
		canvas.addEventListener("webglcontextlost", lost);
		import("./engine")
			.then(({ SiegeEngine }) => (live ? SiegeEngine.create(canvas, host.current as unknown as HTMLElement, latest.current.world) : undefined))
			.then((ready) => {
				if (!ready) return;
				if (!live) return ready.destroy();
				made = ready;
				ready.art = {
					far: { spring: uri(require("../assets/camp/forest-far-spring.png")), summer: uri(require("../assets/camp/forest-far-summer.png")), autumn: uri(require("../assets/camp/forest-far-autumn.png")), winter: uri(require("../assets/camp/forest-far-winter.png")) },
					plants: { spring: uri(FOREST_ART.spring), summer: uri(FOREST_ART.summer), autumn: uri(FOREST_ART.autumn), winter: uri(FOREST_ART.winter) },
				};
				ready.scale = SIEGE_CONFIG.view.cell / latest.current.scale;
				ready.update(latest.current.world);
				engine.current = ready;
				// for the console and the browser checks: document.querySelector("canvas").siege.stats
				Object.assign(canvas, { siege: ready });
				if (seen.current && !covered.current) ready.start();
				const since = Date.now();
				curtain = setInterval(() => {
					if (!ready.settled && Date.now() - since < 2500) return;
					clearInterval(curtain);
					canvas.style.opacity = "1";
					raiseCurtain(true);
				}, 50);
			})
			.catch((error) => live && giveUp(error));
		// a scene scrolled out of sight costs nothing
		const watcher = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => {
			seen.current = entry.isIntersecting;
			if (seen.current && !covered.current) made?.start();
			else made?.stop();
		});
		watcher?.observe(canvas);
		return () => {
			live = false;
			raiseCurtain(false);
			clearInterval(curtain);
			watcher?.disconnect();
			canvas.removeEventListener("webglcontextlost", lost);
			made?.destroy();
			engine.current = null;
			canvas.remove();
		};
	}, []);

	// The music belongs to the open scene, not to its picture: it plays on while the scene is scrolled away or still loading.
	const heard = !!world.sound;
	useEffect(() => {
		if (!heard) return;
		const seat = {};
		audio?.stay(seat, () => {
			if (!covered.current) return;
			const { day, season, lost } = latest.current.world;
			return { stage: day.stage, blood: day.blood || !!day.wrath, night: day.dark ? 1 : 0,
				season, cave: !!day.cave, chase: 0, lost: !!lost };
		});
		return () => audio?.depart(seat);
	}, [heard]);

	useLayoutEffect(() => {
		const e = engine.current;
		if (!e) return;
		e.scale = SIEGE_CONFIG.view.cell / scale;
		e.relayout();
	}, [scale, width, height]);
	useLayoutEffect(() => {
		engine.current?.update(world);
	});

	const dpr = PixelRatio.get();
	const w = (SIEGE_CONFIG.view.width * zoom) / dpr, h = (SIEGE_CONFIG.view.height * zoom) / dpr;
	return (
		<View style={{ width, height, overflow: "hidden", backgroundColor: "#141727" }}>
			<View ref={host} pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width, height, overflow: "hidden" }, { visibility: "hidden", contain: "strict" } as object]}>
				{children}
			</View>
			{/* the picture uses a 360px grid height with adaptive width; the window shows its middle, moved by whole screen pixels */}
			<View ref={frame} pointerEvents="none" testID="siege-canvas" style={{ position: "absolute", left: Math.round(((width - w) / 2) * dpr) / dpr, top: 0, width: w, height: h }} />
		</View>
	);
}
