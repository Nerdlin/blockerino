// 2x3 matrices as CSS has them: [a, b, c, d, e, f]. Kept apart from the DOM so the reading of styles can be tested.
export type M = readonly [number, number, number, number, number, number];
export const ID: M = [1, 0, 0, 1, 0, 0];
export const mul = (p: M, q: M): M => [
	p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1],
	p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3],
	p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5],
];
export function invert(m: M): M {
	const det = m[0] * m[3] - m[1] * m[2] || 1e-9;
	return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det];
}
export const upright = (m: M) => Math.abs(m[1]) + Math.abs(m[2]) < 1e-3;

const angle = (v: string) => (v.endsWith("rad") ? parseFloat(v) : (parseFloat(v) * Math.PI) / 180);
export function parseTransform(css: string): M {
	let m: M = ID;
	if (!css || css === "none") return m;
	for (const [, name, args] of css.matchAll(/(\w+)\(([^)]*)\)/g)) {
		const v = args.split(",").map((part) => part.trim());
		const n = parseFloat(v[0]);
		switch (name) {
			case "translateX": m = mul(m, [1, 0, 0, 1, n, 0]); break;
			case "translateY": m = mul(m, [1, 0, 0, 1, 0, n]); break;
			case "translate": m = mul(m, [1, 0, 0, 1, n, parseFloat(v[1] ?? "0")]); break;
			case "scaleX": m = mul(m, [n, 0, 0, 1, 0, 0]); break;
			case "scaleY": m = mul(m, [1, 0, 0, n, 0, 0]); break;
			case "scale": m = mul(m, [n, 0, 0, v[1] ? parseFloat(v[1]) : n, 0, 0]); break;
			case "rotate": case "rotateZ": { const a = angle(v[0]); m = mul(m, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]); break; }
			case "skewX": m = mul(m, [1, 0, Math.tan(angle(v[0])), 1, 0, 0]); break;
			case "skewY": m = mul(m, [1, Math.tan(angle(v[0])), 0, 1, 0, 0]); break;
			case "matrix": m = mul(m, v.map(parseFloat) as unknown as M); break;
		}
	}
	return m;
}
export function parseOrigin(css: string, w: number, h: number): [number, number] {
	const part = (v: string | undefined, size: number) =>
		v === undefined || v === "center" ? size / 2 : v === "left" || v === "top" ? 0 : v === "right" || v === "bottom" ? size : v.endsWith("%") ? (parseFloat(v) / 100) * size : parseFloat(v);
	const [x, y] = css ? css.split(/\s+/) : [];
	return [part(x, w), part(y, h)];
}
/** `m` applied around a point. */
export const around = (m: M, x: number, y: number): M => (m === ID ? ID : mul(mul([1, 0, 0, 1, x, y], m), [1, 0, 0, 1, -x, -y]));

export type Box = { x: number; y: number; w: number; h: number };
export const cut = (a: Box, b: Box): Box | null => {
	const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
	const w = Math.min(a.x + a.w, b.x + b.w) - x, h = Math.min(a.y + a.h, b.y + b.h) - y;
	return w > 0.01 && h > 0.01 ? { x, y, w, h } : null;
};
/** A box through an upright matrix. */
export const boxOf = (m: M, b: Box): Box => {
	const x0 = m[0] * b.x + m[4], x1 = m[0] * (b.x + b.w) + m[4], y0 = m[3] * b.y + m[5], y1 = m[3] * (b.y + b.h) + m[5];
	return { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
};
/** `rgb()`, `rgba()` and `#rrggbb[aa]`. */
export function parseColor(css: string): { color: number; alpha: number } | null {
	if (!css || css === "transparent" || css === "none") return null;
	if (css[0] === "#") {
		const hex = css.length < 6 ? [...css.slice(1)].map((c) => c + c).join("") : css.slice(1);
		return { color: parseInt(hex.slice(0, 6), 16), alpha: hex.length > 6 ? parseInt(hex.slice(6, 8), 16) / 255 : 1 };
	}
	const n = css.match(/[\d.]+/g)?.map(Number);
	if (!n || n.length < 3) return null;
	const alpha = n[3] ?? 1;
	return alpha ? { color: (n[0] << 16) | (n[1] << 8) | n[2], alpha } : null;
}

/** The box that holds all the layers of one figure, frames of `w` x `h` moved by `dx`, `dy` pixels of the art. */
export function stackBox(dx: readonly number[], dy: readonly number[], w: number, h: number): Box {
	const x = Math.min(...dx), y = Math.min(...dy);
	return { x, y, w: Math.max(...dx) - x + w, h: Math.max(...dy) - y + h };
}
/** Names one frame of one outfit: any other sheet, place or frame is another picture. */
export function stackKey(urls: readonly string[], dx: readonly number[], dy: readonly number[], frame: number): string {
	let key = "stack:" + frame;
	for (let i = 0; i < urls.length; i++) key += "|" + urls[i] + "@" + dx[i] + "," + dy[i];
	return key;
}
