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
uniform float uCount, uRelief, uSteps, uGround, uShadow;

float body(vec2 p) { vec4 c = at(uWorld, p); return dot(c.rgb, vec3(0.34, 0.5, 0.16)) + c.a * 0.35; }
void main() {
	vec2 p = pixel();
	vec4 world = at(uWorld, p);
	vec3 sky = at(uSky, p).rgb;
	// a slope guessed from the picture: bright pixels stand out, the outline falls away
	vec2 slope = vec2(body(p - vec2(1, 0)) - body(p + vec2(1, 0)), body(p - vec2(0, 1)) - body(p + vec2(0, 1)));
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
	float strength = max(max(lamps.r, lamps.g), lamps.b);
	if (strength > 0.0) lamps *= stepped(min(strength, 2.0), uSteps, p) / strength;
	// feet and walls darken the ground right under them
	float shade = 0.0;
	if (p.y >= uGround && p.y < uGround + 4.0) shade = at(uWorld, vec2(p.x, uGround - 5.0)).a * uShadow * (1.0 - (p.y - uGround) * 0.25);
	vec3 lit = world.rgb * (uAmbient * (1.0 - shade) + lamps);
	vec3 c = lit + sky * (1.0 - world.a) + air;
	finalColor = vec4(c, 1.0);
}`;
