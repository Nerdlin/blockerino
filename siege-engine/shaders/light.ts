import { HEAD } from "./common";
import { SIEGE_CONFIG } from "../config";

const N = SIEGE_CONFIG.light.max;

/** Night over the world and warm lamps in it. Reads the unlit world and lays it over the sky. */
export const LIGHT = HEAD + `
uniform sampler2D uSky;
uniform sampler2D uWorld;
uniform vec3 uAmbient;
uniform vec4 uLamps[${N}];   // x, y, radius, power
uniform vec4 uColors[${N}];  // rgb, glow in the air
uniform float uCount, uRelief, uGround, uShadow, uTime, uCamera;
uniform vec4 uDusk;   // darkness of the sky and of the road there, mist
uniform vec3 uShaft;  // light that falls through the roof
uniform sampler2D uColumns; // for every column of the screen: how deep in the wood it is
float thicket(float x) { return texture(uColumns, vec2((x + 0.5) / SIZE.x, 0.25)).r; }

float body(vec2 hp) { vec4 c = atHi(uWorld, hp); return dot(c.rgb, vec3(0.34, 0.5, 0.16)) + c.a * 0.35; }
void main() {
	vec2 hp = hiPixel();
	vec2 p = floor(hp / RES);
	vec4 world = atHi(uWorld, hp);
	vec3 sky = at(uSky, p).rgb;
	// a slope guessed from the picture: bright pixels stand out, the outline falls away
	vec2 slope = vec2(body(hp - vec2(1, 0)) - body(hp + vec2(1, 0)), body(hp - vec2(0, 1)) - body(hp + vec2(0, 1)));
	vec3 lamps = vec3(0.0), air = vec3(0.0);
	int count = int(uCount);
	for (int i = 0; i < ${N}; i++) {
		if (i >= count) break;
		vec4 l = uLamps[i];
		vec2 to = l.xy - (p + 0.5);
		to.y *= 1.18;
		float d = length(to) / l.z;
		if (d >= 1.0) continue;
		float fall = (1.0 - d) * (1.0 - d) * (1.0 + 1.2 * d);
		float side = clamp(1.0 + uRelief * dot(slope, to / max(1.0, length(to))) * 1.6, 0.35, 1.9);
		lamps += uColors[i].rgb * l.w * fall * side;
		air += uColors[i].rgb * uColors[i].a * l.w * fall * fall;
	}
	// many flames close together make the air bright, never of another colour: clipped channel by channel, orange would turn green
	air /= 1.0 + 1.5 * max(0.0, max(max(air.r, air.g), air.b) - 0.12);
	float strength = max(max(lamps.r, lamps.g), lamps.b);
	if (strength > 2.0) lamps *= 2.0 / strength;
	// feet and walls darken the ground right under them
	float shade = 0.0;
	if (p.y >= uGround && p.y < uGround + 4.0 * PIX) shade = step(0.9, atHi(uWorld, vec2(hp.x, floor((uGround - floor(5.0 * PIX)) * RES))).a) * uShadow * (1.0 - (p.y - uGround) / (4.0 * PIX));
	float deep = thicket(p.x);
	// between the trunks the far land is dim; over the crowns the sky is as bright as anywhere
	sky *= 1.0 - uDusk.x * deep * smoothstep(0.3, 0.85, p.y / uGround);
	// white feathers and linen drink less of a lamp than wood and earth: their folds have to stay
	float pale = smoothstep(0.52, 0.92, dot(world.rgb, vec3(0.34, 0.5, 0.16)));
	// bright dyes drink less too: a violet banner by a torch stays violet instead of going pink, a red horse stays a horse
	float vivid = smoothstep(0.16, 0.5, max(max(world.r, world.g), world.b) - min(min(world.r, world.g), world.b)) * (world.b > world.g ? 1.0 : 0.6);
	vec3 lit = world.rgb * (uAmbient * (1.0 - shade) * (1.0 - uDusk.y * deep) + mix(lamps, vec3(min(strength, 1.0)), 0.5 * vivid) * (1.0 - 0.5 * pale) * (1.0 - 0.5 * vivid));
	// a white coat right under a lamp keeps its folds and its hue: what a lamp would burn out is held back
	float top = max(max(lit.r, lit.g), lit.b);
	if (strength > 0.0 && top > 0.75) lit *= mix(1.0, (0.75 + 0.25 * (1.0 - exp((0.75 - top) * 1.6))) / top, min(1.0, strength * 2.0));
	// Light grazes the verge below the lamp. Reuse the existing falloff and surface slope.
	float verge = 1.0 - smoothstep(1.0, 8.0, abs(p.y - uGround) / PIX);
	lit += world.rgb * lamps * (0.18 * verge * (1.0 - shade));
	vec3 c = lit + sky * (1.0 - world.a) + air;
	if (deep > 0.0 && p.y < uGround) {
		// slanting shafts that slowly open and close, brighter between the trunks than over them
		float along = (p.x + uCamera * 0.9 + p.y * 0.62) / PIX;
		float ray = smoothstep(0.52, 0.74, noise(vec2(along / 27.0, uTime * 0.07))) * (0.55 + 0.45 * noise(vec2(along / 6.0, 9.0 + uTime * 0.13)));
		ray *= deep * (1.0 - 0.7 * p.y / uGround) * smoothstep(0.0, 46.0 * PIX, p.y);
		c += uShaft * ray * mix(1.0, 0.34, world.a);
	}
	finalColor = vec4(c, 1.0);
}`;
