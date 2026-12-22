// The game as a Telegram Mini App. Telegram opens the web build with the launch data in the URL hash
// (#tgWebAppData=<signed query string>&tgWebAppVersion=...). We send that signed string to the telegram-auth
// function, which checks it against the bot token and answers with a one-time login token.
import { Platform } from "react-native";
import { supabase } from "./Supabase";

const SDK_URL = "https://telegram.org/js/telegram-web-app.js";

/** The signed launch data from a URL hash, or null when the page was not opened by Telegram. */
export function telegramInitDataFromHash(hash: string): string | null {
	const params = new URLSearchParams(hash.replace(/^#/, ""));
	const data = params.get("tgWebAppData");
	return data && data.includes("hash=") ? data : null;
}

/** True when this page was opened as a Telegram Mini App (web only). */
export function isTelegramMiniApp(): boolean {
	try {
		return Platform.OS === "web" && typeof window !== "undefined" && telegramInitDataFromHash(window.location.hash) !== null;
	} catch {
		return false;
	}
}

type TelegramWebApp = { ready: () => void; expand: () => void; setHeaderColor?: (color: string) => void; setBackgroundColor?: (color: string) => void; disableVerticalSwipes?: () => void };

function loadSdk(): Promise<TelegramWebApp | null> {
	const existing = (window as unknown as { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp;
	if (existing) return Promise.resolve(existing);
	return new Promise((resolve) => {
		const script = document.createElement("script");
		script.src = SDK_URL;
		script.async = true;
		script.onload = () => resolve((window as unknown as { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp ?? null);
		script.onerror = () => resolve(null);
		document.head.appendChild(script);
	});
}

export const TELEGRAM_BOT_USERNAME = "Blockerino_bot";

/** The start parameter Telegram passed (t.me/<bot>?startapp=<value>), or "" when there is none. */
export function telegramStartParam(initData: string): string {
	return new URLSearchParams(initData).get("start_param") ?? "";
}

/**
 * "Link my Telegram": asks the server for a short-lived token tied to the signed-in account and returns the Telegram
 * link that opens the Mini App with it, so Telegram then signs into this very account instead of making a new one.
 */
export async function requestTelegramLinkUrl(): Promise<{ url: string } | { error: string }> {
	const { data, error } = await supabase.functions.invoke("telegram-link", { body: {} });
	if (error || data?.error || typeof data?.token !== "string") {
		return { error: String(data?.error || error?.message || "Could not start linking") };
	}
	return { url: `https://t.me/${TELEGRAM_BOT_USERNAME}?startapp=${data.token}` };
}

/**
 * In full-screen mode Telegram draws its own buttons (Close, menu) over the top of the page and tells the page how
 * much room they take through CSS variables. Push the game below them so the two never overlap.
 */
export function applyTelegramSafeArea(): void {
	if (typeof document === "undefined" || document.getElementById("tg-safe-area")) return;
	const style = document.createElement("style");
	style.id = "tg-safe-area";
	style.textContent = "#root { box-sizing: border-box; padding-top: calc(var(--tg-safe-area-inset-top, 0px) + var(--tg-content-safe-area-inset-top, 0px)); }";
	document.head.appendChild(style);
}

export type TelegramSignIn = { status: "not_telegram" } | { status: "already" } | { status: "signed_in"; newPlayer: boolean } | { status: "error"; message: string };

/** Makes the Mini App fill the screen and signs the player in (once); safe to call on every start. */
export async function startTelegramMiniApp(): Promise<TelegramSignIn> {
	if (!isTelegramMiniApp()) return { status: "not_telegram" };
	const app = await loadSdk();
	applyTelegramSafeArea();
	try {
		app?.ready();
		app?.expand();
		app?.disableVerticalSwipes?.();
		app?.setHeaderColor?.("#120a1c");
		app?.setBackgroundColor?.("#120a1c");
	} catch {
		// the shell tweaks are cosmetic
	}
	const initData = telegramInitDataFromHash(window.location.hash);
	if (!initData) return { status: "not_telegram" };
	// a link token must always run, even when another session exists: it switches this Telegram to the linked account
	const linking = telegramStartParam(initData).startsWith("lk");
	const { data: session } = await supabase.auth.getSession();
	if (session.session && !linking) return { status: "already" };
	const { data, error } = await supabase.functions.invoke("telegram-auth", { body: { init_data: initData } });
	if (error || data?.error || typeof data?.token_hash !== "string") {
		return { status: "error", message: String(data?.error || error?.message || "Telegram did not sign you in") };
	}
	const { error: otpError } = await supabase.auth.verifyOtp({ token_hash: data.token_hash, type: "magiclink" });
	if (otpError) return { status: "error", message: otpError.message };
	return { status: "signed_in", newPlayer: data.new_player === true };
}
