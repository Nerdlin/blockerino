/** Colours of the interface that several screens share. */
export const uiColors = {
	/** Classic, warnings */
	red: "#FF3333",
	/** Versus */
	blue: "#1FA5DE",
	/** joining a room */
	magenta: "#FF00FF",
	/** buttons that lead back */
	quiet: "rgb(90, 90, 90)",
};

/** A colour of a block, each channel 0..255. */
export interface Color {
	r: number;
	g: number;
	b: number;
}

export function clampChannel(value: number): number {
	"worklet";
	return value < 0 ? 0 : value > 255 ? 255 : value;
}

/** "#rrggbb"; black when there is no colour. */
export function colorToHex(color: Color | null): string {
	"worklet";
	if (!color) return "#000000";
	return [color.r, color.g, color.b].reduce((hex, channel) => {
		const digits = clampChannel(channel).toString(16);
		return hex + (digits.length < 2 ? "0" : "") + digits;
	}, "#");
}

const fromHex = (hex: number): Color => ({ r: hex >> 16, g: (hex >> 8) & 255, b: hex & 255 });

/** The six colours of the plain blocks: amber, crimson, green, royal blue, violet, sky. */
export const BLOCK_COLORS: readonly Color[] = [0xe38f10, 0xba1326, 0x109e28, 0x1438b8, 0x651394, 0x1fa5de].map(fromHex);
