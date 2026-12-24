import { HEAD } from "./common";
import { CAVE_LAMPS } from "./caveBack";

/**
 * The black water under the ledge: the hall upside down and nearly lost in it, a soft column of colour straight below
 * every glowing thing, and short pale dashes drifting both ways. It holds still when the time does.
 */
export const CAVE_WATER = HEAD + `
uniform sampler2D uScene;
uniform float uTime, uLine, uBottom, uCamera;
uniform vec4 uLamps[${CAVE_LAMPS}];
uniform vec4 uColors[${CAVE_LAMPS}];
uniform float uCount;

void main() {
	vec2 p = pixel();
	if (p.y < uLine) { finalColor = vec4(at(uScene, p).rgb, 1.0); return; }
	float k = p.y - uLine;
	float depth = clamp(k / max(1.0, uBottom - uLine), 0.0, 1.0);
	float x = p.x + uCamera;
	float row = k / (1.0 + depth * 1.5);
	float wave = sin(row * 0.92 - uTime * 1.1 + x * 0.015) + 0.5 * sin(row * 2.3 + uTime * 0.7 - x * 0.041);
	float shift = floor((0.5 + 2.6 * depth) * wave + 0.5);
	float up = floor(k * 1.5 + 1.0);
	vec3 mirror = at(uScene, vec2(clamp(p.x + shift, 0.0, SIZE.x - 1.0), max(0.0, uLine - up))).rgb;
	vec3 c = mix(mirror, vec3(0.020, 0.009, 0.033), stepped(mix(0.30, 0.82, depth), 12.0, p));

	// the light of the cores lies on the water, broken by the ripples
	vec3 glow = vec3(0.0);
	int count = int(uCount);
	for (int i = 0; i < ${CAVE_LAMPS}; i++) {
		if (i >= count) break;
		vec4 l = uLamps[i];
		float wide = 3.0 + l.z * 0.11 + 9.0 * depth;
		float dx = (p.x + shift * 2.0 - l.x) / wide;
		float broken = 0.45 + 0.55 * step(0.42, noise(vec2(floor(k * 0.5) * 0.9 - uTime * 1.4, floor(l.x / 9.0))));
		glow += mix(uColors[i].rgb, vec3(0.78, 0.07, 0.36), 0.55) * l.w * exp(-dx * dx) * broken * (1.0 - 0.7 * depth);
	}
	float most = max(max(glow.r, glow.g), glow.b);
	if (most > 0.0) c += glow * (stepped(min(most, 1.2) * 0.30, 16.0, p) / most);

	// dashes: one row in three, each drifting its own way
	float r = floor(k / 3.0);
	float seed = hash(vec2(r, 17.0));
	float len = 3.0 + floor(depth * 8.0 + seed * 3.0);
	float run = x + floor(uTime * (2.0 + 5.0 * seed)) * (seed > 0.5 ? 1.0 : -1.0) + floor(seed * 331.0);
	float cell = floor(run / len);
	float chance = hash(vec2(cell, r));
	float twinkle = 0.55 + 0.45 * sin(uTime * (0.7 + chance * 1.6) + chance * 40.0);
	if (mod(k, 3.0) == 1.0 && chance > 0.84 && mod(run, len) < len - 1.0) c += (vec3(0.30, 0.27, 0.40) * twinkle + glow * 0.45) * (0.55 + 0.45 * depth);

	// where the water laps the foot of the ledge
	if (k < 2.0) c += vec3(0.17, 0.03, 0.11) * step(0.5, noise(vec2(x * 0.12 + sin(uTime * 0.6), uTime * 0.4 + k)));
	finalColor = vec4(c, 1.0);
}`;
