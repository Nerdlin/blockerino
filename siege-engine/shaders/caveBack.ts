import { HEAD } from "./common";

/** How many lamps the cave shaders look at: the nearest ones. */
export const CAVE_LAMPS = 12;

/**
 * The back of the hall under the portal, drawn where the sky would be: three planes of rock (assets/camp/cave-back-*),
 * each moving at its own share of the camera, so no picture of them ever repeats in step with another. They are all but
 * black until a lamp or a glowing core stands near.
 */
export const CAVE_BACK = HEAD + `
uniform sampler2D uFar, uMid, uNear;
uniform float uTime, uCamera, uGround;
uniform vec4 uLamps[${CAVE_LAMPS}];   // x, y, radius, power
uniform vec4 uColors[${CAVE_LAMPS}];  // rgb, glow in the air
uniform float uCount;

vec4 plate(sampler2D t, vec2 p, vec2 size, float share, float shift, float sink) {
	float y = p.y - (uGround - size.y + sink);
	if (y < 0.0 || y >= size.y) return vec4(0.0);
	float x = mod(p.x + floor(uCamera * share) + shift, size.x);
	return texture(t, (vec2(x, y) + 0.5) / size);
}
void main() {
	vec2 p = pixel();
	float x = p.x + floor(uCamera * 0.25);
	// the dark of the hall, a little paler low down where the air hangs
	vec3 c = mix(vec3(0.014, 0.008, 0.028), vec3(0.062, 0.032, 0.090), stepped(smoothstep(uGround - 190.0, uGround - 8.0, p.y), 9.0, p));

	vec3 light = vec3(0.0);
	int count = int(uCount);
	for (int i = 0; i < ${CAVE_LAMPS}; i++) {
		if (i >= count) break;
		vec4 l = uLamps[i];
		float d = length((l.xy - p) * vec2(1.0, 1.15)) / (l.z * 1.9);
		if (d < 1.0) light += uColors[i].rgb * l.w * (1.0 - d) * (1.0 - d);
	}
	float strength = max(max(light.r, light.g), light.b);
	if (strength > 0.0) light *= stepped(min(strength, 1.5), 14.0, p) / strength;

	vec4 rock = plate(uFar, p, vec2(640.0, 200.0), 0.25, 0.0, 0.0);
	c = mix(c, rock.rgb * (0.62 + light * 0.75), rock.a);
	rock = plate(uMid, p, vec2(720.0, 200.0), 0.45, 260.0, 4.0);
	if (rock.a > 0.5) {
		// the flowers in the holes shine by themselves, each at its own pace
		bool glows = rock.b > 0.42 && rock.r > 0.26;
		float breath = 0.82 + 0.18 * sin(uTime * 1.7 + hash(floor(vec2(x, p.y) / 24.0)) * 6.28);
		c = glows ? rock.rgb * breath : rock.rgb * (0.70 + light * 0.95);
	}
	// thin air between the far rock and the stumps at the back of the ledge
	c = mix(c, vec3(0.085, 0.038, 0.118), stepped(0.34 * smoothstep(uGround - 60.0, uGround - 6.0, p.y), 8.0, p));
	rock = plate(uNear, p, vec2(512.0, 64.0), 0.75, 90.0, 6.0);
	c = mix(c, rock.rgb * (0.85 + light * 1.1), rock.a);

	// the vault: hanging stone along the top of the picture
	float vx = p.x + floor(uCamera * 0.5);
	float tooth = floor(vx / 13.0);
	float tip = 1.0 - abs(mod(vx, 13.0) - 6.0) / 6.5;
	float vault = 5.0 + 12.0 * noise(vec2(vx * 0.021, 4.0)) + tip * tip * 24.0 * step(0.55, hash(vec2(tooth, 7.0))) * hash(vec2(tooth, 2.0));
	if (p.y < vault) c = vec3(0.012, 0.007, 0.022) + (p.y > vault - 1.5 ? vec3(0.035, 0.018, 0.050) + light * 0.10 : vec3(0.0));

	// the glow of a core hanging in the damp air
	c += light * 0.055;
	finalColor = vec4(c, 1.0);
}`;
