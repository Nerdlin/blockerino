import React from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { newVillage, type DuoSave } from "@/constants/DuoSession";
import type { DuoEntry } from "./CoopScene";
import { useLanguage } from "@/constants/Localization";
import { buttonsSetting } from "@/constants/SiegeButtons";
import { CrestEditor, MyCrest } from "./CrestEditor";
import { PixelButton, PixelFrame } from "./PixelHud";

/** The realm holds its breath: the scene goes on living behind it, dimmed, and the hour stands still. */
export function PauseMenu({ resume, leave, arms = false, coop, duo, ride, abandon, children }: { /** the village for two he is in */ coop?: DuoEntry; /** the one this device knows */ duo?: DuoSave | null; /** rides there, or back to his own camp */ ride?: (entry?: DuoEntry) => void; /** leaves it for good */ abandon?: () => void; /** opens on the coat of arms */ arms?: boolean; resume: () => void; leave: () => void; children?: React.ReactNode }) {
	const { t } = useLanguage();
	const buttons = buttonsSetting.useValue();
	const [crest, setCrest] = React.useState(arms), [two, setTwo] = React.useState(false);
	const item = (id: string, text: string, press: () => void, gold = false) => <PixelButton key={id} testID={"pause-" + id} tone={gold ? "gold" : "slate"} size={44} label={text} text={text} onPress={press} style={{ alignSelf: "stretch" }} />;
	return (
		<View testID="camp-pause" style={styles.veil}>
			{crest ? <CrestEditor done={() => setCrest(false)} /> : two && ride ? <Together item={item} duo={duo} ride={ride} abandon={abandon} back={() => setTwo(false)} /> : <View style={styles.row}>
				<View style={styles.list}>
					{item("resume", t("camp.pause.resume"), resume, true)}
					{!!ride && (coop ? item("alone", t("camp.coop.leave"), () => ride()) : item("together", t("camp.coop.title"), () => setTwo(true)))}
					{item("crest", t("camp.pause.crest"), () => setCrest(true))}
					{item("reins", t(buttons ? "camp.pause.buttons" : "camp.pause.touch"), () => buttonsSetting.set(!buttons))}
					{item("leave", t("camp.pause.leave"), leave)}
				</View>
				<View style={styles.side}>
					{coop ? <PixelFrame style={{ paddingVertical: 10, paddingHorizontal: 18, alignItems: "center" }}><Text style={styles.how}>{t("camp.coop.code")}</Text><Text selectable testID="coop-code" style={styles.code}>{coop.save.code}</Text></PixelFrame> : children ?? <MyCrest px={4} />}
					{!buttons && <PixelFrame style={{ padding: 12 }}><Text style={styles.how}>{t("camp.pause.how")}</Text></PixelFrame>}
				</View>
			</View>}
		</View>
	);
}

/** Digits: they are the same on every keyboard, whatever language it is in. */
const CODE = 6;
/** The village for two: a new one, the friend's by the code he told, or the one they have already. It is left only after a second word. */
function Together({ item, duo, ride, abandon, back }: { item: (id: string, text: string, press: () => void, gold?: boolean) => React.ReactNode; duo?: DuoSave | null; ride: (entry: DuoEntry) => void; abandon?: () => void; back: () => void }) {
	const { t } = useLanguage();
	const [code, setCode] = React.useState(""), [sure, setSure] = React.useState(false);
	const go = () => { if (code.length === CODE) ride({ save: newVillage(code), guest: true }); };
	return <View testID="camp-together" style={styles.row}>
		<View style={styles.list}>
			{sure ? <>
				{item("abandon-sure", t("camp.coop.abandonSure"), () => { setSure(false); abandon?.(); })}
				{item("abandon-no", t("camp.coop.stay"), () => setSure(false), true)}
			</> : duo ? <>
				{item("ours", t("camp.coop.ours"), () => ride({ save: duo }), true)}
				{item("abandon", t("camp.coop.abandon"), () => setSure(true))}
				{item("back", t("camp.coop.back"), back)}
			</> : <>
				{item("host", t("camp.coop.host"), () => ride({ save: newVillage() }), true)}
				<TextInput testID="coop-input" accessibilityLabel={t("camp.coop.enter")} placeholder={t("camp.coop.enter")} placeholderTextColor="#9A8FB0" value={code} maxLength={CODE} keyboardType="number-pad" inputMode="numeric" returnKeyType="go" autoCorrect={false}
					onChangeText={(text) => setCode(text.replace(/\D/g, "").slice(0, CODE))} onSubmitEditing={go} style={styles.input} />
				{code.length === CODE && item("join", t("camp.coop.join"), go, true)}
				{item("back", t("camp.coop.back"), back)}
			</>}
		</View>
		<View style={styles.side}>
			{!!duo && !sure && <PixelFrame style={{ paddingVertical: 10, paddingHorizontal: 18, alignItems: "center" }}><Text style={styles.how}>{t("camp.coop.code")}</Text><Text selectable style={styles.code}>{duo.code}</Text></PixelFrame>}
			<PixelFrame style={{ padding: 12 }}><Text style={styles.how}>{t(sure ? "camp.coop.abandonHow" : "camp.coop.how")}</Text></PixelFrame>
		</View>
	</View>;
}

const styles = StyleSheet.create({
	code: { color: "#FFD76A", fontFamily: "Silkscreen", fontSize: 26, letterSpacing: 4 },
	input: { height: 44, paddingHorizontal: 12, backgroundColor: "#1C1730", borderWidth: 2, borderColor: "#5B4E78", color: "#F4E9D2", fontFamily: "Silkscreen", fontSize: 15, textAlign: "center" },
	veil: { ...StyleSheet.absoluteFillObject, backgroundColor: "#0B091252", alignItems: "center", justifyContent: "center", padding: 20 },
	row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 28 },
	list: { width: 280, gap: 10 },
	side: { maxWidth: 300, alignItems: "center", gap: 14 },
	how: { color: "#D9CFE6", fontFamily: "Silkscreen", fontSize: 12, lineHeight: 18 },
});
