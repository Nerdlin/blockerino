import { useEffect } from "react";
import { AppState, Platform } from "react-native";
import { useStore } from "jotai";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getAccountSession, isAnonymousSession } from "@/constants/AccountSession";
import { supabase } from "@/constants/Supabase";
import { connectCampSync, loadCamp, onCampChange, viewAtom } from "@/constants/CampStore";
import { CAMP_SNAPSHOT_VERSION, keepSnapshot } from "@/constants/CampSnapshot";
import { frontAtom } from "@/constants/CampFront";
import { restingMonarch } from "@/constants/Monarch";
import { packFront } from "@/siege-engine/phone/bridge";
import { campLoadingAtom, flushScene } from "@/constants/CampStay";
import { SIEGE_ENABLED } from "@/constants/SiegeFlag";
import { connectFront } from "@/constants/FrontStorage";
import { recordAchievementProgress } from "@/constants/Achievements";
import { deedsBetween } from "@/constants/SiegeDeeds";
import { noteEndless } from "@/constants/EndlessRecord";

/** The second copy of the camp is written so long after the last change. */
const COPY_MS = 2500;

export function useFrontStorage() {
	const store = useStore();
	useEffect(() => {
		if (!SIEGE_ENABLED) return;
		const connection = connectFront(store, AsyncStorage);
		store.set(campLoadingAtom, true);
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
			store.set(campLoadingAtom, true);
			await connection.switchPlayer(next).catch(() => undefined);
			if (!live || owner !== next) return;
			loading = false;
			store.set(campLoadingAtom, false);
			reward();
			// what an earlier evening without a connection has left to tell
			sync.now();
		};
		const sync = connectCampSync();
		const stop = store.sub(viewAtom, reward);
		const { data } = supabase.auth.onAuthStateChange((event, session) => {
			if (event !== "SIGNED_IN" && event !== "SIGNED_OUT") return;
			changed = true;
			void switchTo(isAnonymousSession(session) ? null : session?.user.id ?? null);
		});
		// the player this device knows: a start without a network must not wait for a server to find his island
		void getAccountSession({ saved: true }).then(({data}) => {
			if (!changed) void switchTo(data.session?.user.id ?? null);
		}).catch(() => { if (!changed) void switchTo(null); });

		let later: ReturnType<typeof setTimeout> | undefined;
		const copy = async () => {
			clearTimeout(later);
			later = undefined;
			if (loading || owner === undefined) return;
			const whose = owner, front = store.get(frontAtom), camp = await loadCamp();
			if (whose !== owner) return;
			await keepSnapshot(AsyncStorage, whose, { v: CAMP_SNAPSHOT_VERSION, at: Date.now(), camp, expedition: packFront(front), monarch: restingMonarch(whose ?? "guest", camp.hero, front.steed), peerMonarch: null });
		};
		const soon = () => { later ??= setTimeout(() => void copy(), COPY_MS); };
		// what is done on the island counts for the achievements and opens the Legends; a save being read is not a deed
		let seen = store.get(frontAtom);
		const stopDeeds = store.sub(frontAtom, () => {
			const was = seen;
			seen = store.get(frontAtom);
			const deeds = loading || store.get(campLoadingAtom) ? null : deedsBetween(was, seen);
			if (deeds) void recordAchievementProgress(deeds);
			if (!loading && !store.get(campLoadingAtom)) void noteEndless(was, seen);
		});
		const stopFront = store.sub(frontAtom, soon), stopCamp = onCampChange(soon), stopView = store.sub(viewAtom, soon);
		// the app goes away, perhaps for good: whatever a scene still has to itself is written now
		const leave = () => {
			flushScene();
			void copy();
		};
		const app = AppState.addEventListener("change", (state) => {
			if (state === "active") sync.now();
			else leave();
		});
		const web = Platform.OS === "web" && typeof window !== "undefined";
		if (web) {
			window.addEventListener("online", sync.now);
			window.addEventListener("pagehide", leave);
		}
		return () => {
			live = false;
			stop();
			stopFront();
			stopDeeds();
			stopCamp();
			stopView();
			clearTimeout(later);
			app.remove();
			if (web) {
				window.removeEventListener("online", sync.now);
				window.removeEventListener("pagehide", leave);
			}
			sync.close();
			data.subscription.unsubscribe();
			connection.close();
		};
	}, [store]);
}
