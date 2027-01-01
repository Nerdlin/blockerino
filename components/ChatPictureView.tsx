import React, { useEffect, useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import PixelLoader from "@/components/PixelLoader";
import { chatPictureUrl } from "@/constants/ChatImage";
import { useLanguage } from "@/constants/Localization";

const MAX_WIDTH = 200;
const MAX_HEIGHT = 240;

/** A picture inside a message; a tap opens it over the whole screen. */
export default function ChatPictureView({ path, onLongPress }: { path: string; onLongPress?: () => void }) {
	const { t } = useLanguage();
	const [url, setUrl] = useState<string | null>(null);
	const [failed, setFailed] = useState(false);
	const [ratio, setRatio] = useState(1);
	const [open, setOpen] = useState(false);

	useEffect(() => {
		let active = true;
		setFailed(false);
		void chatPictureUrl(path).then((link) => {
			if (!active) return;
			if (link) setUrl(link);
			else setFailed(true);
		});
		return () => { active = false; };
	}, [path]);

	const width = Math.min(MAX_WIDTH, MAX_HEIGHT * ratio);
	if (failed) return <View style={[styles.frame, styles.empty]}><Text style={styles.failed}>{t("chat.pictureFailed")}</Text></View>;
	if (!url) return <View style={[styles.frame, styles.empty]}><PixelLoader size="small" color="#FFFFFF" /></View>;
	return (
		<>
			<Pressable onPress={() => setOpen(true)} onLongPress={onLongPress} accessibilityRole="imagebutton" accessibilityLabel={t("chat.picture")}>
				<Image
					source={{ uri: url }}
					style={[styles.frame, { width, height: width / ratio }]}
					resizeMode="cover"
					onLoad={(event) => {
						// The web version reports the size on the element, the phone in `source`.
						const native = event.nativeEvent as unknown as { source?: { width: number; height: number }; target?: { naturalWidth?: number; naturalHeight?: number } };
						const w = native.source?.width ?? native.target?.naturalWidth ?? 0;
						const h = native.source?.height ?? native.target?.naturalHeight ?? 0;
						if (w > 0 && h > 0) setRatio(Math.min(2.5, Math.max(0.4, w / h)));
					}}
					onError={() => setFailed(true)}
				/>
			</Pressable>
			<Modal visible={open} transparent statusBarTranslucent animationType="fade" onRequestClose={() => setOpen(false)}>
				<Pressable style={styles.full} onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel={t("chat.pictureClose")}>
					<Image source={{ uri: url }} style={styles.fullImage} resizeMode="contain" />
				</Pressable>
			</Modal>
		</>
	);
}

const styles = StyleSheet.create({
	frame: { borderRadius: 6, marginBottom: 2 },
	empty: { width: 140, height: 90, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.08)" },
	failed: { fontFamily: "Silkscreen", fontSize: 10, color: "rgba(255,255,255,0.6)", textAlign: "center", padding: 6 },
	full: { flex: 1, backgroundColor: "rgba(0,0,0,0.92)", padding: 12 },
	fullImage: { flex: 1, width: "100%" },
});
