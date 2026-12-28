import React, { useEffect, useRef } from "react";
import { onOffer, onRein } from "@/constants/Reins";
import { Caption, useClean } from "./Reins";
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
	/** the key that does the same, drawn as a key; `held` when it is to be held */ keys?: string;
	/** pressed in: held, or the blow is on its way */ active?: boolean; big?: boolean; /** beside another button instead of the middle */ place?: object;
	/** on a clean screen: what the finger does for it. A blow is a touch, the rest is paid or taken by a finger that lies still */ by?: "tap" | "pull" | -1 | 1;
	/** on a clean screen: something else says what to do */ mute?: boolean; /** on a clean screen: the words do not fade while he stands here */ stay?: boolean;
	testID?: string; onPress?: () => void; onPressIn?: () => void; onPressOut?: () => void; children?: React.ReactNode;
};

/** A key of the keyboard: what is pressed instead of the button. */
export function KeyCap({ text, big }: { text: string; big?: boolean }) {
	const size = big ? 26 : 22;
	return <View testID="key-cap" style={{ minWidth: size, height: size, paddingHorizontal: 5, alignItems: "center", justifyContent: "center", backgroundColor: "#F0E6D2", borderBottomWidth: 3, borderRightWidth: 2, borderColor: "#9A8468" }}>
		<Text style={{ color: "#2A1C28", fontFamily: "SilkscreenBold", fontSize: big ? 14 : 12, lineHeight: big ? 18 : 15 }}>{text}</Text>
	</View>;
}

export function ActionButton(props: Props) {
	const { icon, title, detail, tone, label, keys, active, big, place, testID, mute, stay, onPress, onPressIn, onPressOut, children } = props;
	const clean = useClean(), by = props.by ?? (tone === "fight" && onPress ? "tap" : "pull");
	const act = useRef(props);
	act.current = props;
	useEffect(() => {
		if (!clean) return;
		let down = false;
		const press = (on: boolean) => {
			const { onPress: click, onPressIn: hold, onPressOut: letGo } = act.current;
			if (on && !down) { down = true; hold?.(); if (!hold) click?.(); }
			else if (!on && down) { down = false; letGo?.(); }
		};
		const off = onRein((rein) => {
			if (by === "tap") { if (rein.t === "tap") { press(true); press(false); } }
			else if (by === "pull") {
				if (rein.t === "pull") press(rein.on);
				// a touch throws one coin, or takes what costs none
				else if (rein.t === "tap") { press(true); press(false); }
			}
			else if (rein.t === "ride") press(rein.dir === by);
		});
		return () => { off(); press(false); };
	}, [clean, by]);
	// what he cannot pay for does not stop a hand that leads the horse
	const waits = clean && by === "pull" && tone !== "short";
	useEffect(() => (waits ? onOffer() : undefined), [waits]);
	const c = HUD_TONES[TONES[tone]];
	// the action keeps its name for whoever reads the screen aloud, and a few words for the eyes
	if (clean) return <>
		<Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} pointerEvents="none" {...{ onPress, onPressIn, onPressOut }} style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} />
		{!mute && <Caption text={detail && (tone === "pay" || (tone === "find" && icon === "gem" && !!onPressIn)) ? detail : title} detail={tone === "short" ? detail : tone === "find" && icon === "gem" && !!onPressIn ? title : undefined} keys={keys} big={big} stay={stay || (tone === "fight")} />}
	</>;
	return (
		<Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} {...AT_ONCE} {...{ onPress, onPressIn, onPressOut }}
			style={{ position: "absolute", ...(place ?? { bottom: 5, alignSelf: "center" as const }), maxWidth: "72%" }}>
			{({ pressed }) => (
				<PixelFrame tone={TONES[tone]} pressed={pressed || active}
					style={[{ minHeight: big ? 56 : 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: big ? 14 : 11, paddingTop: 6, paddingBottom: children ? 10 : 6 },
						(pressed || active) && { transform: [{ translateY: 2 }] }]}>
					<PixelIcon name={icon} size={big ? 36 : 27} />
					<View style={{ flexShrink: 1 }}>
						<Text numberOfLines={1} style={{ color: c.text, fontFamily: "SilkscreenBold", fontSize: big ? 18 : 15 }}>{title}</Text>
						{!!detail && <Text numberOfLines={1} style={{ color: "#E4DAF0", fontFamily: "Silkscreen", fontSize: big ? 14 : 12 }}>{detail}</Text>}
					</View>
					{!!keys && <KeyCap text={keys} big={big} />}
					{children}
				</PixelFrame>
			)}
		</Pressable>
	);
}
