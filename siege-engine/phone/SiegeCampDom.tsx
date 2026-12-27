"use dom";

// The Siege on a phone: the very scene of the web, running in a WebView, drawn by siege-engine. PhoneCamp.tsx holds it.
// This page keeps nothing: what it shows comes from the app, and what it changes goes back to the app.

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFonts } from "expo-font";
import { createStore, Provider } from "jotai";
import type { DOMProps } from "expo/dom";
import CampScene from "@/components/CampScene";
import { effectsProfileSetting } from "@/constants/EffectsProfile";
import { languageAtom, type Language } from "@/constants/Localization";
import { holdCamp } from "@/constants/CampTime";
import { flushScene, stayAtom, type CampStay } from "@/constants/CampStay";
import { crestSetting } from "@/constants/Crest";
import { buttonsSetting } from "@/constants/SiegeButtons";
import { voiceSetting } from "@/constants/SiegeVoice";
import { siegeAudio } from "../audio";
import { createGuestSync, type FrontLink } from "./bridge";
import { buildShop, isPaid, type ShopData, type ShopMethod } from "./shop";

export type DomScene = Omit<React.ComponentProps<typeof CampScene>, "shop">;
export type DomEnv = { language: Language; quiet: boolean; folk: string; /** loudness of the effects and of the music, 0 when they are off */ sfx: number; music: number; /** square buttons instead of the clean screen */ buttons: boolean; /** the herald speaks */ voice: boolean; /** the coat of arms (constants/Crest.ts) */ crest: string; /** the app is in front: nothing sounds behind another one */ awake: boolean };
export type DomCall = (kind: string, arg?: unknown) => Promise<unknown>;

type Props = {
	scene: DomScene; shop: ShopData | null; link: FrontLink; env: DomEnv;
	/** where the rider and the hour were left */ stay: CampStay | null;
	/** the page has said hello: this one is only here to send everything once more */ heard: boolean;
	/** a new number asks the page to tell everything it still has to itself (pending.ts, createFarewell) */ flush: number;
	/** the app is in the background, or the scene is scrolled away: nothing is drawn, nothing is held */
	paused: boolean;
	call: DomCall; dom?: DOMProps;
};

// no selection, no menu under a long press, no zoom, no rubber band, and the dark of the night before the first picture
const CSS = `
html,body,#root{margin:0;padding:0;overflow:hidden;background:#141727;overscroll-behavior:none}
*{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;touch-action:none}
`;

type EngineCanvas = HTMLCanvasElement & { siege?: { start(): void; stop(): void; stats: { items: number } } };

