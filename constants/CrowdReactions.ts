// Reactions that spectators send while they watch a Versus match. Everyone in the room sees them float up.
// Only an id from this list travels over the channel, never free text, so a reaction cannot carry a message.

export const CROWD_REACTIONS = [
	{ id: "fire", emoji: "🔥" },
	{ id: "clap", emoji: "👏" },
	{ id: "wow", emoji: "😮" },
	{ id: "laugh", emoji: "😂" },
	{ id: "heart", emoji: "❤️" },
	{ id: "mind", emoji: "🤯" },
] as const;

export type CrowdReactionId = (typeof CROWD_REACTIONS)[number]["id"];

/** One reaction per spectator per this many milliseconds. */
export const CROWD_COOLDOWN_MS = 700;
/** More floating reactions than this at once are dropped, so a crowd cannot flood the screen. */
export const CROWD_MAX_VISIBLE = 24;

export function crowdEmoji(id: unknown): string | null {
	const found = CROWD_REACTIONS.find((reaction) => reaction.id === id);
	return found ? found.emoji : null;
}

/** Whether a spectator may send again; `last` is the time of their previous reaction. */
export function crowdReady(last: number, now: number): boolean {
	return now - last >= CROWD_COOLDOWN_MS;
}
