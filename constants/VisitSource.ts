/**
 * Where a visit of the web game came from, for the usage statistics: the mark of our own links (`?utm_source=tiktok`) or the name of
 * the site that led here. Only the name: an address could tell about the visitor. Null for a visit straight to the game.
 */
export function visitSource(search: string, referrer: string, ownHost: string): string | null {
	const mark = new URLSearchParams(search).get("utm_source");
	if (mark && /^[a-z0-9_.-]{1,30}$/i.test(mark)) return mark.toLowerCase();
	const host = /^https?:\/\/([^/?#:]+)/i.exec(referrer)?.[1]?.toLowerCase().replace(/^www\./, "");
	return !host || host === ownHost.toLowerCase().replace(/^www\./, "") ? null : host.slice(0, 60);
}
