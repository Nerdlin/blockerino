const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Build outputs and agent worktrees at the project root hold gigabytes of files (and whole copies of
// the project). Metro does not need them, and crawling them can exhaust file handles on Windows (EMFILE).
// Anchored to the root so packages in node_modules keep their own dist/ and android/ folders.
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ignored = [".claude", "android", "builds", "desktop", "dist", "dist-e2e", "docs/tiktok", "supabase/.temp"].map(
	(dir) => new RegExp(`^${escapeRegExp(path.join(__dirname, dir))}[\\\\/].*`)
);
// native build output of the local Expo modules (modules/<name>/android/build and .gradle)
ignored.push(new RegExp(`^${escapeRegExp(path.join(__dirname, "modules"))}[\\\\/][^\\\\/]+[\\\\/]android[\\\\/](build|\\.gradle)[\\\\/].*`));
const current = config.resolver.blockList;
config.resolver.blockList = [...(Array.isArray(current) ? current : current ? [current] : []), ...ignored];

// The Siege on a phone is a DOM component (siege-engine/phone). Expo's export (also inside `eas update`) renames the
// page's chunks without renaming what they ask for and stops with "Asset not found: __common-...js", so its bundle is
// kept in one piece. The same goes for `export:embed`, which Gradle and Xcode run: inside an APK the page cannot find a
// chunk at all, and the Siege fell back to its slow old scene. Only for phones: the web export keeps its chunks.
const argv = process.argv;
const webOnly = argv.some((arg, i) => arg === "--platform=web" || ((arg === "-p" || arg === "--platform") && argv[i + 1] === "web"));
if (process.env.EXPO_PUBLIC_SIEGE === "1" && (argv.includes("export") || argv.includes("export:embed")) && !webOnly) process.env.EXPO_NO_BUNDLE_SPLITTING = "1";

// Without the Siege switch the page is not part of the app at all. The `process.env` check in PhoneCamp.tsx cannot do
// this alone: an unset variable is not inlined, so the bundler would still find the page and build it.
const resolve = config.resolver.resolveRequest;

// PixiJS loads these on demand by itself, and the Siege's engine never asks for them (it makes its own WebGLRenderer
// with skipExtensionImports). But code that several on-demand pieces share is put into what the page loads at start: with
// them every visitor downloaded 600 KB of PixiJS with the main menu.
const PIXI_UNUSED = [
	["environment-browser/browserExt.mjs", "./browserAll.mjs"],
	["environment-webworker/webworkerExt.mjs", "./webworkerAll.mjs"],
	["rendering/renderers/autoDetectRenderer.mjs", "./gpu/WebGPURenderer.mjs"],
	["rendering/renderers/autoDetectRenderer.mjs", "./gl/WebGLRenderer.mjs"],
	["rendering/renderers/autoDetectRenderer.mjs", "./canvas/CanvasRenderer.mjs"],
	["scene/text-bitmap/asset/loadBitmapFont.mjs", "../BitmapFont.mjs"],
];
config.resolver.resolveRequest = (context, moduleName, platform) => {
	if (process.env.EXPO_PUBLIC_SIEGE !== "1" && moduleName === "./SiegeCampDom") return { type: "empty" };
	// push and reminders exist only on phones: every caller asks isPushSupported() first
	if (platform === "web" && moduleName === "expo-notifications") return { type: "empty" };
	if (PIXI_UNUSED.some(([from, name]) => name === moduleName && context.originModulePath.replace(/\\/g, "/").endsWith(`/pixi.js/lib/${from}`))) return { type: "empty" };
	return (resolve ?? context.resolveRequest)(context, moduleName, platform);
};

// The bundler writes the value of the switch into the files it keeps in its cache. With one cache for both kinds of build
// a release exported after a Siege build would get the Siege: each kind has a cache of its own.
config.cacheVersion = `${config.cacheVersion ?? ""}-siege-${process.env.EXPO_PUBLIC_SIEGE === "1" ? 1 : 0}-3`;

module.exports = config;
