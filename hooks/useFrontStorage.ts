import { useEffect } from "react";
import { useStore } from "jotai";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getAccountSession, isAnonymousSession } from "@/constants/AccountSession";
import { supabase } from "@/constants/Supabase";
import { viewAtom } from "@/constants/CampStore";
import { SIEGE_ENABLED } from "@/constants/SiegeFlag";
import { connectFront } from "@/constants/FrontStorage";

export function useFrontStorage() {
	const store = useStore();
	useEffect(() => {
		if (!SIEGE_ENABLED) return;
		const connection = connectFront(store, AsyncStorage);
		let live = true;
		let changed = false;
		let loading = true;
		let owner: string | null | undefined;
		const reward = () => {
			const view = store.get(viewAtom);
			if (loading || !view || view.meta.signedIn !== !!owner) return;
			connection.setRewardExpiry(view.camp.caveUntil ?? 0);
		};
		const switchTo = async (next: string | null) => {
			if (!live || next === owner) return;
			owner = next;
			loading = true;
			await connection.switchPlayer(next);
			if (!live || owner !== next) return;
			loading = false;
			reward();
		};
		const stop = store.sub(viewAtom, reward);
		const { data } = supabase.auth.onAuthStateChange((event, session) => {
			if (event !== "SIGNED_IN" && event !== "SIGNED_OUT") return;
			changed = true;
			void switchTo(isAnonymousSession(session) ? null : session?.user.id ?? null);
		});
		void getAccountSession().then(({data}) => {
			if (!changed) void switchTo(data.session?.user.id ?? null);
		}).catch(() => { if (!changed) void switchTo(null); });
		return () => {
			live = false;
			stop();
			data.subscription.unsubscribe();
			connection.close();
		};
	}, [store]);
}
