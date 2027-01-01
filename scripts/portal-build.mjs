// The web game for a portal that serves it from a folder of its own, inside a frame: node scripts/portal-build.mjs itch|crazygames
// Makes builds/portals/<name>/ and a zip of it with index.html at the top. Signing in, chats and links outwards are off (constants/Portal.ts).
import { execFileSync, execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const name = process.argv[2];
if (!["itch", "crazygames"].includes(name)) throw new Error("itch or crazygames?");
const out = path.join("builds", "portals", name);
fs.rmSync(out, { recursive: true, force: true });
execSync(`npx expo export -p web --output-dir ${out} --clear`, { stdio: "inherit", env: { ...process.env, EXPO_PUBLIC_PORTAL: name, EXPO_PUBLIC_SIEGE: "" } });

for (const entry of fs.readdirSync(out)) if (!["index.html", "_expo", "assets", "fonts", "favicon.ico"].includes(entry)) fs.rmSync(path.join(out, entry), { recursive: true });
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

// the Siege is not in this build: its parts are never opened
for (const file of walk(path.join(out, "_expo"))) if (/(SiegeParts|engine)-[0-9a-f]+\.js$/.test(file)) fs.rmSync(file);
// addresses from the root of the site become addresses beside the page
let code = "", loaders = 0;
for (const file of walk(out).filter((f) => /\.(js|html|css)$/.test(f))) {
	let text = fs.readFileSync(file, "utf8").replace(/(["'`(])\/(_expo|assets|fonts|favicon)/g, "$1./$2").replace(/<link[^>]*rel="manifest"[^>]*>/g, "");
	// the later parts of the code are asked for from the root of the site as well (fetchThenEval.web of expo)
	text = text.replace(/(\w+)\.src=(\w+),(\w+)&&0!==\1\.src\.indexOf\(window\.location\.origin/, (whole, script, address) => {
		loaders++;
		return whole.replace(`.src=${address}`, `.src=new URL(${address}.replace(/^(https?:\\/\\/[^\\/]+)?\\//,""),document.baseURI).href`);
	});
	fs.writeFileSync(file, text);
	code += text;
}
if (loaders !== 1) throw new Error(`loaders of the later parts: ${loaders}`);
// pictures and sounds nobody in the remaining code names
for (const file of walk(path.join(out, "assets"))) if (!code.includes(path.basename(file))) fs.rmSync(file);

const files = walk(out), size = files.reduce((sum, f) => sum + fs.statSync(f).size, 0);
const zip = path.resolve("builds", "portals", `blockerino-${name}.zip`);
fs.rmSync(zip, { force: true });
// the tar of Windows makes zips, the one of Git does not
execFileSync(process.platform === "win32" ? "C:/Windows/System32/tar.exe" : "bsdtar", ["-a", "-c", "-f", zip, ...fs.readdirSync(out)], { cwd: out });
console.log(`${name}: ${files.length} files, ${(size / 1e6).toFixed(1)} MB, zip ${(fs.statSync(zip).size / 1e6).toFixed(1)} MB`);
