import { SIEGE_CONFIG } from "../config";

export const VERTEX = `#version 300 es
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
	vUV = aUV;
	gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
}`;

/** Shared by all the shaders: `px` is the whole virtual pixel being drawn, so nothing is ever finer than the grid. */
export const HEAD = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 finalColor;
const vec2 SIZE = vec2(${SIEGE_CONFIG.view.width}.0, ${SIEGE_CONFIG.view.height}.0);
vec2 pixel() { return floor(vUV * SIZE); }
vec4 at(sampler2D t, vec2 p) { return texture(t, (p + 0.5) / SIZE); }
float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.03 + 7.1) * 0.29 + noise(p * 4.1 + 3.7) * 0.16; }
float bayer(vec2 p) {
	ivec2 i = ivec2(mod(p, 4.0));
	int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
	return (float(m[i.y * 4 + i.x]) + 0.5) / 16.0;
}
// flat steps with a clean edge: a chequer of two tones is the mark of a machine, not of a hand
float stepped(float v, float n, vec2 p) { return floor(v * n + 0.5) / n; }
`;
