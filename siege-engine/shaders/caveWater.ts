import { HEAD } from "./common";
import { CAVE_LAMPS } from "./caveBack";

/**
 * The black water under the ledge: the hall upside down, stretched so that deep down the vault shows, and nearly lost
 * in the dark; long broken columns of colour under whatever glows or burns, and short pale dashes drifting both ways.
 * It holds still when the time does.
 */
export const CAVE_WATER = HEAD + `
uniform sampler2D uScene;
uniform float uTime, uLine, uBottom, uCamera;
uniform vec4 uLamps[${CAVE_LAMPS}];
uniform vec4 uColors[${CAVE_LAMPS}];
uniform float uCount;

// only what is bright enough leaves a column in the water
vec3 bright(float hx, float hy) {
	vec3 s = atHi(uScene, vec2(hx, max(0.0, floor(hy)))).rgb;
	return s * smoothstep(0.30, 0.85, max(s.r, max(s.g, s.b)));
}

void main() {
	vec2 hp = hiPixel();
	vec2 p = floor(hp / RES);
	if (p.y < uLine) { finalColor = vec4(atHi(uScene, hp).rgb, 1.0); return; }
	float k = p.y - uLine;
	float depth = clamp(k / max(1.0, uBottom - uLine), 0.0, 1.0);
	// patterns in sixths of a cell
	float x = (p.x + uCamera) / PIX, down = k / PIX;
	float row = down / (1.0 + depth * 1.5);
	float wave = sin(row * 0.92 - uTime * 1.1 + x * 0.015) + 0.5 * sin(row * 2.3 + uTime * 0.7 - x * 0.041);
	float shift = floor((0.5 + 2.6 * depth) * PIX * wave + 0.5);
	float hk = hp.y - uLine * RES;
	float hup = floor(hk * 1.4 + hk * down * 0.022 + 1.0);
	float hsx = clamp(hp.x + shift * RES, 0.0, HIRES.x - 1.0);
	vec3 mirror = atHi(uScene, vec2(hsx, max(0.0, uLine * RES - hup))).rgb;
	vec3 deep = mix(vec3(0.030, 0.014, 0.055), vec3(0.012, 0.006, 0.026), depth);
	vec3 c = mix(mirror, deep, mix(0.28, 0.74, depth));

	// columns of colour, torn across by the ripples
	float hcx = clamp(hp.x + shift * 2.0 * RES, 0.0, HIRES.x - 1.0);
	vec3 column = max(max(bright(hcx, (uLine - 26.0 * PIX) * RES), bright(hcx, (uLine - 54.0 * PIX) * RES)), max(bright(hcx, (uLine - 88.0 * PIX) * RES), bright(hcx, (uLine - 128.0 * PIX) * RES)));
	float torn = 0.22 + 0.78 * step(0.46, noise(vec2(x * 0.05, row * 0.9 - uTime * 1.5)));
	float tall = max(column.r, max(column.g, column.b));
	if (tall > 0.0) c += column * ((tall * torn * (0.62 - 0.34 * depth)) / tall);

	// the light of the lamps lies on the water too
	vec3 glow = vec3(0.0);
	int count = int(uCount);
	for (int i = 0; i < ${CAVE_LAMPS}; i++) {
		if (i >= count) break;
		vec4 l = uLamps[i];
		float wide = (3.0 + 9.0 * depth) * PIX + l.z * 0.11;
		float dx = (p.x + shift * 2.0 - l.x) / wide;
		float broken = 0.45 + 0.55 * step(0.42, noise(vec2(floor(k * 0.5) * 1.35 - uTime * 1.4, floor(l.x / 12.0))));
		glow += mix(uColors[i].rgb, vec3(0.78, 0.07, 0.36), 0.22) * l.w * exp(-dx * dx) * broken * (1.0 - 0.7 * depth);
	}
	float most = max(max(glow.r, glow.g), glow.b);
	if (most > 0.0) c += glow * ((min(most, 1.2) * 0.27) / most);

	// dashes: one row in three, each drifting its own way
	float r = floor(k / 4.0);
	float seed = hash(vec2(r, 17.0));
	float len = 4.0 + floor((depth * 8.0 + seed * 3.0) * PIX);
	float run = p.x + uCamera + floor(uTime * (2.0 + 5.0 * seed) * PIX) * (seed > 0.5 ? 1.0 : -1.0) + floor(seed * 331.0);
	float cell = floor(run / len);
	float chance = hash(vec2(cell, r));
	float twinkle = 0.55 + 0.45 * sin(uTime * (0.7 + chance * 1.6) + chance * 40.0);
	if (mod(k, 4.0) == 1.0 && chance > 0.86 && mod(run, len) < len - 1.0) c += (vec3(0.26, 0.23, 0.38) * twinkle + (glow + column) * 0.35) * (0.55 + 0.45 * depth);

	// where the water laps the foot of the ledge
	if (k < 2.0) c += vec3(0.17, 0.03, 0.11) * step(0.5, noise(vec2(x * 0.12 + sin(uTime * 0.6), uTime * 0.4 + k)));
	finalColor = vec4(c, 1.0);
}`;
