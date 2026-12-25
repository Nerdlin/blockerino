import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { PixelEmoji } from "@/components/PixelEmoji";
import StylizedButton from "@/components/StylizedButton";
import { CHAT_LOOK, CHAT_TONES, type ChatTone } from "@/constants/ChatLook";

/** A button of the messenger: muted, with a thin frame of its own colour. */
export function ChatButton({ tone, style, textStyle, ...rest }: { tone: ChatTone; text: string; onClick: () => void; disabled?: boolean; style?: object; textStyle?: object }) {
	const { fill, border, text } = CHAT_TONES[tone];
	return <StylizedButton {...rest} backgroundColor={fill} borderColor={border} style={style} textStyle={[{ color: text }, textStyle]} />;
}

/** What a list shows while there is nothing in it. */
export function EmptyCard({ emoji, title, text }: { emoji: string; title: string; text?: string }) {
	return (
		<View style={styles.card}>
			<View style={styles.icon}><PixelEmoji emoji={emoji} size={36} /></View>
			<Text style={styles.title}>{title}</Text>
			{!!text && <Text style={styles.text}>{text}</Text>}
		</View>
	);
}

/** The day the messages under it were written on. */
export function DayPlate({ text }: { text: string }) {
	return (
		<View style={styles.day}>
			<Text testID="chat-day" accessibilityRole="header" style={styles.dayText}>{text}</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	day: { alignSelf: "center", marginTop: 6, marginBottom: 10, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10, borderWidth: 1, borderColor: CHAT_LOOK.border, backgroundColor: CHAT_LOOK.raised },
	dayText: { fontFamily: "Silkscreen", fontSize: 10, lineHeight: 14, color: CHAT_LOOK.muted, textAlign: "center" },
	card: { alignSelf: "stretch", alignItems: "center", gap: 8, paddingVertical: 22, paddingHorizontal: 18, borderRadius: 12, borderWidth: 1, borderColor: CHAT_LOOK.border, backgroundColor: CHAT_LOOK.card },
	icon: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center", backgroundColor: CHAT_LOOK.raised, marginBottom: 2 },
	title: { fontFamily: "SilkscreenBold", fontSize: 13, color: CHAT_LOOK.text, textAlign: "center" },
	text: { fontFamily: "Silkscreen", fontSize: 11, lineHeight: 17, color: CHAT_LOOK.muted, textAlign: "center", maxWidth: 320 },
});
