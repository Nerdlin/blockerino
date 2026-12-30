import { HEAD } from "./common";

/**
 * The reflection combines short row slips with broader wind-driven swells.
 * Bright dashes stay one pixel high.
 */
export const WATER = HEAD + `
uniform sampler2D uScene;
uniform sampler2D uColumns; // for every column of the screen: how deep in the wood it is
uniform vec3 uDeep, uGlint;
uniform float uTime, uLine, uBottom, uCamera;
uniform float uShore;  // the column where the land meets the water: open sea to the left of it
uniform vec4 uMirror;  // share of the rows out of place, how often a row changes, squash, darker at the bottom
uniform vec4 uDash;    // share of the places taken, brightness, how often they change, pixels a second
uniform vec4 uMix;     // lost at the bank, lost at the bottom, length of a dash at the bank, at the bottom
uniform vec4 uTorch;   // the column of the rider's torch and how brightly it burns; red mist and signed wind

void main() {
	vec2 hp = hiPixel();
	vec2 p = floor(hp / RES);
	if (p.y < uLine) { finalColor = vec4(atHi(uScene, hp).rgb, 1.0); return; }
	float k = p.y - uLine;
	float depth = clamp(k / max(1.0, uBottom - uLine), 0.0, 1.0);

	// each row waits for its own moment, so the slips never run down the picture as a wave
	float beat = floor(uTime * uMirror.y * (0.6 + 0.8 * hash(vec2(k, 1.0))) + hash(vec2(k, 2.0)) * 9.0);
	float shift = step(1.0 - uMirror.x * (0.7 + 0.6 * depth), hash(vec2(k, beat))) * sign(hash(vec2(beat, k + 31.0)) - 0.5);
	// Long swells cross several rows. One scene sample, including in rain.
	float swell = sin(k * .32 - uTime * 2.1 + (p.x + uCamera) * .012);
	shift += floor(.5 + swell * uTorch.w * (0.6 + 1.6 * depth) * (1.0 + .45 * step(p.x, uShore)));
	// where the water is deeper than the sky is high the picture turns back, or its first row would run down in smears
	float hk = hp.y - uLine * RES;
	vec2 hq = vec2(clamp(hp.x + shift * RES, 0.0, HIRES.x - 1.0), clamp(abs(uLine * RES - floor(hk * uMirror.z) - 1.0), 0.0, HIRES.y - 1.0));
	vec3 mirror = atHi(uScene, hq).rgb;
	// no sky gets down to the water under the roof of the wood
	float roof = texture(uColumns, vec2((p.x + 0.5) / SIZE.x, 0.25)).r;
	vec3 c = mix(mirror, uDeep * (1.0 - 0.4 * roof), mix(uMix.x, min(.95, uMix.y + .12), depth * (.7 + .3 * depth)));
	c *= 1.0 - uMirror.w * depth;

	// the ripples: every row is cut into places, and a few of them hold a dash for a while
	float room = floor(mix(9.0, 25.0, depth) * PIX);
	float along = p.x + uCamera + floor(hash(vec2(k, 3.0)) * 80.0) + floor(uTime * uDash.w * (hash(vec2(k, 4.0)) * 2.0 - 1.0));
	float place = floor(along / room), in_ = along - place * room;
	float own = hash(vec2(place, k * 1.7 + 5.0));
	float clock = uTime * uDash.z * (0.6 + 0.8 * own) + own * 10.0;
	float life = fract(clock), luck = hash(vec2(place + floor(clock) * 7.0, k + 11.0));
	float len = floor(mix(uMix.z, uMix.w, depth) * (0.55 + 0.9 * hash(vec2(k, place + floor(clock) * 3.0))) + 0.5);
	float from = floor(own * max(1.0, room - len));
	// it comes up from its middle and shrinks back into it
	float open = min(1.0, min(life, 1.0 - life) * 7.0);
	float half_ = max(0.5, len * 0.5 * floor(open * 3.0 + 0.99) / 3.0);
	float inside = step(abs(in_ - from - len * 0.5 + 0.5), half_ - 0.01);
	float taken = step(1.0 - uDash.x * (k < 4.0 * PIX ? 1.5 : 0.85 + 0.4 * depth), luck);
	float lit = max(max(mirror.r, mirror.g), mirror.b);
	c = mix(c, max(uGlint * (1.0 - 0.5 * roof), mirror * 1.15), inside * taken * (1.0 + .22 * swell * abs(uTorch.w)) * uDash.y * (0.55 + 0.45 * lit) * (own > 0.6 ? 1.0 : 0.72));

	// flat shreds of red mist creep over the water while the moon is red or a portal is avenged
	if (uTorch.z > 0.01) {
		float drift = (p.x + uCamera + floor(uTime * 2.5 * PIX)) / PIX, down = k / PIX;
		float shred = fbm(vec2(drift * 0.017, down * 0.085 - uTime * 0.02)) * 0.72 + noise(vec2(drift * 0.05 + 9.0, down * 0.34)) * 0.28;
		float lies = smoothstep(0.50, 0.66, shred);
		c = mix(c, vec3(0.60, 0.17, 0.27) * (0.62 + 0.38 * lit), lies * 0.7 * uTorch.z);
	}

	// the torch lies on the water as a broken warm path: short dashes that sway and go out, wider and weaker further down
	if (uTorch.y > 0.0) {
		float beat2 = floor(uTime * 7.0 * (0.6 + 0.8 * hash(vec2(k, 8.0))) + hash(vec2(k, 9.0)) * 5.0);
		float sway = floor((hash(vec2(k, beat2)) - 0.5) * (3.0 + 9.0 * depth) * PIX + 0.5);
		float wide = 1.0 + floor(hash(vec2(beat2, k + 3.0)) * (3.0 + 7.0 * depth) * PIX);
		float away = abs(p.x - uTorch.x - sway);
		float on_ = step(away, wide) * step(0.34, hash(vec2(k, beat2 + 17.0)));
		c += vec3(1.0, 0.56, 0.18) * on_ * uTorch.y * 0.55 * (1.0 - 0.75 * depth) * (away < wide * 0.5 ? 1.0 : 0.6);
		c += vec3(0.20, 0.09, 0.02) * uTorch.y * max(0.0, 1.0 - abs(p.x - uTorch.x) / (30.0 * PIX)) * (1.0 - depth);
	}

	// the bank throws a thin still shadow on the water under it
	if (p.x >= uShore) c *= k < 1.0 ? 0.6 : k < 2.0 ? 0.74 : k < 3.0 ? 0.88 : 1.0;
	finalColor = vec4(c, 1.0);
}`;
