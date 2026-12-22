// The colours of the messenger: soft slate and violet instead of black, one calm accent at a time.

export const CHAT_LOOK = {
	back: "#141521",
	card: "#1B1D2E",
	raised: "#242742",
	border: "#2C2F48",
	text: "#E6E8F4",
	muted: "#A6ABC8",
	placeholder: "#8288AA",
	/** the open tab, a chosen row, one's own message */
	accent: "#2E3358",
	accentBorder: "#5A62A6",
	accentText: "#DDE1FF",
	gold: "#E3C27A",
	sky: "#9CC0E6",
	danger: "#F0A0A0",
	badge: "#B84C5A",
} as const;

/** Fills for buttons: muted, with light text of the same family. */
export const CHAT_TONES = {
	gold: { fill: "#735829", border: "#A08045", text: "#FFF0CF" },
	green: { fill: "#2B604A", border: "#478A6C", text: "#E2FBEF" },
	indigo: { fill: "#383F70", border: "#5A62A6", text: "#E8EAFF" },
	plain: { fill: "#242742", border: "#3A3E60", text: "#D5D8EC" },
	red: { fill: "#69303C", border: "#94495A", text: "#FFE4E6" },
} as const;
export type ChatTone = keyof typeof CHAT_TONES;
