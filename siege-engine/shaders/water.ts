import { HEAD } from "./common";

/** Everything above the waterline again, upside down, row by row shifted by the waves. */
export const WATER = HEAD + `
uniform sampler2D uScene;
uniform vec3 uDeep, uGlint;
uniform float uTime, uLine, uBottom, uCamera;
uniform float uShore;  // the column where the land meets the water: open sea to the left of it
uniform vec4 uWave;    // amplitude at the bank, growth, frequency of rows, speed
uniform vec4 uWave2;   // second frequency, second speed, squash, foam
uniform vec4 uMix;     // lost at the bank, lost at the bottom, brightness of glints, density of glints

void main() {
	vec2 p = pixel();
	if (p.y < uLine) { finalColor = vec4(at(uScene, p).rgb, 1.0); return; }
	float k = p.y - uLine;
	float depth = clamp(k / max(1.0, uBottom - uLine), 0.0, 1.0);
	float x = p.x + uCamera;
	// far rows are close together, near rows are wide apart
	float row = k / (1.0 + depth * 1.6);
	float wave = sin(row * uWave.z - uTime * uWave.w + x * 0.011) + 0.5 * sin(row * uWave2.x + uTime * uWave2.y - x * 0.023);
	float shift = floor((uWave.x + uWave.y * depth) * wave + 0.5);
	float up = floor(k * uWave2.z + 0.6 * sin(uTime * 1.1 + row * 0.9) + 1.0);
	vec2 q = vec2(clamp(p.x + shift, 0.0, SIZE.x - 1.0), max(0.0, uLine - up));
	vec3 mirror = at(uScene, q).rgb;
	float lost = mix(uMix.x, uMix.y, depth);
	vec3 c = mix(mirror, uDeep, stepped(lost, 12.0, p));
	c *= 1.0 - 0.28 * depth;

	// glints: short dashes that light up where the picture above is bright
	float len = 5.0 + floor(depth * 9.0);
	float r = floor(k * 0.5);
	vec2 cell = vec2(floor((x + shift * 2.0 + hash(vec2(r, 3.0)) * 40.0) / len), r);
	float seed = hash(cell);
	float lit = max(max(mirror.r, mirror.g), mirror.b);
	float flash = step(1.0 - uMix.w, seed) * max(0.0, sin(uTime * (0.8 + seed * 1.7) + seed * 60.0)) * step(0.5, fract(k * 0.5));
	c += mix(uGlint, mirror, 0.6) * flash * uMix.z * (0.35 + lit * 1.5);

	// a broken bright line where the water touches the bank
	if (k < 2.0 && p.x >= uShore) c += uGlint * uWave2.w * step(0.45, noise(vec2(x * 0.14 + sin(uTime * 0.7), uTime * 0.5 + k)));
	finalColor = vec4(c, 1.0);
}`;
