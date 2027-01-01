import type { UiGlyphName } from "@/constants/UiGlyphs";

/** The rank of an Elo rating. Apart from the Versus menu, so that who shows a rank does not load the whole menu. */
export function getEloBadge(elo: number): { tier: string; color: string; icon: UiGlyphName } {
	if (elo < 200) return { tier: "Bronze", color: "#CD7F32", icon: "medalBronze" };
	if (elo < 500) return { tier: "Silver", color: "#C0C0C0", icon: "medalSilver" };
	if (elo < 900) return { tier: "Gold", color: "#FFD700", icon: "medalGold" };
	if (elo < 1400) return { tier: "Diamond", color: "#00BFFF", icon: "diamond" };
	if (elo < 2000) return { tier: "Master", color: "#DA70D6", icon: "star" };
	return { tier: "Legend", color: "#FF4500", icon: "crown" };
}
