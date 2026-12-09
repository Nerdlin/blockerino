import { Clipboard, Platform, Share } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./Supabase";
import { getAccountSession } from "./AccountSession";
import { SITE } from "./JoinLink";
import { playStoreUrl } from "./PlayStore";

// Invite a friend: a short code (and a link built from it). A new player enters it once and both get a key.
// Migration 20261209100000_referrals.

const PENDING_KEY = "REFERRAL_PENDING_CODE";

export interface MyReferral {
	code: string;
	joined: number;
	rewarded: number;
	cap: number;
	redeemed: boolean;
}

export type RedeemStatus = "ok" | "bad_code" | "own_code" | "already" | "too_old" | "no_account" | "failed";

export function normalizeReferralCode(value: string | null | undefined): string | null {
	const code = (value ?? "").trim().toUpperCase();
	return /^[A-Z0-9]{6}$/.test(code) ? code : null;
}

export function buildReferralLink(code: string): string {
	return `${SITE}/?ref=${encodeURIComponent(code)}`;
}

/** The code from the web game's address (?ref=CODE), kept until the player has an account; the address is cleaned. */
export async function capturePendingReferral(): Promise<void> {
	if (Platform.OS !== "web" || typeof window === "undefined" || !window.location) return;
	try {
		const url = new URL(window.location.href);
		const code = normalizeReferralCode(url.searchParams.get("ref"));
		if (!code) return;
		await AsyncStorage.setItem(PENDING_KEY, code);
		url.searchParams.delete("ref");
		window.history.replaceState(null, "", url.toString());
	} catch {
		// a lost code only means the player types it in
	}
}

export async function getPendingReferral(): Promise<string | null> {
	try {
		return normalizeReferralCode(await AsyncStorage.getItem(PENDING_KEY));
	} catch {
		return null;
	}
}

export async function clearPendingReferral(): Promise<void> {
	try {
		await AsyncStorage.removeItem(PENDING_KEY);
	} catch {
		// nothing to do
	}
}

export async function fetchMyReferral(): Promise<MyReferral | null> {
	try {
		const { data: { session } } = await getAccountSession();
		if (!session?.user) return null;
		const { data, error } = await supabase.rpc("my_referral");
		if (error || !data || typeof data !== "object") return null;
		const row = data as Record<string, unknown>;
		if (row.status !== "ok" || typeof row.code !== "string") return null;
		const num = (v: unknown) => (typeof v === "number" ? v : 0);
		return { code: row.code, joined: num(row.joined), rewarded: num(row.rewarded), cap: num(row.cap) || 10, redeemed: row.redeemed === true };
	} catch {
		return null;
	}
}

export async function redeemReferral(code: string): Promise<RedeemStatus> {
	const clean = normalizeReferralCode(code);
	if (!clean) return "bad_code";
	try {
		const { data: { session } } = await getAccountSession();
		if (!session?.user) return "no_account";
		const { data, error } = await supabase.rpc("redeem_referral", { p_code: clean });
		if (error || !data || typeof data !== "object") return "failed";
		const status = (data as Record<string, unknown>).status;
		const known: RedeemStatus[] = ["ok", "bad_code", "own_code", "already", "too_old", "no_account"];
		return known.includes(status as RedeemStatus) ? (status as RedeemStatus) : "failed";
	} catch {
		return "failed";
	}
}

/** Shares the invitation: the code, the web link and the Play link. "copied" when it went to the clipboard. */
export async function shareReferral(code: string, message: string): Promise<"shared" | "copied" | "failed"> {
	const link = buildReferralLink(code);
	const text = `${message}\n${link}\n${playStoreUrl("referral")}`;
	try {
		if (Platform.OS === "web") {
			const nav = typeof navigator !== "undefined" ? (navigator as Navigator & { share?: (data: ShareData) => Promise<void> }) : undefined;
			if (nav?.share) {
				await nav.share({ text: message, url: link });
				return "shared";
			}
			Clipboard.setString(text);
			return "copied";
		}
		await Share.share({ message: text });
		return "shared";
	} catch {
		try {
			Clipboard.setString(text);
			return "copied";
		} catch {
			return "failed";
		}
	}
}
