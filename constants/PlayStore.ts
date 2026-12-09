// The game's page in Google Play: the main way to install it on Android.
export const PLAY_STORE_ID = "com.nerdlin.blockerino";
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${PLAY_STORE_ID}`;

/** The Play link with a source tag: Play Console's acquisition reports then show which of our own places sent the install
 *  (web_banner, discord_banner, review_prompt, referral, or a campaign such as reddit / linkedin). */
export function playStoreUrl(source: string): string {
	const safe = source.replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "app";
	return `${PLAY_STORE_URL}&referrer=${encodeURIComponent(`utm_source=${safe}&utm_medium=owned`)}`;
}

/** The page of reviews: the same listing, reached from "rate us" prompts. */
export function playReviewUrl(source = "review_prompt"): string {
	return playStoreUrl(source);
}
