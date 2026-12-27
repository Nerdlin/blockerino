import type { Line } from "@/constants/Narrator";

/** The lines of the herald as they lie in the bundle, base64 of an mp3: a page inside the app may not fetch a file, and this needs no network. */
export type VoiceBank = Partial<Record<Line, string>>;
export type VoiceLanguage = "en" | "ru";
// made by scripts/voice_lines.py; only the language that is heard is ever unpacked
const BANKS: Record<VoiceLanguage, () => VoiceBank> = {
	en: () => (require("./en") as { bank: VoiceBank }).bank,
	ru: () => (require("./ru") as { bank: VoiceBank }).bank,
};
const made: Partial<Record<VoiceLanguage, VoiceBank>> = {};
export const voiceBank = (language: VoiceLanguage): VoiceBank => (made[language] ??= BANKS[language]());
export const voiced = (language: VoiceLanguage) => Object.keys(voiceBank(language)).length > 0;
