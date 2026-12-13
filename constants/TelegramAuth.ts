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

export type TelegramSignIn = { status: "not_telegram" } | { status: "already" } | { status: "signed_in"; newPlayer: boolean } | { status: "error"; message: string };

/** Makes the Mini App fill the screen and signs the player in (once); safe to call on every start. */
export async function startTelegramMiniApp(): Promise<TelegramSignIn> {
	if (!isTelegramMiniApp()) return { status: "not_telegram" };
	const app = await loadSdk();
	try {
		app?.ready();
		app?.expand();
		app?.disableVerticalSwipes?.();
		app?.setHeaderColor?.("#120a1c");
		app?.setBackgroundColor?.("#120a1c");
	} catch {
		// the shell tweaks are cosmetic
	}
	const { data: session } = await supabase.auth.getSession();
	if (session.session) return { status: "already" };

	const initData = telegramInitDataFromHash(window.location.hash);
	if (!initData) return { status: "not_telegram" };
	const { data, error } = await supabase.functions.invoke("telegram-auth", { body: { init_data: initData } });
	if (error || data?.error || typeof data?.token_hash !== "string") {
		return { status: "error", message: String(data?.error || error?.message || "Telegram did not sign you in") };
	}
	const { error: otpError } = await supabase.auth.verifyOtp({ token_hash: data.token_hash, type: "magiclink" });
	if (otpError) return { status: "error", message: otpError.message };
	return { status: "signed_in", newPlayer: data.new_player === true };
}
