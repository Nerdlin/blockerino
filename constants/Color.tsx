/** Colours of the interface that several screens share. */
	spaceGray: "rgb(90, 90, 90)",
	versusBlue: "#1FA5DE",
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
