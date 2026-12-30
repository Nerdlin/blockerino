# Where the assets come from

A record kept for the owner's own files, for store reviews and for any future ownership question.
Written 2026-10-20 from what the owner stated; items marked **TO CONFIRM** need the owner's check.

## Audio (music and sound effects)

- `assets/sounds/*.mp3` (the original sound effects and `background-music.mp3`, in the repository since
  the first commits) and `assets/sounds/generated/` (about 60 music tracks and many sound effects).
- **Produced with AI tools**, as stated by the owner: ChatGPT (through Codex), Gemini (through Antigravity)
  and Claude. Which file came from which tool is not recorded.
- No recording, sample or track from a third-party library is known to be included.
- Things to keep in mind:
  - Check, for each of these services, the terms in force when the files were generated: they say who owns
    the output and whether commercial use is allowed. Keep a copy or screenshot of those terms.
  - Material that is purely AI generated may get little or no copyright protection in some countries
    (for example the US Copyright Office requires human authorship). Do not expect exclusive rights over
    these audio files the way you have over the code and the game as a whole.
  - Google Play asks developers to disclose AI-generated content where it applies. Say so in the listing.
- **TO CONFIRM:** whether any prompt asked for "in the style of" a named artist or song. Remove such files.

## Images

- `assets/images/icon.png`, `adaptive-icon.png`, `splash-icon.png`, `favicon.*`, `gold_block.png`,
  `green_block.png`, `purple_block.png`: in the repository since the first commits.
  **TO CONFIRM:** drawn by the owner or generated with an AI tool (which one).
- The pixel icons (`components/PixelIcon.tsx`, `constants/UiGlyphs.ts`) are bitmaps written in code.
- The pictures of the Siege (`assets/camp`, `assets/images/camp-*`) are drawn with SpriteCook (paid credits) or by the scripts
  in `scripts/`. Nothing in them comes from ElevenLabs since 2026-12-27: the oaks, the dusk and the side tents of
  the narrow view, made there on 2026-12-12, were drawn anew with SpriteCook.
- The coins of the Siege are synthesized in code (`siege-engine/audio/synth.ts`); `assets/sounds/coinIn.wav` and `coinOut.wav` are the same
  notes rendered by `scripts/coin_sounds.py`. No recording is used.
- The masters of the stalls, their pennants and the small things of the yard (`assets/camp/maker-*`, `pennant-*`, `yard-*`) were made in SpriteCook
  (sources in `scripts/art/siege/yard`) and set on the grid by `scripts/yard-art.py`, which also mutes the fence and lights the tools on the racks.
- The hare (`assets/camp/hare.png`): poses from SpriteCook (`scripts/art/siege/hare`), every pixel set by `scripts/hare-art.py`.
- The donkey and cart of the merchant, the boar, the dog, the swallows, the chests, the anvil, the bomb and the dead tree (`assets/camp/grid-*`):
  SpriteCook, 2026-12-29 (sources in `scripts/art/siege/creatures`), set on the grid without resizing by `scripts/creature_art.py`.
- The Siege has no spoken voice: the herald was taken out on 2026-12-28. His recordings (ElevenLabs, 2026-12-27, paid Starter
  plan) are kept only as sources in `scripts/art/siege/voice` and are not in the app.
- The ships of Sea Battle (`assets/sea`) and the card backs (`assets/cards/back-*`): SpriteCook, 2026-12-30 (sources in
  `scripts/art/moregames`), set on the grid by `scripts/moregames_art.py`, which also draws the suits (`assets/cards/suit-*`).
- Screenshots in `docs/screenshots/` are screenshots of the game itself.

## Fonts

Third-party, SIL Open Font License 1.1: see `assets/fonts/FONT_LICENSES.txt`.

## Code

Written by the owner with AI coding assistants; commits Claude helped with carry a `Co-Authored-By: Claude`
trailer in the git history. The owner directs the work, reviews it and decides what ships. Open-source
libraries keep their own licenses: see `THIRD_PARTY_NOTICES.md`.
