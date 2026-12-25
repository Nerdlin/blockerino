import { HEAD } from "./common";

/**
 * The explosion rolling through the cave: one wall of fire from the floor to the vault, never a row of balls.
 * From its leading edge back: puffs of crimson smoke, a torn orange-red rim, the white-yellow heart, then flames
 * going out in smoke. Laid over the lit picture, so it shines by itself; what is ahead of it only gets its glow.
 */
export const BLAST = HEAD + `
uniform float uTime, uFront, uGround, uTop, uCamera;

/** Where the edge of the fire stands at a height, in pixels from the front: a breaking wave with licking tongues. */
float edge(float v, float h, float t) {
	float k = clamp(v / h, 0.0, 1.0);
	float curl = 24.0 * sin(k * 3.1416 * 0.86) - 16.0 * k * k;
	// round billows: the crest of each is wide, the notch between two is sharp
	float lobes = (1.0 - abs(2.0 * noise(vec2(v * 0.026 - t * 0.9, t * 0.8)) - 1.0) - 0.5) * 38.0;
	float tongues = (1.0 - abs(2.0 * noise(vec2(v * 0.075 - t * 2.4, t * 1.5 + 9.0)) - 1.0) - 0.4) * 17.0;
	float tips = pow(noise(vec2(v * 0.15 - t * 4.0, t * 2.6 + 31.0)), 3.0) * 20.0;
	return -(curl + lobes + tongues + tips);
}
void main() {
	vec2 p = pixel();
	float t = uTime, h = max(40.0, uGround - uTop);
	float v = uGround - p.y, u = p.x - uFront;
	// the glow that runs ahead of it, stronger near the floor
	float ahead = max(0.0, -u);
	vec3 glow = vec3(1.0, 0.42, 0.12) * 0.42 * exp(-ahead / 62.0) * (0.72 + 0.28 * noise(vec2(t * 7.0, 3.0)));
	glow = floor(glow * 26.0 + bayer(p)) / 26.0;
	if (u < -86.0) { finalColor = vec4(glow, 0.0); return; }

	float d = u - edge(max(v, 0.0), h, t);
	// the body rolls: the picture of the flames moves on with the wave and climbs
	vec2 q = vec2(p.x + uCamera + t * 74.0, v * 1.12 - t * 58.0);
	vec2 warp = vec2(noise(q * 0.021 + t * 0.7), noise(q * 0.021 + 17.0 - t * 0.6)) - 0.5;
	float n = fbm(q * 0.034 + warp * 2.6);
	float fine = noise(q * 0.13 + warp * 5.0);

	// hottest a little behind the edge, going out in smoke far behind it and under the vault
	float heart = smoothstep(-14.0, 20.0, d) * (1.0 - 0.72 * smoothstep(58.0, 190.0, d));
	float heat = heart * 0.86 + (n - 0.5) * 1.15 + (fine - 0.5) * 0.24 - 0.30 * smoothstep(0.42, 1.05, v / h);
	heat += 0.16 * (1.0 - smoothstep(0.0, 30.0, v)) * smoothstep(0.0, 18.0, d);
	// no soot between the rim and what is ahead of it
	heat = max(heat, 0.60 - 0.16 * abs(d - 9.0) / 9.0 - 0.6 * smoothstep(20.0, 46.0, d) + (fine - 0.5) * 0.22);
	heat += (bayer(p) - 0.5) * 0.07;

	vec4 c = vec4(0.0);
	if (d > 0.0) {
		vec3 smoke = mix(vec3(0.125, 0.040, 0.075), vec3(0.290, 0.085, 0.105), step(0.5, n + (bayer(p) - 0.5) * 0.2));
		vec3 f = smoke;
		if (heat > 0.20) f = vec3(0.47, 0.09, 0.09);
		if (heat > 0.34) f = vec3(0.76, 0.17, 0.08);
		if (heat > 0.50) f = vec3(0.95, 0.36, 0.09);
		if (heat > 0.68) f = vec3(1.00, 0.60, 0.16);
		if (heat > 0.86) f = vec3(1.00, 0.83, 0.36);
		if (heat > 1.03) f = vec3(1.00, 0.97, 0.78);
		// the rim burns red whatever is behind it
		if (d < 2.5) f = vec3(0.80, 0.19, 0.07);
		c = vec4(f, 1.0);
	} else {
		// billows of smoke pushed ahead of the fire: one ragged cloud, lit from behind by it
		vec2 w = vec2(u * 0.040 - t * 0.5, v * 0.036 - t * 0.85);
		w += 0.55 * (vec2(noise(w * 1.9 + t), noise(w * 1.9 + 11.0 - t)) - 0.5);
		float puff = fbm(w), nearer = fbm(w + vec2(0.20, -0.12));
		float thick = puff * 1.55 - 0.26 + 0.16 * smoothstep(0.05, 0.7, v / h) + d * 0.0165;
		if (thick > 0.26) {
			float shine = (puff - nearer) * 3.2 + thick * 0.75 + 0.42 * smoothstep(-11.0, 0.0, d) + (bayer(p) - 0.5) * 0.12;
			vec3 s = vec3(0.150, 0.042, 0.085);
			if (shine > 0.30) s = vec3(0.235, 0.062, 0.100);
			if (shine > 0.56) s = vec3(0.350, 0.090, 0.105);
			if (shine > 0.80) s = vec3(0.500, 0.135, 0.090);
			if (shine > 1.02) s = vec3(0.700, 0.200, 0.080);
			float a = thick > 0.33 ? 1.0 : step(bayer(p), 0.5);
			c = vec4(s * a, a);
		}
		// bits of flame torn off the edge
		vec2 spark = vec2(p.x + uCamera + t * 128.0, v - t * 21.0);
		vec2 cell = floor(spark / vec2(11.0, 9.0));
		float r = hash(cell);
		// each one somewhere else in its cell, or they would fly in ranks
		vec2 in1 = mod(spark, vec2(11.0, 9.0)) - floor(vec2(hash(cell + 1.0) * 8.0, hash(cell + 2.0) * 7.0));
		if (r > 0.83 && d > -58.0 * hash(cell + 5.0) && in1.x >= 0.0 && in1.y >= 0.0 && in1.x < 1.0 + 9.0 * (r - 0.83) * 2.0 && in1.y < 1.0 + step(0.93, r)) c = vec4(r > 0.92 ? vec3(1.0, 0.86, 0.42) : vec3(1.0, 0.50, 0.13), 1.0);
	}
	// under the floor there is only its light
	if (v < 0.0) c = vec4(vec3(0.62, 0.20, 0.06) * exp(v / 9.0) * smoothstep(-6.0, 16.0, d) * step(bayer(p), 0.35 + 0.65 * exp(v / 6.0)), 0.0);
	finalColor = vec4(c.rgb + glow * (1.0 - c.a), c.a);
}`;

