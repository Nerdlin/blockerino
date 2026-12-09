import { useCallback, useEffect, useRef } from "react";
import { supabase } from "@/constants/Supabase";
import { useLanguage } from "@/constants/Localization";
import { gameAlert } from "@/constants/GameDialog";
import { fetchChestState } from "@/constants/Chests";
import { capturePendingReferral, clearPendingReferral, getPendingReferral, redeemReferral } from "@/constants/Referral";

/**
 * An invitation link (/?ref=CODE) is remembered when the web game opens; as soon as the player has a real account the
 * code is redeemed once and the player is told about the key. Rejections other than "try again" drop the code.
 */
export default function ReferralHost() {
	const { t } = useLanguage();
	const running = useRef(false);
	const textRef = useRef(t);
	textRef.current = t;

	const attempt = useCallback(async () => {
		if (running.current) return;
		running.current = true;
		try {
			const code = await getPendingReferral();
			if (!code) return;
			const status = await redeemReferral(code);
			if (status === "no_account" || status === "failed") return;
			await clearPendingReferral();
			if (status === "ok") {
				void fetchChestState();
				gameAlert(textRef.current("ref.okTitle"), textRef.current("ref.ok"));
			}
		} finally {
			running.current = false;
		}
	}, []);

	useEffect(() => {
		void capturePendingReferral().then(() => attempt());
		const { data } = supabase.auth.onAuthStateChange((event) => {
			if (event === "SIGNED_IN") void attempt();
		});
		return () => data.subscription.unsubscribe();
	}, [attempt]);

	return null;
}
