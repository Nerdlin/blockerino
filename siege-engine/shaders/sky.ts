import { CELL, DENSITY } from "../config";
import { HEAD } from "./common";

/** The sky and everything too far away to be lit by a lamp: gradient, stars, clouds, the disc, mountains and two rows of forest. */
export const SKY = HEAD + `
uniform sampler2D uMountains;
uniform sampler2D uForest;
uniform vec3 uTop, uMid, uLow, uHaze, uSun, uAmbient;
uniform vec4 uDisc;      // x, y, radius, brightness
uniform float uTime, uStars, uHorizon, uDay;
uniform vec4 uScroll;    // clouds and mountains, hills, far forest, middle forest
uniform vec4 uShore;     // where the far and the middle forest begin, over how much they rise, sea or none
uniform vec3 uWater;
// the island (SIEGE_CONFIG.biomes)
uniform vec4 uCloud;     // more or fewer, height in the sky, how fast they thin out, how long
uniform vec4 uCloudTone; // below, above, how solid, how wet the day is: then there is no disc, only a gap in the clouds
uniform vec3 uGlow;      // the red glow round the disc of an evil day; how many small clouds go by before the far land
uniform vec4 uAir;       // haze on mountains, hills, far forest, middle forest
uniform vec4 uLift;      // mountains up, hills up, far forest down, middle forest down
uniform vec4 uGrove;     // colour of the far forests and how much of it
uniform float uShade;    // their brightness
uniform sampler2D uColumns; // for every column of the screen: above, how open the far and the middle forest are; below, the closed wood as its near and its far plane see it
uniform vec4 uWall;      // its colour, and how far it has drifted

// how many pixels of the sheet of the far forest make one of the grid
const float WOOD = ${(DENSITY.forest / CELL).toFixed(6)};
vec4 strip(sampler2D t, float x, float y, float base, float row, float dense) {
	// a picture of two rows, each standing on "base"
	vec2 size = vec2(textureSize(t, 0));
	float high = size.y * 0.5, v = floor((y - base) * dense + high);
	if (v < 0.0) return vec4(0.0);
	return texture(t, vec2(fract((floor(x * dense) + 0.5) / size.x), (min(v, high - 1.0) + 0.5 + row * high) / size.y));
}
// a far forest goes down to the shore: nothing before "edge", then the trees climb out of the ground, raggedly
vec4 wood(float u, vec2 p, float base, float row, float edge) {
	float f = clamp((p.x - edge) / uShore.z, 0.0, 1.0);
	if (f <= 0.0) return vec4(0.0);
	// before a glade the trees get lower and lower too, and let the far land through
	vec4 open = texture(uColumns, vec2((p.x + 0.5) / SIZE.x, 0.25));
	f *= 1.0 - (row > 0.5 ? open.b : open.g);
	f = clamp(f + (noise(vec2(u / PIX * 0.075, row * 9.0)) - 0.5) * 2.6 * f * (1.0 - f), 0.0, 1.0);
	return strip(uForest, u, p.y - floor((1.0 - f) * 100.0 * PIX), base, row, WOOD);
}
/**
 * One plane of the deep wood behind the trees of the road: trunks that stand close and crowns that run into one another, all in a few
 * flat tones. Every tree is there or not by the wood at its own trunk, and its top stands clear against the sky.
 * wide: from trunk to trunk; row: which land of uColumns it goes by. Gives the light on the leaves and whether anything is there.
 */
vec2 stand(vec2 p, float drift, float wide, float seed, float row) {
	vec2 u = vec2(p.x + drift, p.y) / PIX;
	float horizon = uHorizon / PIX, cell = floor(u.x / wide), light = 0.0, there = 0.0;
	// bitten into, but never far out: a leaf that hangs in the sky by itself is no leaf
	float ragged = max(-1.6, (noise(u / 3.4 + seed) - 0.5) * 5.0 + (noise(u / 9.0 + seed * 3.0) - 0.5) * 8.0) + (hash(floor(u) + seed) - 0.5) * 0.8;
	for (float k = -1.0; k <= 1.0; k += 1.0) {
		float id = cell + k, r1 = hash(vec2(id, seed)), r2 = hash(vec2(id, seed + 3.0)), r3 = hash(vec2(id, seed + 7.0));
		float x = (id + 0.25 + 0.5 * r1) * wide;
		vec4 land = texture(uColumns, vec2((x * PIX - drift + 0.5) / SIZE.x, 0.75));
		float grown = smoothstep(0.12 + 0.3 * r3, 0.5 + 0.3 * r3, row > 0.5 ? land.g : land.r);
		if (grown <= 0.0) continue;
		// a round crown over a smaller one to its side
		float big = wide * (0.62 + 0.24 * r2), top = horizon - (108.0 - 34.0 * r3) * (0.55 + 0.45 * grown);
		vec2 q = vec2(u.x - x, u.y - top - big), w = vec2(u.x - x - (r1 - 0.5) * wide * 0.9, u.y - top - big * 1.75);
		float d = min(length(q * vec2(1.0, 1.12)) - big, length(w * vec2(0.9, 1.25)) - big * 0.78) + ragged;
		if (d < 0.0) { there = 1.0; light = max(light, 0.58 - 0.5 * q.y / big - 0.2 * q.x / big + ragged * 0.035); }
		else if (there < 0.5 && u.y > top + big && abs(u.x - x - floor(sin(u.y * 0.05 + r1 * 6.0) * 1.5)) < 1.3 + 1.5 * r2) { there = 1.0; light = max(light, 0.16); }
	}
	return vec2(floor(clamp(light, 0.0, 1.0) * 4.0) / 4.0, there);
}
// the forest takes the colour of the island and keeps its own light and shade
vec3 grove(vec3 c) {
	const vec3 LUM = vec3(0.3, 0.55, 0.15);
	return mix(c, uGrove.rgb * (dot(c, LUM) / max(0.05, dot(uGrove.rgb, LUM))), uGrove.a) * uShade;
}
/** The open sea off the end of the island, out to a horizon a little above the waterline. */
vec3 openSea(vec2 p, float horizon) {
	// four cells and a half from the horizon down to the waterline
	float t = clamp((p.y - horizon) / (27.0 * PIX), 0.0, 1.0);
	vec3 far = mix(mix(uLow, uHaze, 0.5), uWater, 0.2);
	// the near water is almost what the reflection below is made of, so the two meet unseen
	vec3 c = mix(far, mix(uWater, uLow, 0.14), sqrt(t));
	float row = floor((p.y - horizon) * 0.5);
	float x = p.x + floor(mix(uScroll.y, uScroll.w, t)) + floor(uTime * (1.0 + row * 0.38) * PIX);
	float seed = hash(vec2(floor(x / floor(5.0 + row)), row * 7.0));
	c = mix(c, mix(uLow, uSun, 0.35), step(0.86, seed) * max(0.0, sin(uTime * (0.6 + seed) + seed * 80.0)) * 0.7);
	// the path of the sun or the moon on the water
	float path = 1.0 - clamp(abs(p.x - uDisc.x) / ((6.0 + t * 26.0) * PIX), 0.0, 1.0);
	c += uSun * uDisc.w * path * step(0.55, hash(vec2(floor((p.x + floor(uTime * 4.0 + row * 5.0)) / 4.0), row))) * 0.3;
	if (p.y < horizon + 1.0) c = mix(far, uLow, 0.6);
	return c;
}
/**
 * A row of clouds as a painter lays them: a flat foot, heaps of round tops over it, the light on the crowns and a cool belly.
 * row: height in the sky (0 top, 1 horizon), size, how fast it drifts.
 */
vec3 clouds(vec3 c, vec2 p, vec3 row, vec3 bright, vec3 shade, float h, float seed, float more) {
	// measured in sixths of a cell, drawn on the pixels of the grid: the edges are as fine as it is
	float horizon = uHorizon / PIX;
	float room = 118.0 * row.y / max(0.4, uCloud.w), x = (p.x + floor(uScroll.x * (0.6 + row.z) + uTime * (0.7 + 1.5 * row.z) * PIX)) / PIX;
	float cell = floor(x / room), light = -1.0, there = 0.0;
	for (float k = -1.0; k <= 1.0; k += 1.0) {
		float id = cell + k, own = hash(vec2(id, seed));
		// as a day grows cloudier or clearer a cloud comes and goes by degrees
		float here = clamp((0.62 + uCloud.x * 2.2 + more - own) / 0.1, 0.0, 1.0);
		if (here <= 0.0) continue;
		float foot = floor(horizon * (row.x + 0.17 * (hash(vec2(id, seed + 1.0)) - 0.5)) + 14.0 * row.y);
		float half_ = room * (0.34 + 0.34 * hash(vec2(id, seed + 2.0))), from = (id + 0.5 + 0.4 * (own - 0.3)) * room;
		vec2 q = vec2(x - from, p.y / PIX - foot);
		if (abs(q.x) > half_ + 12.0 || q.y > 7.0 || q.y < -34.0 * row.y) continue;
		// the heaps: great in the middle, small towards the ends, and ragged tatters under the foot
		float step_ = 8.0 * row.y, at_ = floor(q.x / step_);
		for (float i = -2.0; i <= 2.0; i += 1.0) {
			float n = at_ + i, r1 = hash(vec2(n + id * 57.0, seed + 5.0)), r2 = hash(vec2(n * 1.7 + id * 31.0, seed + 9.0));
			float mid = (n + 0.5 + 0.5 * (r1 - 0.5)) * step_, big = max(0.0, 1.0 - pow(abs(mid) / half_, 1.8));
			if (big <= 0.0) continue;
			float r = step_ * (0.45 + 0.85 * r2) * (0.45 + 0.75 * big), up = step_ * big * (0.25 + 0.95 * r1);
			vec2 e = vec2(q.x - mid, q.y + up);
			float far = length(e);
			// the flat foot cuts them, but for a few tatters
			float low = 1.5 + 2.5 * step(0.6, r1) * row.y - floor(3.4 * row.y * noise(vec2(x / (4.5 * row.y), id * 7.0 + seed)));
			if (far < r && q.y < low) there = max(there, here), light = max(light, 0.5 - 0.62 * e.y / r - 0.34 * e.x / r - 0.5 * smoothstep(-0.55 * step_, 1.5, q.y));
		}
	}
	if (light < -0.5) return c;
	vec3 body = mix(shade, bright, light > 0.62 ? 1.0 : light > 0.26 ? 0.66 : light > -0.05 ? 0.34 : 0.1);
	// the sun and the moon shine through what goes before them: a puff smaller than the disc leaves no ring round itself
	if (distance(p + 0.5, uDisc.xy) < uDisc.z) there *= 1.0 - 0.62 * uDisc.w;
	return mix(c, body, there * min(0.94, (0.62 + 0.12 * uDay) * uCloudTone.z) * (1.0 - 0.45 * smoothstep(0.55, 0.95, h)));
}
void main() {
	vec2 p = pixel();
	float h = clamp(p.y / uHorizon, 0.0, 1.0);
	// every row of the sky is of one colour
	vec3 c = h < 0.55 ? mix(uTop, uMid, h / 0.55) : mix(uMid, uLow, (h - 0.55) / 0.45);

	float s = hash(p + floor(uScroll.x * 0.2));
	float twinkle = 0.55 + 0.45 * sin(uTime * (1.0 + s * 900.0 - floor(s * 900.0)) + s * 90.0);
	c += vec3(0.85, 0.9, 1.0) * step(0.99835, s) * twinkle * uStars * (1.0 - h) * 1.5;

	// the sun or the moon behind thin air: a pale disc in a few flat rings of light
	float d = distance(p + 0.5, uDisc.xy);
	float halo = pow(max(0.0, 1.0 - d / (uDisc.z * 7.5)), 2.0);
	c += uSun * (0.26 * halo + 0.07 * step(d, uDisc.z * 1.9)) * uDisc.w;
	if (uGlow.x > 0.0) c = mix(c, uSun * vec3(0.95, 0.72, 0.78), 0.72 * uGlow.x * uDisc.w * pow(max(0.0, 1.0 - d / (uDisc.z * 6.0)), 1.5));
	if (d < uDisc.z) {
		// two seas on the moon, drawn with a hard edge
		float spot = step(0.56, noise(p / PIX * 0.17 + 4.0));
		c = mix(c, uSun * (uDay > 0.3 ? 1.04 : 1.0 - 0.13 * spot), uDisc.w);
	}

	// three rows of clouds: the far ones small and low, the near ones great and slow to pass
	vec3 bright = mix(uLow, vec3(1.0), 0.5 * uDay) * (1.02 + 0.02 * uDay) * uCloudTone.y;
	vec3 shade = mix(mix(uMid, uTop, 0.25), uHaze, 0.45 + 0.35 * (1.0 - uDay)) * uCloudTone.x;
	c = clouds(c, p, vec3(0.62 + 0.10 * uCloud.y, 0.9, 0.55), bright, shade, h, 3.0, 0.0);
	c = clouds(c, p, vec3(0.34 + 0.10 * uCloud.y, 1.5, 0.95), bright, shade, h, 11.0, 0.0);
	c = clouds(c, p, vec3(0.02 + 0.10 * uCloud.y, 2.3, 1.5), bright, shade, h, 23.0, 0.0);
	// a wet day has no sun to look at: where it would be the clouds are torn, one ragged bright gap in flat steps
	if (uCloudTone.w > 0.0) {
		vec2 g = (p - uDisc.xy) / PIX;
		g.x += floor(uTime * 0.6);
		float torn = length((p - uDisc.xy) / (uDisc.z * vec2(4.6, 1.7))) + (noise(g / vec2(13.0, 5.0) + 2.0) - 0.5) * 1.1 + (noise(floor(g) / vec2(5.0, 2.4) + 9.0) - 0.5) * 0.45;
		float lets = torn < 0.42 ? 0.85 : torn < 0.62 ? 0.55 : torn < 0.86 ? 0.24 : 0.0;
		c = mix(c, mix(uLow, vec3(1.0), 0.45 * uDay) * mix(vec3(1.0), uSun / max(0.2, max(uSun.r, max(uSun.g, uSun.b))), 0.35) * (0.72 + 0.42 * uDay), lets * uCloudTone.w);
	}

	vec3 dim = uAmbient;
	vec4 m = strip(uMountains, p.x + uScroll.x * 2.0, p.y, uHorizon + 4.0 * PIX - uLift.x, 0.0, 1.0);
	// the haze gathers at the foot of the far land, so each plane stands clear of the one behind
	float foot = smoothstep(uHorizon - 70.0 * PIX, uHorizon, p.y) * 0.24;
	// by night dark rock is lost against a dark sky: it takes more of the air
	vec2 air = mix(max(uAir.xy, vec2(0.74, 0.56)), uAir.xy, uDay);
	c = mix(c, mix(m.rgb * dim, uHaze, floor((air.x + foot) * 28.0 + 0.5) / 28.0), m.a);
	if (uGlow.y > 0.0 && h > 0.3 && h < 0.75) c = clouds(c, p, vec3(0.52, 0.62, 0.8), bright, shade, h, 41.0, uGlow.y);
	m = strip(uMountains, p.x + uScroll.y + 400.0, p.y, uHorizon + 12.0 * PIX - uLift.y, 1.0, 1.0);
	c = mix(c, mix(m.rgb * dim, uHaze, floor((air.y + foot) * 28.0 + 0.5) / 28.0), m.a);
	float sea = 0.0;
	if (uShore.w > 0.5 && p.y >= uHorizon - floor(5.0 * PIX) && p.x < uShore.x + uShore.z + floor(noise(vec2(p.y / PIX * 0.6, 3.0)) * 24.0 * PIX)) {
		c = openSea(p, uHorizon - floor(5.0 * PIX));
		sea = 1.0;
	}
	m = wood(p.x + uScroll.z, p, uHorizon + 8.0 * PIX + uLift.z, 0.0, uShore.x);
	// Pull only the distant canopy towards grey. Keep clearings transparent.
	vec3 canopy = grove(m.rgb);
	canopy = mix(canopy, vec3(dot(canopy, vec3(0.3, 0.55, 0.15))), 0.28);
	c = mix(c, mix(canopy * dim, uHaze, mix(uAir.z, 1.0, 0.16)), m.a);
	// mist lies between the rows
	float mist = smoothstep(uHorizon - 46.0 * PIX, uHorizon + 6.0 * PIX, p.y) * (0.45 + 0.4 * fbm(vec2(((p.x + uScroll.z) / PIX + uTime * 3.0) * 0.02, p.y / PIX * 0.05)));
	c = mix(c, uHaze * 1.08, mist * 0.55 * (1.0 - 0.65 * sea));
	m = wood(p.x + uScroll.w + 627.0, p, uHorizon + 16.0 * PIX + uLift.w, 1.0, uShore.y);
	c = mix(c, mix(grove(m.rgb) * dim, uHaze, uAir.w), m.a);
	if (p.x > uShore.y && p.y < uHorizon + 4.0 * PIX) {
		// two planes of closed wood, mist at the foot of each
		float low = smoothstep(uHorizon - 62.0 * PIX, uHorizon, p.y);
		vec2 t = stand(p, uWall.w * 0.78, 30.0, 5.0, 1.0);
		c = mix(c, mix(uWall.rgb * (0.78 + 0.32 * t.x) * dim, uHaze, 0.51 + 0.30 * low), t.y);
		c = mix(c, uHaze, 0.22 * low * texture(uColumns, vec2((p.x + 0.5) / SIZE.x, 0.75)).r);
		t = stand(p, uWall.w, 33.0, 17.0, 0.0);
		c = mix(c, mix(uWall.rgb * (0.62 + 0.72 * t.x) * dim, uHaze, 0.17 + 0.35 * low), t.y);
	}
	finalColor = vec4(c, 1.0);
}`;
