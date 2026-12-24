import React from "react";
import { Pressable, Text, View } from "react-native";
import { AT_ONCE, HUD_GLYPHS, HUD_TONES, PixelFrame, PixelIcon, type HudTone } from "./PixelHud";

// The one button at the bottom of the Siege: what can be done here and now. A picture, one short word and, below it, on what.
// It is on the screen only while the action would work: riding through a quiet camp leaves the bottom of the picture empty.

export type ActionIcon = "coin" | "swords" | "flame" | "chest" | "gem" | "ship" | "horse" | "wing" | "shield";

export { AT_ONCE };
export const ACTION_GLYPHS: Pick<typeof HUD_GLYPHS, ActionIcon> = HUD_GLYPHS;

const TONES = { pay: "pay", short: "short", fight: "danger", find: "find" } as const satisfies Record<string, HudTone>;
export type ActionTone = keyof typeof TONES;

type Props = {
	icon: ActionIcon; title: string; /** on what, in small letters */ detail?: string; tone: ActionTone; label: string;
	/** pressed in: held, or the blow is on its way */ active?: boolean; big?: boolean; /** beside another button instead of the middle */ place?: object;
	testID?: string; onPress?: () => void; onPressIn?: () => void; onPressOut?: () => void; children?: React.ReactNode;
};

export function ActionButton({ icon, title, detail, tone, label, active, big, place, testID, onPress, onPressIn, onPressOut, children }: Props) {
	const c = HUD_TONES[TONES[tone]];
	return (
		<Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} {...AT_ONCE} {...{ onPress, onPressIn, onPressOut }}
			style={{ position: "absolute", ...(place ?? { bottom: 5, alignSelf: "center" as const }), maxWidth: "72%" }}>
			{({ pressed }) => (
				<PixelFrame tone={TONES[tone]} pressed={pressed || active}
					style={[{ minHeight: big ? 56 : 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: big ? 14 : 11, paddingTop: 6, paddingBottom: children ? 10 : 6 },
						(pressed || active) && { transform: [{ translateY: 2 }] }]}>
					<PixelIcon name={icon} size={big ? 36 : 27} />
					<View style={{ flexShrink: 1 }}>
						<Text numberOfLines={1} style={{ color: c.text, fontFamily: "SilkscreenBold", fontSize: big ? 17 : 14 }}>{title}</Text>
						{!!detail && <Text numberOfLines={1} style={{ color: "#D9CFE6", fontFamily: "Silkscreen", fontSize: big ? 11 : 9 }}>{detail}</Text>}
					</View>
					{children}
				</PixelFrame>
			)}
		</Pressable>
	);
}
