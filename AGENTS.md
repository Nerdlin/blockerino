# Blockerino — Project Rules for AI Agents

## 1. Branch, Git & Safety
- Work strictly on branch `dev` with `EXPO_PUBLIC_SIEGE=1` when working on Siege («Осада»).
- **Never** touch `main`, production builds, production Supabase migrations, or OTA updates unless explicitly requested.
- Preserve **CRLF** line endings across the repository.
- Never commit untracked local/marketing files (`docs/ads/`, `docs/play-listing/`, `docs/reddit/`, `docs/*.md`, loose root `*.png`, `.idea/`). Stage only files belonging to the current task.
- Never leave temporary edits in `android/app/build.gradle` or temporary build scripts (`apk.sh`, etc.) in the working tree.

## 2. Visuals, Rendering & Performance (Siege / «Осада»)
- **Pixel grid & viewport:** Keep the unified `360px` logical height and crisp pixel scale across all sprites and scenes, **with full-width adaptive rendering** (e.g. `780×360` on Galaxy S25 Ultra). **Never** add black side pillarbox bars to force 16:9.
- **Target performance:** Maintain **60 FPS** on Samsung Galaxy S25 Ultra (`P95/P99 ≈ 16.65 ms`), including Blood Moon, combat, and large late-game crowds (20–40+ archers/NPCs).
- **Sprites & art approval:** Draw new pixel-art sprites via **SpriteCook** strictly on the unified game pixel grid (level of detail matching Breeder / Statues / Craftsmen). **Always show a contact sheet preview and wait for explicit user approval** before putting new or redrawn large sprites into the game.
- **Originality:** Never copy or rip assets/audio from Kingdom Two Crowns or other games. Keep Blockerino's own unique Siege systems intact: Runic Blocks (Вылазка → camp enchantments), Doctrines, Altar of Two Idols, Cursed Crypt & Field Healer Tent, Island 5 Siege Colossus boss, Endless Siege (NG+), and Chronicle/Bestiary.

## 3. Controls, Combat & Core KTC-like Feel
- **Touch controls (`constants/Reins.ts`):** **No swipe-down (`PULL`) gesture.** Center zone tap/hold always pays or drops coins (with generous horizontal deadzone `≥ 32–36 px` so the horse never walks off while paying); left/right zones or clear horizontal swipe steer and gallop.
- **Physical coins:** Tapping in the center zone away from a paid offer drops a physical coin on the ground anywhere in the world (no separate "hire vagrant" button). Vagrants run to nearby coins; Greeds steal ground coins and can be bribed on the run; allied NPCs pick up coins and hand them to the king on slow walk/stop.
- **Combat feedback:** Use crisp alpha-masked silhouette **hit-flash** on walls, enemies, and portals instead of routine camera shake or wall-sprite jitter. Reserve camera shake for heavy events (wall breach, cave blast, Colossus/catapult impacts).
- **Save compatibility:** Preserve existing plot bitmask indices `0..5` and coordinates so existing player saves migrate cleanly without loss.

## 4. Audio & Licensing
- **Commercial license only:** Any generated audio/SFX must use the active paid **ElevenLabs Starter** account or original procedural synthesis. Never use ElevenLabs Free assets or unlicensed web samples.
- **No spoken narrator in Siege:** Keep the Siege world wordless (nature ambience, soft dawn bells, horns, music, warm musical coin chimes, and short wordless camp shouts). Silence/pause all audio when the app goes to background.

## 5. Android Testing & S25 Ultra Standalone APK
- Whenever installing a build for the user to playtest on Samsung Galaxy S25 Ultra:
  1. **Back up the user's `com.nerdlin.blockerino.dev` save first** and verify `SHA-256` before and after installation.
  2. Build a **standalone release-bundled APK** (embedded JS bundle + assets, `EXPO_PUBLIC_SIEGE=1`) for `com.nerdlin.blockerino.dev` signed with `signingConfigs.debug` so it opens directly from the phone icon **without Metro or PC**.
  3. Immediately revert any temporary `android/app/build.gradle` changes after building, and remove any temporary test packages (e.g. `.wave1`, `.perf`).
- Run `npx tsc --noEmit` and `jest` before committing and pushing to `origin/dev`.
