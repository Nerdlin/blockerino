import React from "react";
import { Pressable, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { AT_ONCE, HUD_TONES, PixelFrame, PixelIcon, type HudTone } from "./PixelHud";

// The shop of the Siege speaks the language of its buttons: the same bronze frames with stepped corners, the same pixel face.

/** A shelf: whatever is told or sold about one thing stands on it. */
export function ShopPlate({ children, tone = "slate", testID, style }: { children: React.ReactNode; tone?: HudTone; testID?: string; style?: StyleProp<ViewStyle> }) {
	return <PixelFrame testID={testID} tone={tone} style={[{ width: "100%", padding: 11 }, style]}>{children}</PixelFrame>;
}

/** The three rooms of the shop, over the whole width of the plates below them. */
export function ShopTabs<T extends string>({ items, value, onChange }: { items: readonly { key: T; label: string }[]; value: T; onChange: (key: T) => void }) {
	return <View style={{ width: "100%", flexDirection: "row", gap: 6 }}>
		{items.map(({ key, label }) => {
			const on = key === value;
			return <Pressable key={key} testID={"camp-tab-" + key} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label} {...AT_ONCE} onPress={() => onChange(key)} style={{ flex: 1 }}>
				{({ pressed }) => <PixelFrame tone={on ? "gold" : "slate"} pressed={pressed} style={{ height: 44, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 }}>
					<Text numberOfLines={1} style={{ fontFamily: "SilkscreenBold", fontSize: 13, color: on ? HUD_TONES.gold.text : "#B9AFC6" }}>{label}</Text>
				</PixelFrame>}
			</Pressable>;
		})}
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
