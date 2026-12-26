import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { crestOf, crestSetting, DIVISIONS, fieldAt, randomCrest, recolor, SYMBOLS, TINCTURES, tincture, turn, writeCrest, type Crest, type CrestColor } from "@/constants/Crest";
import { SYMBOLS_16 } from "@/constants/CrestSymbols";
import { useLanguage } from "@/constants/Localization";
import { AT_ONCE, PixelButton, PixelFrame } from "./PixelHud";

// The coat of arms of the realm on the pause screen: the shield as it will be, and under the thumb its field, its symbol,
// its three colours and the dice. Every touch is kept at once and is seen on the banners behind.

/** The outline of the shield: how many pixels it is drawn in on each row. */
const W = 24, INSET = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 3, 4, 5, 6, 8, 10];
const H = INSET.length, EDGE = "#171220", LIT = "#C9B083", SHADE = "#715638";

const shaded = (n: number, by: number) => "#" + tincture(n).map((c) => Math.min(255, Math.round(c * by)).toString(16).padStart(2, "0")).join("");
const inside = (x: number, y: number) => y >= 0 && y < H && x >= INSET[y] && x < W - INSET[y];
/** how many pixels in from the outline: 0 the line, 1 the rim, 2 and more the field */
const depth = (x: number, y: number) => {
	if (!inside(x, y)) return -1;
	for (let d = 1; d <= 2; d++) if (!inside(x - d, y) || !inside(x + d, y) || !inside(x, y - d) || !inside(x, y + d)) return d - 1;
	return 2;
};

type Look = Partial<Pick<Crest, "symbol">> & Omit<Crest, "symbol">;
/** One path to a colour, made of runs of pixels. */
function paint(at: (x: number, y: number) => string | null, w: number, h: number) {
	const paths = new Map<string, string>();
	for (let y = 0; y < h; y++) for (let x = 0; x < w;) {
		const color = at(x, y);
		let end = x + 1;
		while (end < w && at(end, y) === color) end++;
		if (color) paths.set(color, (paths.get(color) ?? "") + `M${x} ${y}h${end - x}v1h-${end - x}z`);
		x = end;
	}
	return [...paths];
}
const isSet = (symbol: Crest["symbol"], x: number, y: number) => x >= 0 && y >= 0 && x < 16 && y < 16 && !!((SYMBOLS_16[SYMBOLS.indexOf(symbol)][y] >> (15 - x)) & 1);

function Art({ at, w, h, px }: { at: (x: number, y: number) => string | null; w: number; h: number; px: number }) {
	const paths = useMemo(() => paint(at, w, h), [at, w, h]);
	return <Svg width={w * px} height={h * px} viewBox={`0 0 ${w} ${h}`}>{paths.map(([color, d]) => <Path key={color} d={d} fill={color} />)}</Svg>;
}

/** The shield with the arms on it, `px` to a pixel. Without a symbol it shows how the field is divided. */
export function CrestShield({ division, symbol, a, b, c, px }: Look & { px: number }) {
	const at = useMemo(() => (x: number, y: number) => {
		const d = depth(x, y);
		if (d < 0) return null;
		if (d === 0) return EDGE;
		// the light comes from the upper left, as everywhere in the camp
		if (d === 1) return x < W / 2 && y < H * .6 ? LIT : SHADE;
		const by = x < 4 || y < 3 ? 1.12 : x > W - 6 || y > H - 9 ? .84 : 1;
		if (symbol && isSet(symbol, x - 4, y - 3)) return shaded(c, by);
		return shaded(fieldAt(division, (x + .5) / W, (y + .5) / (H - 2)) ? b : a, by);
	}, [division, symbol, a, b, c]);
	return <Art at={at} w={W} h={H} px={px} />;
}

/** The arms of this realm, wherever the screen shows them. */
export const MyCrest = ({ px }: { px: number }) => <CrestShield {...crestOf(crestSetting.useValue())} px={px} />;

const DICE = ["aaaaaaaaaaa", "abbbbbbbbba", "abccbbbccba", "abccbbbccba", "abbbbbbbbba", "abbbbccbbba", "abbbbccbbba", "abbbbbbbbba", "abccbbbccba", "abccbbbccba", "aaaaaaaaaaa"];
const DICE_COLOR: Record<string, string> = { a: "#6B4A35", b: "#E6D8B8", c: "#2A1C28" };
const dice = (x: number, y: number) => DICE_COLOR[DICE[y][x]];

export function CrestEditor({ done }: { done: () => void }) {
	const { t } = useLanguage();
	const crest = crestOf(crestSetting.useValue());
	const put = (next: Crest) => crestSetting.set(writeCrest(next));
	const { symbol } = crest;
	const mark = useMemo(() => (x: number, y: number) => (isSet(symbol, x, y) ? TINCTURES[0] : null), [symbol]);
	const row = (id: string, text: string, step: (by: 1 | -1) => void, shown: React.ReactNode) => (
		<View style={styles.row}>
			<PixelButton testID={`crest-${id}-back`} icon="left" size={SIZE} label={t("camp.crest.back", { name: text })} onPress={() => step(-1)} />
			<PixelFrame testID={`crest-${id}`} h={SIZE} style={styles.shown}>{shown}</PixelFrame>
			<PixelButton testID={`crest-${id}-next`} icon="right" size={SIZE} label={t("camp.crest.next", { name: text })} onPress={() => step(1)} />
		</View>
	);
	const color = (which: CrestColor) => (
		<Pressable key={which} testID={"crest-color-" + which} accessibilityRole="button" accessibilityLabel={t(`camp.crest.color.${which}`)} {...AT_ONCE} onPress={() => put(recolor(crest, which))}>
			{({ pressed }) => <PixelFrame w={SIZE} h={SIZE} pressed={pressed} style={styles.middle}><View style={{ width: 28, height: 28, borderWidth: 2, borderColor: SHADE, backgroundColor: TINCTURES[crest[which]] }} /></PixelFrame>}
		</Pressable>
	);
	return (
		<View testID="crest-editor" style={styles.editor}>
			<CrestShield {...crest} px={7} />
			<View style={styles.list}>
				{row("division", t("camp.crest.division"), (by) => put({ ...crest, division: turn(DIVISIONS, crest.division, by) }), <CrestShield {...crest} symbol={undefined} px={1.5} />)}
				{row("symbol", t("camp.crest.symbol"), (by) => put({ ...crest, symbol: turn(SYMBOLS, symbol, by) }), <Art at={mark} w={16} h={16} px={2} />)}
				<View style={styles.row}>
					{(["a", "b", "c"] as const).map(color)}
					<Pressable testID="crest-dice" accessibilityRole="button" accessibilityLabel={t("camp.crest.random")} {...AT_ONCE} onPress={() => put(randomCrest())}>
						{({ pressed }) => <PixelFrame tone="gold" w={SIZE} h={SIZE} pressed={pressed} style={styles.middle}><Art at={dice} w={11} h={11} px={2.5} /></PixelFrame>}
					</Pressable>
				</View>
				<PixelButton testID="crest-done" tone="gold" size={44} label={t("camp.crest.done")} text={t("camp.crest.done")} onPress={done} />
			</View>
		</View>
	);
}

const SIZE = 48;
const styles = StyleSheet.create({
	editor: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 28 },
	list: { width: 222, gap: 10 },
	row: { flexDirection: "row", justifyContent: "space-between" },
	shown: { width: 110, alignItems: "center", justifyContent: "center" },
	middle: { alignItems: "center", justifyContent: "center" },
});