/**
 * The shock wave out of a cave mouth into the open air: a white-hot flash, then a torn front of violet and orange running
 * along the ground, far one way and less the other, with the glow of the fire fading under it. It shines by itself over the
 * lit picture and is drawn only while it lasts.
 */
export const BURST = HEAD + `
uniform float uAge, uGround, uCamera;
uniform vec4 uMouth; // column, row, the way it is thrown, seconds it lasts

void main() {
	vec2 p = pixel();
	float t = uAge, k = clamp(t / uMouth.w, 0.0, 1.0);
	vec2 d = p - uMouth.xy;
	vec2 way = d / max(1.0, length(d));
	// thrown one way more than the other, with no seam between the two
	float out_ = smoothstep(-0.75, 0.75, way.x * uMouth.z);
	// it flies at once and slows down; flatter than it is wide
	float reach = (1.0 - exp(-t * 3.4)) * mix(105.0, 265.0, out_);
	vec2 q = vec2(d.x, d.y * mix(2.1, 1.6, out_));
	float r = length(q);
	float torn = noise(way * 6.0 + vec2(20.0, 20.0 + t * 3.0)) * 0.6 + noise(vec2(p.x + uCamera, p.y - t * 60.0) * 0.085) * 0.4;
	float front = reach * (0.9 + 0.2 * torn);
	float behind = front - r;
	float thick = mix(52.0, 14.0, k);
	vec4 c = vec4(0.0);
	float left_ = 1.0 - k;
	if (behind > 0.0 && behind < thick) {
		float heat = (1.0 - behind / thick) * (0.35 + 1.1 * left_) - 0.25 * k + (noise(q * 0.07 + t * 7.0) - 0.5) * 0.5;
		if (heat > 0.16) c = vec4(0.36, 0.14, 0.62, 1.0);
		if (heat > 0.34) c = vec4(0.62, 0.27, 0.90, 1.0);
		if (heat > 0.52) c = vec4(0.93, 0.36, 0.12, 1.0);
		if (heat > 0.70) c = vec4(1.00, 0.64, 0.18, 1.0);
		if (heat > 0.90) c = vec4(1.00, 0.93, 0.68, 1.0);
		// it frays into grains as it tires
		c *= step(bayer(p), 0.25 + 1.3 * left_);
	}
	// the fire left inside: violet tongues that burn out
	if (behind >= thick) {
		float n = fbm(vec2(p.x + uCamera, p.y + t * 90.0) * 0.045 + vec2(0.0, t));
		float body = n * 1.5 - 0.2 - t * 1.05 + 0.7 * (1.0 - r / max(1.0, front));
		if (body > 0.12) c = vec4(0.30, 0.10, 0.45, 1.0) * step(bayer(p), 0.8);
		if (body > 0.28) c = vec4(0.72, 0.22, 0.50, 1.0);
		if (body > 0.44) c = vec4(0.98, 0.48, 0.14, 1.0);
		if (body > 0.60) c = vec4(1.00, 0.85, 0.45, 1.0);
	}
	// the flash: white at the mouth, and the whole air lit for a blink
	float flash = max(0.0, 1.0 - t / 0.22);
	float heart = length(vec2(d.x, d.y * 1.3)) / (18.0 + 120.0 * t);
	if (flash > 0.0 && heart + (bayer(p) - 0.5) * 0.3 < 1.0) c = vec4(mix(vec3(0.98, 0.46, 0.14), vec3(1.0, 0.78, 0.36), step(heart, 0.5)), 1.0);
	vec3 glow = mix(vec3(0.55, 0.20, 0.75), vec3(1.0, 0.55, 0.20), flash) * (0.55 * left_ * left_ * exp(-r / 130.0) + 0.10 * flash);
	glow = floor(glow * 24.0 + bayer(p)) / 24.0;
	// under the floor there is only its light
	if (p.y > uGround + 1.0) c = vec4(0.0);
	finalColor = vec4(c.rgb + glow * (1.0 - c.a), c.a);
}`;
