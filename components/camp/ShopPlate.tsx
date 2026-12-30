import React from "react";
import { Pressable, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { AT_ONCE, HUD_TONES, PixelFrame, PixelIcon, type HudIconName, type HudTone } from "./PixelHud";

// The shop of the Siege speaks the language of its buttons: the same bronze frames with stepped corners, the same pixel face.

/** A shelf: whatever is told or sold about one thing stands on it. */
export function ShopPlate({ children, tone = "slate", testID, style }: { children: React.ReactNode; tone?: HudTone; testID?: string; style?: StyleProp<ViewStyle> }) {
	return <PixelFrame testID={testID} tone={tone} style={[{ width: "100%", padding: 11 }, style]}>{children}</PixelFrame>;
}

/** The rooms of a screen, over the whole width of the plates below them: the one that is open is framed in gold. */
export function ShopTabs<T extends string>({ items, value, onChange, idPrefix = "camp-tab-" }: {
	items: readonly { key: T; label: string; icon?: HudIconName; testID?: string; noteID?: string }[]; value: T; onChange: (key: T) => void; idPrefix?: string;
}) {
	return <View style={{ width: "100%", flexDirection: "row", gap: 4 }}>
		{items.map(({ key, label, icon, testID, noteID }) => {
			const on = key === value;
			return <Pressable key={key} testID={testID ?? idPrefix + key} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} {...AT_ONCE} onPress={() => onChange(key)} style={{ flex: 1 }}>
				{({ pressed }) => <PixelFrame tone={on ? "gold" : "slate"} pressed={pressed} style={{ minHeight: icon ? 50 : 40, alignItems: "center", justifyContent: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 6 }}>
					{!!icon && <View style={{ opacity: on ? 1 : 0.55 }}><PixelIcon name={icon} size={18} /></View>}
					<Text testID={noteID} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: "SilkscreenBold", fontSize: icon ? 10 : 12, color: on ? HUD_TONES.gold.text : "#B9AFC6" }}>{label}</Text>
				</PixelFrame>}
			</Pressable>;
		})}
	</View>;
}

/** A line of a screen that opens something: its picture, its name, and on the right how it stands. */
export function ShopRow({ icon, title, note, titleColor = HUD_TONES.slate.text, noteID, titleID, testID, onPress, expanded, tone = "slate" }: {
	icon: React.ReactNode; title: string; note?: string; titleColor?: string; noteID?: string; titleID?: string;
	testID?: string; onPress: () => void; expanded?: boolean; tone?: HudTone;
}) {
	return <Pressable testID={testID} accessibilityRole="button" accessibilityState={expanded === undefined ? undefined : { expanded }} {...AT_ONCE} onPress={onPress} style={{ width: "100%" }}>
		{({ pressed }) => <PixelFrame tone={tone} pressed={pressed} style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 8 }}>
			{icon}
			<Text testID={titleID} style={{ flex: 1, fontFamily: "SilkscreenBold", fontSize: 12, lineHeight: 15, color: titleColor }}>{title}</Text>
			{!!note && <Text testID={noteID} style={{ flexShrink: 1, fontFamily: "Silkscreen", fontSize: 10, textAlign: "right", color: "#B9AFC6" }}>{note}</Text>}
			<PixelIcon name="right" size={9} />
		</PixelFrame>}
	</Pressable>;
}

/** The name of a shelf between two bronze rules. */
export function SectionHead({ title, color = HUD_TONES.gold.text }: { title: string; color?: string }) {
	return <View style={{ width: "100%", flexDirection: "row", alignItems: "center", gap: 8 }}>
		<View style={RULE} />
		<Text style={{ flexShrink: 1, fontFamily: "SilkscreenBold", fontSize: 14, textAlign: "center", color }}>{title}</Text>
		<View style={RULE} />
	</View>;
}
const RULE = { flex: 1, minWidth: 12, height: 2, backgroundColor: HUD_TONES.slate.shade } as const;

/** How far along a thing is: a bar in a sunk track. `share` is 0 to 1. */
export function Meter({ share, color = HUD_TONES.gold.lit, testID }: { share: number; color?: string; testID?: string }) {
	return <View style={{ alignSelf: "stretch", height: 10, borderWidth: 2, borderColor: HUD_TONES.slate.outline, backgroundColor: "#0D0B14" }}>
		<View testID={testID} style={{ height: 6, width: `${Math.round(Math.max(0, Math.min(1, share)) * 100)}%` as `${number}%`, backgroundColor: color }} />
	</View>;
}

/** A price, or what is done with a thing one has already. */
export function ShopButton({ label, text, detail, big, price, short, tone, onPress, testID, style, disabled }: {
	/** a second, quieter line */ detail?: string; /** the first thing to do on its screen */ big?: boolean;
	/** for the reader of the screen */ label?: string; text: string; /** a coin is drawn before the number */ price?: boolean; /** there is not enough for it */ short?: boolean;
	tone?: HudTone; onPress?: () => void; testID?: string; style?: StyleProp<ViewStyle>; disabled?: boolean;
}) {
	const name = tone ?? (short ? "short" : "pay");
	return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label ?? text} disabled={disabled} {...AT_ONCE} onPress={onPress} hitSlop={4} style={style}>
		{({ pressed }) => <PixelFrame tone={name} pressed={pressed} style={{ minHeight: big ? 62 : 40, minWidth: 74, flexDirection: detail ? "column" : "row", alignItems: "center", justifyContent: "center", gap: detail ? 2 : 6, paddingHorizontal: 10, paddingVertical: detail ? 6 : 0 }}>
			{price && <PixelIcon name="coin" size={18} />}
			<Text numberOfLines={1} style={{ fontFamily: "SilkscreenBold", fontSize: big ? 20 : 13, color: HUD_TONES[name].text }}>{text}</Text>
			{!!detail && <Text numberOfLines={2} style={{ fontFamily: "Silkscreen", fontSize: 11, lineHeight: 14, textAlign: "center", color: HUD_TONES[name].text, opacity: 0.85 }}>{detail}</Text>}
		</PixelFrame>}
	</Pressable>;
}
