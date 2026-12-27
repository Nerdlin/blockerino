import type { Line } from "@/constants/Narrator";

/** The lines of the herald as they lie in the bundle, base64 of an mp3: a page inside the app may not fetch a file, and this needs no network. */
export type VoiceBank = Partial<Record<Line, string>>;
export type VoiceLanguage = "en" | "ru";
// made by scripts/voice_lines.py once a voice has been chosen; until then there is nobody to hear, and no switch for him
const BANKS: Record<VoiceLanguage, () => VoiceBank> = { en: () => ({}), ru: () => ({}) };
const made: Partial<Record<VoiceLanguage, VoiceBank>> = {};
export const voiceBank = (language: VoiceLanguage): VoiceBank => (made[language] ??= BANKS[language]());
export const voiced = (language: VoiceLanguage) => Object.keys(voiceBank(language)).length > 0;
