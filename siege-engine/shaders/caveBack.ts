import { HEAD } from "./common";

/** How many lamps the cave shaders look at: the nearest ones. */
export const CAVE_LAMPS = 12;

/**
 * The back of the hall under the portal, drawn where the sky would be: three planes of rock (assets/camp/cave-back-*),
 * each moving at its own share of the camera, so no picture of them ever repeats in step with another. The farthest
 * fades into a lilac haze; on the nearer ones the alpha of a pixel says what it is (scripts/cave-art.py): rock, wet
 * stone that sparkles by a lamp, a vein with a pulse in it, or something that shines by itself.
 */
export const CAVE_BACK = HEAD + `
uniform sampler2D uFar, uMid, uNear;
uniform float uTime, uCamera, uGround;
uniform vec4 uLamps[${CAVE_LAMPS}];   // x, y, radius, power
uniform vec4 uColors[${CAVE_LAMPS}];  // rgb, glow in the air
uniform float uCount;

// a row of a plate, a pixel of it to a pixel of the grid, its top at the screen row "top": "from" and "rows" cut the part out
vec4 plate(sampler2D t, vec2 p, float from, float rows, float top, float x) {
	vec2 size = vec2(textureSize(t, 0));
	float y = floor(p.y - top);
	if (y < 0.0 || y >= rows) return vec4(0.0);
	return texture(t, (vec2(mod(floor(x), size.x), y + from) + 0.5) / size);
}
// where the vault ends in the near picture and the floor begins
const float VAULT = floor(64.0 * PIX + 0.5);

// specks that hang in the air and slowly rise, one at most to a cell of the grid
vec3 spores(vec2 p, float share, vec2 cell, float chance, float rise, float seed) {
	vec2 q = vec2(p.x + floor(uCamera * share), p.y + floor(uTime * rise * PIX));
	q.x += floor(4.0 * sin(uTime * 0.6 + q.y * 0.034 + seed) + 0.5);
	vec2 id = floor(q / cell) + seed;
	float h = hash(id);
	if (h > chance) return vec3(0.0);
	vec2 d = mod(q, cell) - 2.0 - floor(vec2(hash(id + 3.1), hash(id + 7.7)) * (cell - 4.0));
	float arm = abs(d.x) + abs(d.y);
	float dot_ = arm < 0.5 ? 1.0 : (h < chance * 0.22 && arm < 1.5 ? 0.35 : 0.0);
	if (dot_ == 0.0) return vec3(0.0);
	float kind = hash(id + 11.0);
	vec3 tone = kind < 0.12 ? vec3(0.22, 0.80, 0.74) : kind < 0.55 ? vec3(0.86, 0.30, 0.72) : vec3(0.58, 0.40, 0.95);
	return tone * dot_ * (0.62 + 0.38 * sin(uTime * (0.8 + 2.0 * kind) + h * 90.0));
}

// stone of the two nearer planes, lit by what stands by it; "wx" in pixels of the grid
vec3 stone(vec4 rock, vec3 light, vec2 p, float wx, float wash) {
	int code = int(rock.a * 255.0 + 0.5);
	if (code == 252) {
		// each clutch of fungi breathes at its own pace
		return rock.rgb * (0.86 + 0.20 * sin(uTime * 1.4 + hash(floor(vec2(wx, p.y) / (28.0 * PIX))) * 6.28)) + light * 0.10;
	}
	if (code == 253) {
		// a pulse creeps along the veins
		float beat = 0.5 + 0.5 * sin(uTime * 1.3 - (wx * 0.038 + p.y * 0.055) / PIX);
		return rock.rgb * (0.40 + 0.85 * (beat * beat * beat)) + light * 0.12;
	}
	float tone = dot(rock.rgb, vec3(0.3, 0.55, 0.15));
	vec3 c = rock.rgb * (1.0 + light * 0.8) + light * (0.022 + tone * 1.7) * wash;
	if (code == 254) {
		// wet stone: a sheen by a lamp, and here and there a spark that comes and goes
		float s = hash(vec2(wx, p.y));
		float twinkle = sin(uTime * (1.2 + 3.0 * s) + s * 80.0);
		c += light * (0.22 + (s > 0.70 && twinkle > 0.1 ? 1.2 : 0.0)) * wash;
		if (s > 0.978 && twinkle > 0.8) c += vec3(0.20, 0.16, 0.34);
	}
	return c;
}

void main() {
	vec2 p = pixel();

	vec3 light = vec3(0.0);
	int count = int(uCount);
	for (int i = 0; i < ${CAVE_LAMPS}; i++) {
		if (i >= count) break;
		vec4 l = uLamps[i];
		float d = length((l.xy - p) * vec2(1.0, 1.15)) / (l.z * 1.9);
		if (d < 1.0) light += uColors[i].rgb * l.w * (1.0 - d) * (1.0 - d);
	}
	float strength = max(max(light.r, light.g), light.b);
	if (strength > 0.0) light *= (min(strength, 1.5)) / strength;

	// the farthest vaults, and the dark above them
	vec3 c = vec3(0.035, 0.024, 0.078);
	vec4 rock = plate(uFar, p, 0.0, 4096.0, uGround - floor(202.0 * PIX), p.x + floor(uCamera * 0.2) + 53.0);
	if (rock.a > 0.5) c = rock.rgb * (1.0 + light * 0.55);
	// banks of haze that drift past the far stone
	float band = smoothstep(uGround - 132.0 * PIX, uGround - 60.0 * PIX, p.y) * (1.0 - 0.55 * smoothstep(uGround - 44.0 * PIX, uGround, p.y));
	if (band > 0.0) {
		float bank = fbm(vec2(p.x + floor(uCamera * 0.32) - floor(uTime * 3.3), p.y * 3.4) / (84.0 * PIX));
		c = mix(c, vec3(0.235, 0.155, 0.365) + light * 0.10, (0.42 * band * smoothstep(0.42, 0.80, bank)));
	}
	c += spores(p, 0.3, vec2(49.0, 39.0), 0.24, 2.0, 5.0) * 0.38;

	// columns, teeth and roots
	float wx = p.x + floor(uCamera * 0.45) + 27.0;
	rock = plate(uMid, p, 0.0, 4096.0, uGround - floor(196.0 * PIX), wx);
	if (rock.a > 0.5) c = stone(rock, light, p, mod(wx, float(textureSize(uMid, 0).x)), 1.0);
	// thin air between them and the masonry at the back of the ledge
	c = mix(c, vec3(0.135, 0.085, 0.230) + light * 0.08, (0.24 * smoothstep(uGround - 54.0 * PIX, uGround - 8.0 * PIX, p.y)));
	c += spores(p, 0.6, vec2(57.0, 49.0), 0.42, 3.5, 17.0) * (0.95 - 0.4 * smoothstep(uGround - 56.0 * PIX, uGround - 24.0 * PIX, p.y));

	wx = p.x + floor(uCamera * 0.75) + 120.0;
	rock = plate(uNear, p, VAULT, float(textureSize(uNear, 0).y) - VAULT, uGround - floor(42.0 * PIX), wx);
	if (rock.a > 0.5) c = stone(rock, light, p, mod(wx, float(textureSize(uNear, 0).x)), 0.75);
	// the vault overhead, along the top of the picture
	wx = p.x + floor(uCamera * 0.6) + 400.0;
	rock = plate(uNear, p, 0.0, VAULT, 0.0, wx);
	if (rock.a > 0.5) c = stone(rock, light, p, mod(wx, float(textureSize(uNear, 0).x)), 0.6);

	// a hall this deep is all but black: what is lit is seen, the rest is only guessed at
	c *= 0.46 + 0.54 * min(1.0, strength * 1.5);
	c += light * 0.03;
	finalColor = vec4(c, 1.0);
}`;
