# Blockerino — Claude Code Instructions

Follow all project rules in [`AGENTS.md`](./AGENTS.md).

## Quick Critical Reminders
- Branch `dev` only (`EXPO_PUBLIC_SIEGE=1`), preserve CRLF, never touch `main`, prod, Supabase prod migrations, or OTA.
- Full-width adaptive viewport at `360px` logical height (e.g. `780×360` on S25 Ultra) — **no black side bars**, target **60 FPS**.
- **No swipe-down (`PULL`)** in touch controls; center tap/hold pays or drops physical coins.
- **No spoken narrator** in Siege; new SFX via paid **ElevenLabs Starter** or clean soft procedural audio only.
- New/redrawn large sprites via **SpriteCook** — **show a preview contact sheet and wait for user approval** before putting them into the game.
- For S25 Ultra user testing, always install a **standalone release-bundled `com.nerdlin.blockerino.dev` APK** (no Metro required), back up & verify the user's save by `SHA-256`, and revert temporary `android/app/build.gradle` edits before committing.
- Always run `tsc --noEmit` and `jest` before pushing to `origin/dev`; never stage unrelated local files (`docs/ads/`, `docs/play-listing/`, `.idea/`, loose root `*.png`).
