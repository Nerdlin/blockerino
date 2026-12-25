// The Siege's own screens and panels are not part of the start of the app: they come with the first look at the Siege.
type SiegeParts = typeof import("@/components/SiegeParts");

let parts: SiegeParts | null = null;

export async function loadSiegeParts(): Promise<SiegeParts> {
	parts = await import("@/components/SiegeParts");
	return parts;
}

/** The loaded parts, for a screen that opens only after loadSiegeParts() (a Siege run); null before that. */
export function siegeParts(): SiegeParts | null {
	return parts;
}
