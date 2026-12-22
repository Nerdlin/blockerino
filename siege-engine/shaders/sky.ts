import { HEAD } from "./common";

/** The sky and everything too far away to be lit by a lamp: gradient, stars, clouds, the disc, mountains and two rows of forest. */
export const SKY = HEAD + `
uniform sampler2D uMountains;
uniform sampler2D uForest;
uniform vec3 uTop, uMid, uLow, uHaze, uSun, uAmbient;
uniform vec4 uDisc;      // x, y, radius, brightness
uniform float uTime, uStars, uHorizon, uDay;
uniform vec4 uScroll;    // clouds and mountains, hills, far forest, middle forest

vec4 strip(sampler2D t, float x, float y, float base, float row) {
	// two rows of 128 pixels in a 1024x256 picture, standing on "base"
	float v = y - (base - 128.0);
	if (v < 0.0) return vec4(0.0);
	return texture(t, vec2(fract((x + 0.5) / 1024.0), (min(v, 127.0) + 0.5 + row * 128.0) / 256.0));
}
void main() {
	vec2 p = pixel();
	float h = clamp(p.y / uHorizon, 0.0, 1.0);
	float g = stepped(h, 26.0, p);
	vec3 c = g < 0.55 ? mix(uTop, uMid, g / 0.55) : mix(uMid, uLow, (g - 0.55) / 0.45);

	float s = hash(p + floor(uScroll.x * 0.2));
	float twinkle = 0.55 + 0.45 * sin(uTime * (1.0 + s * 900.0 - floor(s * 900.0)) + s * 90.0);
	c += vec3(0.85, 0.9, 1.0) * step(0.9972, s) * twinkle * uStars * (1.0 - h) * 1.3;

	// the sun or the moon, with a halo in steps
	float d = distance(p + 0.5, uDisc.xy);
	float halo = pow(max(0.0, 1.0 - d / (uDisc.z * 6.5)), 2.4);
	c += uSun * stepped(halo, 9.0, p) * 0.5 * uDisc.w;
	if (d < uDisc.z) {
		float spot = noise(p * 0.21 + 4.0);
		c = mix(c, uSun * (uDay > 0.3 ? 1.0 : 0.86 + 0.14 * step(0.42, spot)), uDisc.w);
	}

	// clouds: long, flat below, lit on the side of the disc
	vec2 q = vec2((p.x + uScroll.x + uTime * 1.6) * 0.0115, p.y * 0.052);
	float cloud = fbm(q) - 0.10 - abs(h - 0.42) * 0.36;
	float puff = smoothstep(0.40, 0.56, cloud);
	float under = smoothstep(0.40, 0.56, fbm(q + vec2(0.0, 0.17)) - 0.10 - abs(h - 0.42) * 0.36);
	vec3 bright = mix(uLow, vec3(1.0), 0.45 * uDay) * (0.55 + 0.5 * uDay) + uSun * halo * 0.5;
	vec3 shade = mix(uMid, uHaze, 0.5);
	c = mix(c, mix(bright, shade, under * 0.75), stepped(puff, 4.0, p) * (0.24 + 0.5 * uDay));

	vec3 dim = uAmbient;
	vec4 m = strip(uMountains, p.x + uScroll.x * 2.0, p.y, uHorizon + 4.0, 0.0);
	c = mix(c, mix(m.rgb * dim, uHaze, 0.70), m.a);
	m = strip(uMountains, p.x + uScroll.y + 300.0, p.y, uHorizon + 12.0, 1.0);
	c = mix(c, mix(m.rgb * dim, uHaze, 0.52), m.a);
	m = strip(uForest, p.x + uScroll.z, p.y, uHorizon + 8.0, 0.0);
	c = mix(c, mix(m.rgb * dim, uHaze, 0.60), m.a);
	// mist lies between the rows
	float mist = smoothstep(uHorizon - 46.0, uHorizon + 6.0, p.y) * (0.45 + 0.4 * fbm(vec2((p.x + uScroll.z + uTime * 3.0) * 0.02, p.y * 0.05)));
	c = mix(c, uHaze * 1.08, stepped(mist, 7.0, p) * 0.55);
	m = strip(uForest, p.x + uScroll.w + 470.0, p.y, uHorizon + 16.0, 1.0);
	c = mix(c, mix(m.rgb * dim, uHaze, 0.38), m.a);
	finalColor = vec4(c, 1.0);
}`;
