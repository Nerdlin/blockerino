import { Platform } from "react-native";

/**
 * A build for a game portal (itch.io, CrazyGames), made by scripts/portal-build.mjs. The page of the portal holds the game in a frame:
 * signing in by Google or Discord is impossible there and links to other places are not welcome, so the player is a guest, and all
 * that needs an account is not shown. Undefined in every other build.
 */
export const PORTAL: string | undefined = process.env.EXPO_PUBLIC_PORTAL || undefined;

/** Loads the page again. On a portal the address was changed for the router (PORTAL_BOOT), so the page itself is opened. */
export function reloadPage(): void {
	if (Platform.OS !== "web" || typeof window === "undefined") return;
	const page = (window as unknown as { __page?: string }).__page;
	if (page) window.location.replace(page);
	else window.location.reload();
}

/** The first script of a portal page: files are looked for beside the page, while the router sees the start of the site. */
export const PORTAL_BOOT = String.raw`(function(){var p=location.href;window.__page=p;document.write('<base href="'+p.split(/[?#]/)[0].replace(/[^\/]*$/,'')+'">');history.replaceState(null,'','/')})()`;
