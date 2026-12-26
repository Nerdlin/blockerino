import { HEAD } from "./common";

/** Creeping fog over the ground and the water, then one colour over the whole picture. */
export const ATMOSPHERE = HEAD + `
uniform sampler2D uScene;
uniform vec3 uHaze, uTint;
uniform vec4 uFog;       // at the ground, over the water, height at the ground, height over the water
uniform vec4 uFogMove;   // speed, size, steps, amount for this time of day
uniform float uTime, uCamera, uGround, uLine, uVignette, uBottom, uWidth;
uniform vec4 uGlare;     // the flash: its front (column), how far before it the light goes, how strong it is, and how strong everywhere
uniform vec4 uDusk;      // darkness of the sky and of the road there, mist
uniform sampler2D uColumns; // for every column of the screen: how deep in the wood it is
float thicket(float x) { return texture(uColumns, vec2((x + 0.5) / SIZE.x, 0.25)).r; }

void main() {
	vec2 p = pixel();
	vec3 c = at(uScene, p).rgb;
	float x = p.x + uCamera;
	vec2 size = vec2(uFogMove.y, uFogMove.y * 0.32);
	float a = fbm(vec2(x + uTime * uFogMove.x, p.y) / size);
	float b = fbm(vec2(x * 1.3 - uTime * uFogMove.x * 0.6 + 90.0, p.y + 40.0) / size);
	// in the deep wood the mist stands higher between the trunks and never quite lifts
	float deep = thicket(p.x);
	float low = smoothstep(uGround - uFog.z * (1.0 + 1.1 * deep), uGround - 2.0, p.y) * (1.0 - smoothstep(uGround + 2.0, uGround + 12.0, p.y));
	float over = smoothstep(uLine - 5.0, uLine + 3.0, p.y) * (1.0 - smoothstep(uLine + uFog.w * 0.4, uLine + uFog.w, p.y));
	float fog = (low * uFog.x * smoothstep(0.32, 0.72, a) + over * uFog.y * smoothstep(0.30, 0.70, b)) * (uFogMove.w + uDusk.z * deep);
	fog = clamp(stepped(fog * 1.4, uFogMove.z * 2.0, p) / 1.4, 0.0, 0.8);
	vec3 mist = uHaze * 1.12 + c * 0.25;
	c = mix(c, mist, fog);

	c *= uTint;
	float grey = dot(c, vec3(0.3, 0.55, 0.15));
	c = mix(vec3(grey), c, 1.08);
	c = mix(c, c * c * (3.0 - 2.0 * min(c, 1.0)), 0.22);
	vec2 e = vec2((p.x - SIZE.x * 0.5) / (uWidth * 0.5), (p.y - uBottom * 0.5) / (uBottom * 0.5));
	c *= 1.0 - uVignette * smoothstep(0.55, 1.5, dot(e, e));
	// a flash burns the picture out as a lens would: colours first, then nothing but white with a breath of gold in it
	float burn = uGlare.w;
	if (uGlare.z > 0.0) {
		// its front is ragged with dust; before it only light, so the rider is seen to the last, behind it nothing but white
		float behind = p.x - uGlare.x + 26.0 * (noise(vec2(p.y * 0.045, uTime * 1.7)) - 0.5) + 9.0 * (noise(vec2(p.y * 0.17, uTime * 4.0)) - 0.5);
		burn += uGlare.z * (behind < 0.0 ? 0.40 * exp(behind / uGlare.y) : 0.40 + 0.60 * smoothstep(0.0, 54.0, behind));
	}
	burn = min(burn, 1.0);
	if (burn > 0.0) c = c * (1.0 + 7.0 * burn * burn) + vec3(1.0, 0.985, 0.93) * pow(burn, 3.0) * 1.05 + vec3(0.62, 0.72, 0.80) * 0.34 * burn * burn;
	finalColor = vec4(c, 1.0);
}`;