export default function SiegeCampDom({ scene, shop: data, link, stay, flush, env, paused, call }: Props) {
	const calls = useRef(call);
	calls.current = call;
	const [store] = useState(() => createStore());
	const [sync] = useState(() => {
		store.set(languageAtom, env.language);
		effectsProfileSetting.set(env.quiet ? "light" : "full");
		buttonsSetting.set(env.buttons);
		voiceSetting.set(env.voice);
		crestSetting.set(env.crest);
		void AsyncStorage.setItem("CAMP_FOLK_LOOK", env.folk).catch(() => undefined);
		store.set(stayAtom, stay);
		store.sub(stayAtom, () => void calls.current("stay", store.get(stayAtom)));
		return createGuestSync(store, (message) => void calls.current("front", message), link);
	});
	useLayoutEffect(() => sync.adopt(link), [sync, link]);
	useLayoutEffect(() => {
		store.set(languageAtom, env.language);
		effectsProfileSetting.set(env.quiet ? "light" : "full");
		buttonsSetting.set(env.buttons);
		voiceSetting.set(env.voice);
		crestSetting.set(env.crest);
	}, [store, env.language, env.quiet, env.buttons, env.voice, env.crest]);

	// What the app sends while a page is still loading goes nowhere. So the first thing it does is to ask for all of it again:
	// without that it went on with an old camp, and the app threw away whatever was done there.
	useEffect(() => void calls.current("hello"), []);

	// the page makes its own sounds, and they follow the switch and the slider of the app
	useLayoutEffect(() => siegeAudio.setVolume(env.sfx), [env.sfx]);
	useLayoutEffect(() => siegeAudio.trust(), []);
	useLayoutEffect(() => siegeAudio.setMusicVolume(env.music), [env.music]);
	useLayoutEffect(() => {
		holdCamp("app", !env.awake);
		if (env.awake) siegeAudio.resume();
		else siegeAudio.suspend();
	}, [env.awake]);
	// while the page has music of its own, the songs of the app keep still
	useEffect(() => siegeAudio.onClaim((on) => void calls.current("music", on)), []);

	const cyrillic = env.language === "ru";
	useFonts({
		Silkscreen: cyrillic ? require("../../assets/fonts/PixelifySans-Ru.ttf") : require("../../assets/fonts/Silkscreen-Regular.ttf"),
		SilkscreenBold: cyrillic ? require("../../assets/fonts/PixelifySans-Ru.ttf") : require("../../assets/fonts/Silkscreen-Bold.ttf"),
	});

	const shop = useMemo(() => data ? buildShop(data, async (method: ShopMethod, arg?: string) => {
		const result = await calls.current("shop", { method, arg });
		// said after the scene has put the answer to use, which it does right away
		if (isPaid(method)) setTimeout(() => void calls.current("settled"), 0);
		return result;
	}) : undefined, [data]);

	// A held button or payment is let go when the app goes away. Both already listen for the window's blur.
	const still = useRef(paused);
	still.current = paused;
	useEffect(() => {
		if (!paused) return;
		window.dispatchEvent(new Event("blur"));
		// the app may never come back
		flushScene();
	}, [paused]);
	useEffect(() => {
		if (!flush) return;
		flushScene();
		// told after everything above: the messages of a page arrive in their order
		void calls.current("flushed", flush);
	}, [flush]);

	// Watching the renderer: ready when it has drawn, failed when it cannot.
	useEffect(() => {
		let over = false;
		const fail = (reason: string) => {
			if (over) return;
			over = true;
			void calls.current("fail", reason);
		};
		const probe = document.createElement("canvas").getContext("webgl2");
		if (!probe) fail("no WebGL2");
		probe?.getExtension("WEBGL_lose_context")?.loseContext();
		const warn = console.warn;
		console.warn = (...args: unknown[]) => {
			warn(...args);
			if (args[0] === "Siege renderer is off:") fail(String(args[1]));
		};
		const lost = () => fail("the graphics context was lost");
		document.addEventListener("webglcontextlost", lost, true);
		// Android says "contextmenu" half a second into a held finger, and react-native-web takes that for the end of the
		// touch: a held button or payment would let go by itself. The window hears it first and nobody else does.
		const menu = (e: Event) => {
			e.preventDefault();
			e.stopImmediatePropagation();
		};
		window.addEventListener("contextmenu", menu, true);
		let ready = false;
		let applied: EngineCanvas | null = null;
		let stopped = false;
		const watch = setInterval(() => {
			const canvas = document.querySelector<EngineCanvas>('[data-testid="siege-canvas"] canvas');
			const engine = canvas?.siege;
			if (!canvas || !engine) return;
			if (canvas !== applied || stopped !== still.current) {
				applied = canvas;
				stopped = still.current;
				if (stopped) engine.stop();
				else engine.start();
			}
			if (!ready && engine.stats.items > 0) {
				ready = true;
				// the art is still arriving in the first pictures
				setTimeout(() => void calls.current("ready"), 250);
			}
		}, 150);
		return () => {
			clearInterval(watch);
			console.warn = warn;
			document.removeEventListener("webglcontextlost", lost, true);
			window.removeEventListener("contextmenu", menu, true);
		};
	}, []);

	return (
		<Provider store={store}>
			<style>{CSS}</style>
			<Guard onError={(reason) => void calls.current("fail", reason)}>
				<CampScene {...scene} shop={shop} />
			</Guard>
		</Provider>
	);
}

class Guard extends React.Component<{ onError: (reason: string) => void; children: React.ReactNode }, { broken: boolean }> {
	state = { broken: false };
	static getDerivedStateFromError() { return { broken: true }; }
	componentDidCatch(error: unknown) { this.props.onError(String(error)); }
	render() { return this.state.broken ? null : this.props.children; }
}
