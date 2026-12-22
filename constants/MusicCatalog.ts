// Real songs for the shop's music packs. Every song is CC0 (public domain); sources and authors are listed in
// docs/audio-credits.md and on the Licenses screen. The default music ("music_classic") is a playlist of songs
// shipped inside the app (constants/Sound.tsx); the other packs play their own songs from the music host (Cloudflare R2),
// loaded when the pack plays.

import { PACK_SONGS, PACK_SONG_INFO } from "./PackSongs";

export type Mood = "calm" | "dark" | "action" | "world" | "space";

export interface RemoteSong {
	id: string;
	title: string;
	author: string;
	mood: Mood[];
}


/** The mood of a shop music pack, from its id. */
export function moodOfPack(packId: string): Mood {
	const id = packId.replace(/^music_/, "");
	if (/^(lofi|rain|cafe|clouds|sunrise|ocean|snowfall|forest|puzzle|chip_calm|music_box|harp|minimal|deep_house|vapor)/.test(id)) return "calm";
	if (/^(arcade|hardstyle|breakbeat|drum|future|crystal_run|garage|marimba|techno|trap)/.test(id)) return "action";
	if (/^(cave|dungeon|noir|thunder|industrial|steel|glitch|percussion)/.test(id)) return "dark";
	if (/^(space|meteor|cosmic|circuit|desert_night)/.test(id)) return "space";
	return "world";
}

/** The songs of a pack (constants/PackSongs.ts, picked on OpenGameArt, CC0). A pack without songs has an empty list and plays the default music. */
export function playlistForPack(packId: string): RemoteSong[] {
	const own = PACK_SONGS[packId] ?? [];
	return own.map((id) => ({ id, title: PACK_SONG_INFO[id]?.title ?? id, author: PACK_SONG_INFO[id]?.author ?? "", mood: [moodOfPack(packId)] }));
}

/** The packs' own songs live in Cloudflare R2 (bucket blockerino-music), not in the game's repository. */
export const MUSIC_HOST = "https://music.aionerdlin.me";

/** Inside a Discord Activity the page may only reach hosts that are mapped in the Developer Portal (Activities, URL Mappings):
 *  the music host is mapped to this path prefix, so the songs are asked for on the Activity's own address. */
export const DISCORD_MUSIC_PREFIX = "/r2music";

/** Where a song is loaded from: the music host, inside a Discord Activity through its proxy path. */
export function songUrl(id: string, inDiscord = false): string {
	return inDiscord ? `${DISCORD_MUSIC_PREFIX}/${id}.mp3` : `${MUSIC_HOST}/${id}.mp3`;
}
