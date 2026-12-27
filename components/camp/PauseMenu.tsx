import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLanguage } from "@/constants/Localization";
import { HERALD, voiceSetting } from "@/constants/SiegeVoice";
import { buttonsSetting } from "@/constants/SiegeButtons";
import { CrestEditor, MyCrest } from "./CrestEditor";
import { PixelButton, PixelFrame } from "./PixelHud";

/** The realm holds its breath: the scene goes on living behind it, dimmed, and the hour stands still. */
export function PauseMenu({ resume, leave, arms = false, children }: { /** opens on the coat of arms */ arms?: boolean; resume: () => void; leave: () => void; children?: React.ReactNode }) {
	const { t } = useLanguage();
	const buttons = buttonsSetting.useValue();
	const voice = voiceSetting.useValue();
	const [crest, setCrest] = React.useState(arms);
	const item = (id: string, text: string, press: () => void, gold = false) => <PixelButton key={id} testID={"pause-" + id} tone={gold ? "gold" : "slate"} size={44} label={text} text={text} onPress={press} style={{ alignSelf: "stretch" }} />;
	return (
		<View testID="camp-pause" style={styles.veil}>
			{crest ? <CrestEditor done={() => setCrest(false)} /> : <View style={styles.row}>
				<View style={styles.list}>
					{item("resume", t("camp.pause.resume"), resume, true)}
					{item("crest", t("camp.pause.crest"), () => setCrest(true))}
					{item("reins", t(buttons ? "camp.pause.buttons" : "camp.pause.touch"), () => buttonsSetting.set(!buttons))}
					{HERALD && item("voice", t(voice ? "camp.pause.voiceOn" : "camp.pause.voiceOff"), () => voiceSetting.set(!voice))}
					{item("leave", t("camp.pause.leave"), leave)}
				</View>
				<View style={styles.side}>
					{children ?? <MyCrest px={4} />}
					{!buttons && <PixelFrame style={{ padding: 12 }}><Text style={styles.how}>{t("camp.pause.how")}</Text></PixelFrame>}
				</View>
			</View>}
		</View>
	);
}

const styles = StyleSheet.create({
	veil: { ...StyleSheet.absoluteFillObject, backgroundColor: "#0B091252", alignItems: "center", justifyContent: "center", padding: 20 },
	row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 28 },
	list: { width: 280, gap: 10 },
	side: { maxWidth: 300, alignItems: "center", gap: 14 },
	how: { color: "#D9CFE6", fontFamily: "Silkscreen", fontSize: 12, lineHeight: 18 },
});
