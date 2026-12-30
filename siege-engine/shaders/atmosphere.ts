import { HEAD } from "./common";

/** Creeping fog over the ground and the water, then one colour over the whole picture. */
export const ATMOSPHERE = HEAD + `
uniform sampler2D uScene;
uniform vec3 uHaze, uTint;
uniform vec4 uFog;       // at the ground, over the water, height at the ground, height over the water
uniform vec4 uFogMove;   // speed, size, steps, amount for this time of day
uniform float uTime, uCamera, uGround, uLine, uVignette, uBottom, uWidth;
uniform vec4 uMurk;      // how thick, the column of the lantern, how far it reaches clearly and where nothing is seen any more
uniform vec3 uMurkTint;
uniform float uGlare;    // how far the picture is burnt out by the flash, 1 is white
uniform vec4 uDusk;      // darkness of the sky and of the road there, mist
uniform sampler2D uColumns; // for every column of the screen: how deep in the wood it is
float thicket(float x) { return texture(uColumns, vec2((x + 0.5) / SIZE.x, 0.25)).r; }

void main() {
	vec2 hp = hiPixel();
	vec2 p = floor(hp / RES);
	vec3 c = atHi(uScene, hp).rgb;
	float x = p.x + uCamera;
	vec2 size = vec2(uFogMove.y, uFogMove.y * 0.32);
	float a = fbm(vec2(x + uTime * uFogMove.x, p.y) / size);
	float b = fbm(vec2(x * 1.3 - uTime * uFogMove.x * 0.6 + 120.0, p.y + 53.0) / size);
	// in the deep wood the mist stands higher between the trunks and never quite lifts
	float deep = thicket(p.x);
	float low = smoothstep(uGround - uFog.z * (1.0 + 1.1 * deep), uGround - 2.0 * PIX, p.y) * (1.0 - smoothstep(uGround + 2.0 * PIX, uGround + 12.0 * PIX, p.y));
	float over = smoothstep(uLine - 5.0 * PIX, uLine + 3.0 * PIX, p.y) * (1.0 - smoothstep(uLine + uFog.w * 0.4, uLine + uFog.w, p.y));
	float fog = (low * uFog.x * smoothstep(0.32, 0.72, a) + over * uFog.y * smoothstep(0.30, 0.70, b)) * (uFogMove.w + uDusk.z * deep);
	fog = clamp(fog, 0.0, 0.8);
	vec3 mist = uHaze * 1.12 + c * 0.25;
	c = mix(c, mist, fog);

	// a thick air that only the lantern and the fires get through: it closes in steps, its edge drifts
	if (uMurk.x > 0.0) {
		vec2 to = vec2(p.x - uMurk.y, (p.y - uGround) * 1.2);
		float drift = fbm(vec2(x * 0.7 + uTime * uFogMove.x * 0.8, p.y * 1.6 - uTime * uFogMove.x * 0.3) / uFogMove.y);
		float veil = smoothstep(uMurk.z, uMurk.w, length(to) * (0.72 + 0.56 * drift));
		veil = floor(veil * 7.0 + hash(floor(vec2(x, p.y))) * 0.5) / 7.0;
		veil *= 1.0 - 0.72 * smoothstep(0.34, 0.78, dot(c, vec3(0.34, 0.5, 0.16)));
		c = mix(c, uMurkTint * (0.72 + 0.56 * drift), min(1.0, veil) * uMurk.x);
	}
	c *= uTint;
	float grey = dot(c, vec3(0.3, 0.55, 0.15));
	c = mix(vec3(grey), c, 1.08);
	c = mix(c, c * c * (3.0 - 2.0 * min(c, 1.0)), 0.22);
	vec2 e = vec2((p.x - SIZE.x * 0.5) / (uWidth * 0.5), (p.y - uBottom * 0.5) / (uBottom * 0.5));
	c *= 1.0 - uVignette * smoothstep(0.55, 1.5, dot(e, e));
	// a flash burns the picture out as a lens would: every stone of the vault stands out in cold light, then there is only white
	if (uGlare > 0.0) c = c * (1.0 + 9.0 * uGlare * uGlare) + vec3(0.60, 0.72, 0.84) * 0.42 * uGlare * uGlare + vec3(0.8) * pow(uGlare, 4.0);
	finalColor = vec4(c, 1.0);
}`;
