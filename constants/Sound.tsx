import { createAudioPlayer, AudioPlayer, setAudioModeAsync } from 'expo-audio';
import { playlistForPack, songUrl } from './MusicCatalog';
import type { MusicScene } from './MusicScene';
import { isDiscordActivityRuntime } from './DiscordEnvironment';
import { resolveMusicSource } from './MusicCache';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { atom, useAtom, useAtomValue } from 'jotai';
import { shopLoadedAtom, shopStateAtom } from './Shop';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { appInFront } from './Foreground';

// Ключи для сохранения настроек
const MUSIC_VOLUME_KEY = 'MUSIC_VOLUME';
const SFX_VOLUME_KEY = 'SFX_VOLUME';
const MUSIC_ENABLED_KEY = 'MUSIC_ENABLED';
const SFX_ENABLED_KEY = 'SFX_ENABLED';
const SOFT_LOOP_WINDOW_SECONDS = 0.9;
const SOFT_LOOP_INTERVAL_MS = 250;
const SOFT_LOOP_FADE_STEPS = 6;
const SOFT_LOOP_FADE_STEP_MS = 90;
/**
 * Tracks shorter than this are seamless loops of a few bars (the shop packs are 6-10 s): they repeat without a gap.
 * Fading such a loop out and in on every repeat is what made it sound like it "starts over" all the time.
 */
const SEAMLESS_LOOP_MAX_SECONDS = 30;

export function isSeamlessLoopDuration(duration: number): boolean {
  return duration > 0 && duration < SEAMLESS_LOOP_MAX_SECONDS;
}

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
/** Players kept for sound effects in all, and for any one sound (so quick repeats can overlap). */
const SFX_POOL_LIMIT = 16;
const SFX_PLAYERS_PER_SOUND = 3;
/** A player started this recently counts as busy even before it reports playing. */
const SFX_START_GRACE_MS = 120;
/** An answer of the music player that takes longer than this, ms, means that the phone has no time for it now. */
const SLOW_ANSWER_MS = 80;
/** Monitor ticks (250 ms each) the music may stay silent while it should play before it is started again. */
const MUSIC_STALL_CHECKS = 4;
// checks (SOFT_LOOP_INTERVAL_MS each) a website song may take to load before the songs inside the app play instead
const REMOTE_LOAD_CHECKS = 48;

interface PooledSfxPlayer {
  key: string;
  player: AudioPlayer;
  startedAt: number;
}

function releasePlayer(player: AudioPlayer) {
  try {
    player.pause();
    player.remove();
    // remove() only forgets the player; release() frees the native one
    (player as AudioPlayer & { release?: () => void }).release?.();
  } catch {}
}

// Атомы для хранения состояния звука
export const musicVolumeAtom = atom(0.5);
// behind the switch as a whole: a build without the Siege does not carry its synthesizer
const siegeAudio = process.env.EXPO_PUBLIC_SIEGE === "1" ? (require("@/siege-engine/audio") as typeof import("@/siege-engine/audio")).siegeAudio : null;

export const sfxVolumeAtom = atom(0.7);
const soundReadyAtom = atom(false);
export const musicEnabledAtom = atom(true);
export const sfxEnabledAtom = atom(true);

export function getAudioModeOptions() {
  return {
    playsInSilentMode: true,
    shouldPlayInBackground: false,
    // No audio focus on Android. With focus every notification or other app paused or ducked the game's players and
    // they did not always come back; game sounds are fine mixed with whatever else plays.
    interruptionMode: 'mixWithOthers' as const,
  };
}

export function shouldPauseMusicForAppState(appState: string): boolean {
  return appState !== 'active';
}

// Словарь звуков
export type SoundType = 
  | 'placeBlock' 
  | 'breakLine' 
  | 'comboBreak' 
  | 'comboX2'
  | 'comboX3'
  | 'comboX4'
  | 'comboX5'
  | 'gameOver' 
  | 'menuClick' 
  | 'invalidPlacement'
  | 'coinIn'
  | 'coinOut'
  | 'bowLoose'
  | 'dogBark'
  | 'dawnBell'
  | 'caveBlast'
  | 'woodHit'
  | 'buildDone'
  | 'diceRoll'
  | 'tilePair'
  | 'siegeHorn'
  | 'buttonHover'
  | 'achievement'
  | 'chatPing'
  | 'chessMove'
  | 'chessCapture'
  | 'chessCheck'
  | 'chessCastle'
  | 'chessPromote'
  | 'chessStart'
  | 'chessWin'
  | 'chessLose'
  | 'chessDraw'
  | 'chessLowTime'
  | 'chessSelect'
  | 'cardDeal'
  | 'cardPlay'
  | 'cardSweep'
  | 'cardTake'
  | 'shotFire'
  | 'shotSplash'
  | 'shotHit'
  | 'shipSunk'
  | 'ticX'
  | 'ticO'
  | 'checkersCapture';

const MUSIC_TRACK_RESOURCES = {
  backgroundMusic: require('../assets/sounds/background-music.mp3'),
  // CC0 songs by Juhani Junkala (docs/audio-credits.md): the default "classic" music plays them as a playlist
  cc0Stage1: require('../assets/sounds/cc0/jj-stage-1.mp3'),
  cc0Stage2: require('../assets/sounds/cc0/jj-stage-2.mp3'),
  cc0Relaxed: require('../assets/sounds/cc0/jj-relaxed.mp3'),
  cc0Storytime: require('../assets/sounds/cc0/jj-storytime.mp3'),
  cc0SpaceUpbeat: require('../assets/sounds/cc0/jj-space-upbeat.mp3'),
  cc0Sports3: require('../assets/sounds/cc0/jj-sports-3.mp3'),
  cc0SportsFinal: require('../assets/sounds/cc0/jj-sports-final.mp3'),
  cc0Action6: require('../assets/sounds/cc0/jj-action-6.mp3'),
  cc0Action7: require('../assets/sounds/cc0/jj-action-7.mp3'),
  cc0Action9: require('../assets/sounds/cc0/jj-action-9.mp3'),
  musicLofi: require('../assets/sounds/generated/music-lofi.mp3'),
  musicArcade: require('../assets/sounds/generated/music-arcade.mp3'),
  musicCave: require('../assets/sounds/generated/music-cave.mp3'),
  musicSpace: require('../assets/sounds/generated/music-space.mp3'),
  musicRainPiano: require('../assets/sounds/generated/music-rain-piano.mp3'),
  musicJazz: require('../assets/sounds/generated/music-jazz.mp3'),
  musicSynthwave: require('../assets/sounds/generated/music-synthwave.mp3'),
  musicBlues: require('../assets/sounds/generated/music-blues.mp3'),
  musicDreamPop: require('../assets/sounds/generated/music-dream-pop.mp3'),
  musicDrumBass: require('../assets/sounds/generated/music-drum-bass.mp3'),
  musicChiptune: require('../assets/sounds/generated/music-chiptune.mp3'),
  musicTechno: require('../assets/sounds/generated/music-techno.mp3'),
  musicTrap: require('../assets/sounds/generated/music-trap.mp3'),
  musicOrchestral: require('../assets/sounds/generated/music-orchestral.mp3'),
  musicIndustrial: require('../assets/sounds/generated/music-industrial.mp3'),
  musicAmbient: require('../assets/sounds/generated/music-ambient.mp3'),
  musicChoir: require('../assets/sounds/generated/music-choir.mp3'),
  musicPercussion: require('../assets/sounds/generated/music-percussion.mp3'),
  musicNoir: require('../assets/sounds/generated/music-noir.mp3'),
  musicReggae: require('../assets/sounds/generated/music-reggae.mp3'),
  musicTropical: require('../assets/sounds/generated/music-tropical.mp3'),
  musicFunk: require('../assets/sounds/generated/music-funk.mp3'),
  musicGlitch: require('../assets/sounds/generated/music-glitch.mp3'),
  musicMarch: require('../assets/sounds/generated/music-march.mp3'),
  musicSalsa: require('../assets/sounds/generated/music-salsa.mp3'),
  musicHardstyle: require('../assets/sounds/generated/music-hardstyle.mp3'),
  musicMusicBox: require('../assets/sounds/generated/music-music-box.mp3'),
  musicHarp: require('../assets/sounds/generated/music-harp.mp3'),
  musicBreakbeat: require('../assets/sounds/generated/music-breakbeat.mp3'),
  musicDub: require('../assets/sounds/generated/music-dub.mp3'),
  musicGarage: require('../assets/sounds/generated/music-garage.mp3'),
  musicMinimal: require('../assets/sounds/generated/music-minimal.mp3'),
  musicWaltz: require('../assets/sounds/generated/music-waltz.mp3'),
  musicFutureBass: require('../assets/sounds/generated/music-future-bass.mp3'),
  musicBossaBlocks: require('../assets/sounds/generated/music-bossa-blocks.mp3'),
  musicDungeonLow: require('../assets/sounds/generated/music-dungeon-low.mp3'),
  musicMeteorShower: require('../assets/sounds/generated/music-meteor-shower.mp3'),
  musicSunrisePad: require('../assets/sounds/generated/music-sunrise-pad.mp3'),
  musicCircuitCalm: require('../assets/sounds/generated/music-circuit-calm.mp3'),
  musicCrystalRun: require('../assets/sounds/generated/music-crystal-run.mp3'),
  musicOceanPulse: require('../assets/sounds/generated/music-ocean-pulse.mp3'),
  musicDesertNight: require('../assets/sounds/generated/music-desert-night.mp3'),
  musicSteelDream: require('../assets/sounds/generated/music-steel-dream.mp3'),
  musicSnowfall: require('../assets/sounds/generated/music-snowfall.mp3'),
  musicForestWalk: require('../assets/sounds/generated/music-forest-walk.mp3'),
  musicVaporTrail: require('../assets/sounds/generated/music-vapor-trail.mp3'),
  musicPuzzleFocus: require('../assets/sounds/generated/music-puzzle-focus.mp3'),
  musicThunderRoom: require('../assets/sounds/generated/music-thunder-room.mp3'),
  musicKotoSteps: require('../assets/sounds/generated/music-koto-steps.mp3'),
  musicWesternDust: require('../assets/sounds/generated/music-western-dust.mp3'),
  musicDeepHouse: require('../assets/sounds/generated/music-deep-house.mp3'),
  musicChipCalm: require('../assets/sounds/generated/music-chip-calm.mp3'),
  musicMarimbaRun: require('../assets/sounds/generated/music-marimba-run.mp3'),
  musicCosmicBell: require('../assets/sounds/generated/music-cosmic-bell.mp3'),
} as const;

const SFX_RESOURCES = {
  placeBlock: require('../assets/sounds/place-block.mp3'),
  breakLine: require('../assets/sounds/pixel-break-line.mp3'),
  comboBreak: require('../assets/sounds/pixel-combo-break.mp3'),
  comboX2: require('../assets/sounds/pixel-combo-x2.mp3'),
  comboX3: require('../assets/sounds/pixel-combo-x3.mp3'),
  comboX4: require('../assets/sounds/pixel-combo-x4.mp3'),
  comboX5: require('../assets/sounds/pixel-combo-x5.mp3'),
  gameOver: require('../assets/sounds/pixel-game-over.mp3'),
  menuClick: require('../assets/sounds/menu-click.mp3'),
  coinIn: require('../assets/sounds/coinIn.wav'),
  coinOut: require('../assets/sounds/coinOut.wav'),
  bowLoose: require('../assets/sounds/bowLoose.wav'),
  dogBark: require('../assets/sounds/dogBark.wav'),
  dawnBell: require('../assets/sounds/dawnBell.wav'),
  caveBlast: require('../assets/sounds/caveBlast.wav'),
  woodHit: require('../assets/sounds/woodHit.wav'),
  buildDone: require('../assets/sounds/buildDone.wav'),
  diceRoll: require('../assets/sounds/diceRoll.wav'),
  tilePair: require('../assets/sounds/tilePair.wav'),
  siegeHorn: require('../assets/sounds/siege-horn.wav'),
  invalidPlacement: require('../assets/sounds/invalid-placement.mp3'),
  buttonHover: require('../assets/sounds/button-hover.mp3'),
  achievement: require('../assets/sounds/achievement-unlock.mp3'),
  chatPing: require('../assets/sounds/notification.wav'),
  chessMove: require('../assets/sounds/chess/chess-move.mp3'),
  chessCapture: require('../assets/sounds/chess/chess-capture.mp3'),
  chessCheck: require('../assets/sounds/chess/chess-check.mp3'),
  chessCastle: require('../assets/sounds/chess/chess-castle.mp3'),
  chessPromote: require('../assets/sounds/chess/chess-promote.mp3'),
  chessStart: require('../assets/sounds/chess/chess-start.mp3'),
  chessWin: require('../assets/sounds/chess/chess-win.mp3'),
  chessLose: require('../assets/sounds/chess/chess-lose.mp3'),
  chessDraw: require('../assets/sounds/chess/chess-draw.mp3'),
  chessLowTime: require('../assets/sounds/chess/chess-lowtime.mp3'),
  chessSelect: require('../assets/sounds/chess/chess-select.mp3'),
  cardDeal: require('../assets/sounds/minigames/card-deal.mp3'),
  cardPlay: require('../assets/sounds/minigames/card-play.mp3'),
  cardSweep: require('../assets/sounds/minigames/card-sweep.mp3'),
  cardTake: require('../assets/sounds/minigames/card-take.mp3'),
  shotFire: require('../assets/sounds/minigames/shot-fire.mp3'),
  shotSplash: require('../assets/sounds/minigames/shot-splash.mp3'),
  shotHit: require('../assets/sounds/minigames/shot-hit.mp3'),
  shipSunk: require('../assets/sounds/minigames/ship-sunk.mp3'),
  ticX: require('../assets/sounds/minigames/tic-x.mp3'),
  ticO: require('../assets/sounds/minigames/tic-o.mp3'),
  checkersCapture: require('../assets/sounds/minigames/checkers-capture.mp3'),
  sfxWoodPlace: require('../assets/sounds/generated/sfx-wood-place.mp3'),
  sfxWoodClear: require('../assets/sounds/generated/sfx-wood-clear.mp3'),
  sfxWoodClick: require('../assets/sounds/generated/sfx-wood-click.mp3'),
  sfxGlassPlace: require('../assets/sounds/generated/sfx-glass-place.mp3'),
  sfxGlassClear: require('../assets/sounds/generated/sfx-glass-clear.mp3'),
  sfxGlassClick: require('../assets/sounds/generated/sfx-glass-click.mp3'),
  sfxRetroPlace: require('../assets/sounds/generated/sfx-retro-place.mp3'),
  sfxRetroClear: require('../assets/sounds/generated/sfx-retro-clear.mp3'),
  sfxRetroClick: require('../assets/sounds/generated/sfx-retro-click.mp3'),
  sfxMetalPlace: require('../assets/sounds/generated/sfx-metal-place.mp3'),
  sfxMetalClear: require('../assets/sounds/generated/sfx-metal-clear.mp3'),
  sfxMetalClick: require('../assets/sounds/generated/sfx-metal-click.mp3'),
  sfxPaperPlace: require('../assets/sounds/generated/sfx-paper-place.mp3'),
  sfxPaperClear: require('../assets/sounds/generated/sfx-paper-clear.mp3'),
  sfxPaperClick: require('../assets/sounds/generated/sfx-paper-click.mp3'),
  sfxBubblePlace: require('../assets/sounds/generated/sfx-bubble-place.mp3'),
  sfxBubbleClear: require('../assets/sounds/generated/sfx-bubble-clear.mp3'),
  sfxBubbleClick: require('../assets/sounds/generated/sfx-bubble-click.mp3'),
  sfxLaserPlace: require('../assets/sounds/generated/sfx-laser-place.mp3'),
  sfxLaserClear: require('../assets/sounds/generated/sfx-laser-clear.mp3'),
  sfxLaserClick: require('../assets/sounds/generated/sfx-laser-click.mp3'),
  sfxStonePlace: require('../assets/sounds/generated/sfx-stone-place.mp3'),
  sfxStoneClear: require('../assets/sounds/generated/sfx-stone-clear.mp3'),
  sfxStoneClick: require('../assets/sounds/generated/sfx-stone-click.mp3'),
  sfxWaterPlace: require('../assets/sounds/generated/sfx-water-place.mp3'),
  sfxWaterClear: require('../assets/sounds/generated/sfx-water-clear.mp3'),
  sfxWaterClick: require('../assets/sounds/generated/sfx-water-click.mp3'),
  sfxElectricPlace: require('../assets/sounds/generated/sfx-electric-place.mp3'),
  sfxElectricClear: require('../assets/sounds/generated/sfx-electric-clear.mp3'),
  sfxElectricClick: require('../assets/sounds/generated/sfx-electric-click.mp3'),
  sfxToyPlace: require('../assets/sounds/generated/sfx-toy-place.mp3'),
  sfxToyClear: require('../assets/sounds/generated/sfx-toy-clear.mp3'),
  sfxToyClick: require('../assets/sounds/generated/sfx-toy-click.mp3'),
  sfxClayPlace: require('../assets/sounds/generated/sfx-clay-place.mp3'),
  sfxClayClear: require('../assets/sounds/generated/sfx-clay-clear.mp3'),
  sfxClayClick: require('../assets/sounds/generated/sfx-clay-click.mp3'),
  sfxBellPlace: require('../assets/sounds/generated/sfx-bell-place.mp3'),
  sfxBellClear: require('../assets/sounds/generated/sfx-bell-clear.mp3'),
  sfxBellClick: require('../assets/sounds/generated/sfx-bell-click.mp3'),
  sfxWhooshPlace: require('../assets/sounds/generated/sfx-whoosh-place.mp3'),
  sfxWhooshClear: require('../assets/sounds/generated/sfx-whoosh-clear.mp3'),
  sfxWhooshClick: require('../assets/sounds/generated/sfx-whoosh-click.mp3'),
  sfxTypewriterPlace: require('../assets/sounds/generated/sfx-typewriter-place.mp3'),
  sfxTypewriterClear: require('../assets/sounds/generated/sfx-typewriter-clear.mp3'),
  sfxTypewriterClick: require('../assets/sounds/generated/sfx-typewriter-click.mp3'),
  sfxSpringPlace: require('../assets/sounds/generated/sfx-spring-place.mp3'),
  sfxSpringClear: require('../assets/sounds/generated/sfx-spring-clear.mp3'),
  sfxSpringClick: require('../assets/sounds/generated/sfx-spring-click.mp3'),
  sfxIcePlace: require('../assets/sounds/generated/sfx-ice-place.mp3'),
  sfxIceClear: require('../assets/sounds/generated/sfx-ice-clear.mp3'),
  sfxIceClick: require('../assets/sounds/generated/sfx-ice-click.mp3'),
  sfxFirePlace: require('../assets/sounds/generated/sfx-fire-place.mp3'),
  sfxFireClear: require('../assets/sounds/generated/sfx-fire-clear.mp3'),
  sfxFireClick: require('../assets/sounds/generated/sfx-fire-click.mp3'),
  sfxCoinPlace: require('../assets/sounds/generated/sfx-coin-place.mp3'),
  sfxCoinClear: require('../assets/sounds/generated/sfx-coin-clear.mp3'),
  sfxCoinClick: require('../assets/sounds/generated/sfx-coin-click.mp3'),
  sfxDrumPlace: require('../assets/sounds/generated/sfx-drum-place.mp3'),
  sfxDrumClear: require('../assets/sounds/generated/sfx-drum-clear.mp3'),
  sfxDrumClick: require('../assets/sounds/generated/sfx-drum-click.mp3'),
  sfxSciFiPlace: require('../assets/sounds/generated/sfx-scifi-place.mp3'),
  sfxSciFiClear: require('../assets/sounds/generated/sfx-scifi-clear.mp3'),
  sfxSciFiClick: require('../assets/sounds/generated/sfx-scifi-click.mp3'),
  sfxSnapPlace: require('../assets/sounds/generated/sfx-snap-place.mp3'),
  sfxSnapClear: require('../assets/sounds/generated/sfx-snap-clear.mp3'),
  sfxSnapClick: require('../assets/sounds/generated/sfx-snap-click.mp3'),
  sfxPluckPlace: require('../assets/sounds/generated/sfx-pluck-place.mp3'),
  sfxPluckClear: require('../assets/sounds/generated/sfx-pluck-clear.mp3'),
  sfxPluckClick: require('../assets/sounds/generated/sfx-pluck-click.mp3'),
  sfxSoftPlace: require('../assets/sounds/generated/sfx-soft-place.mp3'),
  sfxSoftClear: require('../assets/sounds/generated/sfx-soft-clear.mp3'),
  sfxSoftClick: require('../assets/sounds/generated/sfx-soft-click.mp3'),
  sfxCameraPlace: require('../assets/sounds/generated/sfx-camera-place.mp3'),
  sfxCameraClear: require('../assets/sounds/generated/sfx-camera-clear.mp3'),
  sfxCameraClick: require('../assets/sounds/generated/sfx-camera-click.mp3'),
  sfxClockPlace: require('../assets/sounds/generated/sfx-clock-place.mp3'),
  sfxClockClear: require('../assets/sounds/generated/sfx-clock-clear.mp3'),
  sfxClockClick: require('../assets/sounds/generated/sfx-clock-click.mp3'),
  sfxRubberPlace: require('../assets/sounds/generated/sfx-rubber-place.mp3'),
  sfxRubberClear: require('../assets/sounds/generated/sfx-rubber-clear.mp3'),
  sfxRubberClick: require('../assets/sounds/generated/sfx-rubber-click.mp3'),
  sfxCeramicPlace: require('../assets/sounds/generated/sfx-ceramic-place.mp3'),
  sfxCeramicClear: require('../assets/sounds/generated/sfx-ceramic-clear.mp3'),
  sfxCeramicClick: require('../assets/sounds/generated/sfx-ceramic-click.mp3'),
  sfxSparkPlace: require('../assets/sounds/generated/sfx-spark-place.mp3'),
  sfxSparkClear: require('../assets/sounds/generated/sfx-spark-clear.mp3'),
  sfxSparkClick: require('../assets/sounds/generated/sfx-spark-click.mp3'),
  sfxBassPlace: require('../assets/sounds/generated/sfx-bass-place.mp3'),
  sfxBassClear: require('../assets/sounds/generated/sfx-bass-clear.mp3'),
  sfxBassClick: require('../assets/sounds/generated/sfx-bass-click.mp3'),
  sfxDigitalPlace: require('../assets/sounds/generated/sfx-digital-place.mp3'),
  sfxDigitalClear: require('../assets/sounds/generated/sfx-digital-clear.mp3'),
  sfxDigitalClick: require('../assets/sounds/generated/sfx-digital-click.mp3'),
  sfxMagicPlace: require('../assets/sounds/generated/sfx-magic-place.mp3'),
  sfxMagicClear: require('../assets/sounds/generated/sfx-magic-clear.mp3'),
  sfxMagicClick: require('../assets/sounds/generated/sfx-magic-click.mp3'),
  sfxCrunchPlace: require('../assets/sounds/generated/sfx-crunch-place.mp3'),
  sfxCrunchClear: require('../assets/sounds/generated/sfx-crunch-clear.mp3'),
  sfxCrunchClick: require('../assets/sounds/generated/sfx-crunch-click.mp3'),
  sfxWindPlace: require('../assets/sounds/generated/sfx-wind-place.mp3'),
  sfxWindClear: require('../assets/sounds/generated/sfx-wind-clear.mp3'),
  sfxWindClick: require('../assets/sounds/generated/sfx-wind-click.mp3'),
  sfxQuartzPlace: require('../assets/sounds/generated/sfx-quartz-place.mp3'),
  sfxQuartzClear: require('../assets/sounds/generated/sfx-quartz-clear.mp3'),
  sfxQuartzClick: require('../assets/sounds/generated/sfx-quartz-click.mp3'),
  sfxVelvetPlace: require('../assets/sounds/generated/sfx-velvet-place.mp3'),
  sfxVelvetClear: require('../assets/sounds/generated/sfx-velvet-clear.mp3'),
  sfxVelvetClick: require('../assets/sounds/generated/sfx-velvet-click.mp3'),
  sfxArcadePlace: require('../assets/sounds/generated/sfx-arcade-place.mp3'),
  sfxArcadeClear: require('../assets/sounds/generated/sfx-arcade-clear.mp3'),
  sfxArcadeClick: require('../assets/sounds/generated/sfx-arcade-click.mp3'),
  sfxMoonPlace: require('../assets/sounds/generated/sfx-moon-place.mp3'),
  sfxMoonClear: require('../assets/sounds/generated/sfx-moon-clear.mp3'),
  sfxMoonClick: require('../assets/sounds/generated/sfx-moon-click.mp3'),
  sfxJadePlace: require('../assets/sounds/generated/sfx-jade-place.mp3'),
  sfxJadeClear: require('../assets/sounds/generated/sfx-jade-clear.mp3'),
  sfxJadeClick: require('../assets/sounds/generated/sfx-jade-click.mp3'),
  sfxRainPlace: require('../assets/sounds/generated/sfx-rain-place.mp3'),
  sfxRainClear: require('../assets/sounds/generated/sfx-rain-clear.mp3'),
  sfxRainClick: require('../assets/sounds/generated/sfx-rain-click.mp3'),
  sfxPearlPlace: require('../assets/sounds/generated/sfx-pearl-place.mp3'),
  sfxPearlClear: require('../assets/sounds/generated/sfx-pearl-clear.mp3'),
  sfxPearlClick: require('../assets/sounds/generated/sfx-pearl-click.mp3'),
  sfxThunderPlace: require('../assets/sounds/generated/sfx-thunder-place.mp3'),
  sfxThunderClear: require('../assets/sounds/generated/sfx-thunder-clear.mp3'),
  sfxThunderClick: require('../assets/sounds/generated/sfx-thunder-click.mp3'),
  sfxNeonPlace: require('../assets/sounds/generated/sfx-neon-place.mp3'),
  sfxNeonClear: require('../assets/sounds/generated/sfx-neon-clear.mp3'),
  sfxNeonClick: require('../assets/sounds/generated/sfx-neon-click.mp3'),
  sfxSnowPlace: require('../assets/sounds/generated/sfx-snow-place.mp3'),
  sfxSnowClear: require('../assets/sounds/generated/sfx-snow-clear.mp3'),
  sfxSnowClick: require('../assets/sounds/generated/sfx-snow-click.mp3'),
  sfxCopperPlace: require('../assets/sounds/generated/sfx-copper-place.mp3'),
  sfxCopperClear: require('../assets/sounds/generated/sfx-copper-clear.mp3'),
  sfxCopperClick: require('../assets/sounds/generated/sfx-copper-click.mp3'),
  sfxGhostPlace: require('../assets/sounds/generated/sfx-ghost-place.mp3'),
  sfxGhostClear: require('../assets/sounds/generated/sfx-ghost-clear.mp3'),
  sfxGhostClick: require('../assets/sounds/generated/sfx-ghost-click.mp3'),
  sfxLimePlace: require('../assets/sounds/generated/sfx-lime-place.mp3'),
  sfxLimeClear: require('../assets/sounds/generated/sfx-lime-clear.mp3'),
  sfxLimeClick: require('../assets/sounds/generated/sfx-lime-click.mp3'),
  sfxOrbitPlace: require('../assets/sounds/generated/sfx-orbit-place.mp3'),
  sfxOrbitClear: require('../assets/sounds/generated/sfx-orbit-clear.mp3'),
  sfxOrbitClick: require('../assets/sounds/generated/sfx-orbit-click.mp3'),
  sfxBronzePlace: require('../assets/sounds/generated/sfx-bronze-place.mp3'),
  sfxBronzeClear: require('../assets/sounds/generated/sfx-bronze-clear.mp3'),
  sfxBronzeClick: require('../assets/sounds/generated/sfx-bronze-click.mp3'),
  sfxSilkPlace: require('../assets/sounds/generated/sfx-silk-place.mp3'),
  sfxSilkClear: require('../assets/sounds/generated/sfx-silk-clear.mp3'),
  sfxSilkClick: require('../assets/sounds/generated/sfx-silk-click.mp3'),
  sfxStarlightPlace: require('../assets/sounds/generated/sfx-starlight-place.mp3'),
  sfxStarlightClear: require('../assets/sounds/generated/sfx-starlight-clear.mp3'),
  sfxStarlightClick: require('../assets/sounds/generated/sfx-starlight-click.mp3'),
  sfxClackPlace: require('../assets/sounds/generated/sfx-clack-place.mp3'),
  sfxClackClear: require('../assets/sounds/generated/sfx-clack-clear.mp3'),
  sfxClackClick: require('../assets/sounds/generated/sfx-clack-click.mp3'),
  sfxPeachPlace: require('../assets/sounds/generated/sfx-peach-place.mp3'),
  sfxPeachClear: require('../assets/sounds/generated/sfx-peach-clear.mp3'),
  sfxPeachClick: require('../assets/sounds/generated/sfx-peach-click.mp3'),
  sfxVoidPlace: require('../assets/sounds/generated/sfx-void-place.mp3'),
  sfxVoidClear: require('../assets/sounds/generated/sfx-void-clear.mp3'),
  sfxVoidClick: require('../assets/sounds/generated/sfx-void-click.mp3'),
} as const;

type BuiltInMusicTrackKey = keyof typeof MUSIC_TRACK_RESOURCES;
/** "remote:<song id>": a song of constants/MusicCatalog.ts loaded from the game's website. */
export type MusicTrackKey = BuiltInMusicTrackKey | `remote:${string}`;
type SfxAssetKey = keyof typeof SFX_RESOURCES;
type SoundAssetKey = SfxAssetKey | BuiltInMusicTrackKey;

const MUSIC_PACK_TRACKS: Record<string, BuiltInMusicTrackKey> = {
  music_classic: 'backgroundMusic',
  music_lofi: 'musicLofi',
  music_arcade: 'musicArcade',
  music_cave: 'musicCave',
  music_space: 'musicSpace',
  music_lofi_rain: 'musicRainPiano',
  music_lofi_rooftop: 'musicJazz',
  music_lofi_midnight: 'musicSynthwave',
  music_lofi_cafe: 'musicBlues',
  music_lofi_clouds: 'musicDreamPop',
  music_arcade_turbo: 'musicDrumBass',
  music_arcade_combo: 'musicChiptune',
  music_arcade_pixel: 'musicTechno',
  music_arcade_neon: 'musicTrap',
  music_arcade_boss: 'musicOrchestral',
  music_cave_drip: 'musicIndustrial',
  music_cave_depth: 'musicAmbient',
  music_cave_crystal: 'musicChoir',
  music_cave_ember: 'musicPercussion',
  music_cave_echo: 'musicNoir',
  music_space_orbit: 'musicReggae',
  music_space_comet: 'musicTropical',
  music_space_nebula: 'musicFunk',
  music_space_satellite: 'musicGlitch',
  music_space_void: 'musicMarch',
  music_salsa: 'musicSalsa',
  music_hardstyle: 'musicHardstyle',
  music_music_box: 'musicMusicBox',
  music_harp: 'musicHarp',
  music_breakbeat: 'musicBreakbeat',
  music_dub: 'musicDub',
  music_garage: 'musicGarage',
  music_minimal: 'musicMinimal',
  music_waltz: 'musicWaltz',
  music_future_bass: 'musicFutureBass',
  music_bossa_blocks: 'musicBossaBlocks',
  music_dungeon_low: 'musicDungeonLow',
  music_meteor_shower: 'musicMeteorShower',
  music_sunrise_pad: 'musicSunrisePad',
  music_circuit_calm: 'musicCircuitCalm',
  music_crystal_run: 'musicCrystalRun',
  music_ocean_pulse: 'musicOceanPulse',
  music_desert_night: 'musicDesertNight',
  music_steel_dream: 'musicSteelDream',
  music_snowfall: 'musicSnowfall',
  music_forest_walk: 'musicForestWalk',
  music_vapor_trail: 'musicVaporTrail',
  music_puzzle_focus: 'musicPuzzleFocus',
  music_thunder_room: 'musicThunderRoom',
  music_koto_steps: 'musicKotoSteps',
  music_western_dust: 'musicWesternDust',
  music_deep_house: 'musicDeepHouse',
  music_chip_calm: 'musicChipCalm',
  music_marimba_run: 'musicMarimbaRun',
  music_cosmic_bell: 'musicCosmicBell',
};

const MUSIC_TRACK_VOLUME_MULTIPLIERS: Partial<Record<BuiltInMusicTrackKey, number>> = {
  musicLofi: 0.78,
  musicCave: 0.72,
  musicSpace: 0.62,
  musicAmbient: 0.64,
  musicChoir: 0.66,
  musicMusicBox: 0.72,
  musicHarp: 0.7,
  musicArcade: 1.08,
  musicDrumBass: 1.05,
  musicTechno: 1.06,
  musicHardstyle: 0.95,
  musicTrap: 0.95,
  musicIndustrial: 0.82,
  musicDungeonLow: 0.76,
  musicSnowfall: 0.72,
  musicPuzzleFocus: 0.7,
  musicThunderRoom: 0.84,
  musicDeepHouse: 0.94,
};

function getMusicVolumeMultiplier(musicPackId: string): number {
  // the songs are loudness-normalized
  if (isPlaylistPack(musicPackId)) return 1;
  const track = getMusicTrackKey(musicPackId);
  return track.startsWith('remote:') ? 1 : MUSIC_TRACK_VOLUME_MULTIPLIERS[track as BuiltInMusicTrackKey] ?? 1;
}

function getSfxVolumeMultiplier(sfxPackId: string): number {
  return SFX_PACK_VOLUME_MULTIPLIERS[sfxPackId] ?? 1;
}

/** The songs of the default music: each plays to its end, then another one starts (never the same twice in a row). */
export const MUSIC_PLAYLIST: MusicTrackKey[] = [
  'cc0Stage1', 'cc0Stage2', 'cc0Relaxed', 'cc0Storytime', 'cc0SpaceUpbeat',
  'cc0Sports3', 'cc0SportsFinal', 'cc0Action6', 'cc0Action7', 'cc0Action9',
];
/** The fast songs belong to the block games; the menu does without them. */
const ACTION_SONGS: MusicTrackKey[] = ['cc0Action6', 'cc0Action7', 'cc0Action9'];
/** Songs to think to: the fewest and softest beats of the ten. For the board games and the camp. */
const CALM_SONGS: MusicTrackKey[] = ['cc0Relaxed', 'cc0Storytime', 'cc0SpaceUpbeat', 'cc0Stage1'];
const SCENE_SONGS: Record<MusicScene, MusicTrackKey[]> = {
  action: MUSIC_PLAYLIST,
  menu: MUSIC_PLAYLIST.filter((song) => !ACTION_SONGS.includes(song)),
  board: CALM_SONGS,
  siege: CALM_SONGS,
};
/** The Siege has a voice of its own (wind, fire, the horn): the songs step back behind it. */
const SCENE_GAIN: Record<MusicScene, number> = { menu: 1, action: 1, board: 1, siege: 0.5 };
/** The music at the end of a game, so the result is heard. */
const DUCK_GAIN = 0.5;
const DUCK_MS = 1600;
const GAME_END_SOUNDS: ReadonlySet<SoundType> = new Set<SoundType>(['gameOver', 'chessWin', 'chessLose', 'chessDraw']);

/** Every music pack plays songs: its own playlist, one song after another. */
export function isPlaylistPack(musicPackId: string): boolean {
  return musicPackId.length > 0;
}

const isDefaultPack = (musicPackId: string) => musicPackId === 'music_classic' || !musicPackId.startsWith('music_');

/** The songs of a pack: the songs inside the app for the default music (which of them, the screen decides), the pack's
 * website songs otherwise: a player who chose a pack hears it everywhere. */
export function playlistForMusicPack(musicPackId: string, scene: MusicScene = 'action'): MusicTrackKey[] {
  if (isDefaultPack(musicPackId)) return SCENE_SONGS[scene];
  const songs = playlistForPack(musicPackId);
  return songs.length > 0 ? songs.map((song) => `remote:${song.id}` as MusicTrackKey) : SCENE_SONGS[scene];
}

/** The next song of a playlist: a random one that is not the one that just played. */
export function nextPlaylistTrack(current: MusicTrackKey | null, random: () => number = Math.random, list: MusicTrackKey[] = MUSIC_PLAYLIST): MusicTrackKey {
  const choices = list.length > 1 ? list.filter((key) => key !== current) : list;
  return choices[Math.floor(random() * choices.length) % choices.length];
}

export function getMusicTrackKey(musicPackId: string): MusicTrackKey {
  return MUSIC_PACK_TRACKS[musicPackId] ?? 'backgroundMusic';
}

export function hasMusicTrackForPack(musicPackId: string): boolean {
  return Object.prototype.hasOwnProperty.call(MUSIC_PACK_TRACKS, musicPackId);
}

interface SfxRoleAssets {
  place: SfxAssetKey;
  clear: SfxAssetKey;
  click: SfxAssetKey;
}

const sfxPack = (base: string): SfxRoleAssets => ({
  place: `sfx${base}Place` as SfxAssetKey,
  clear: `sfx${base}Clear` as SfxAssetKey,
  click: `sfx${base}Click` as SfxAssetKey,
});

const SFX_PACK_ASSETS: Record<string, SfxRoleAssets> = {
  sfx_wood: sfxPack('Wood'),
  sfx_glass: sfxPack('Glass'),
  sfx_retro: sfxPack('Retro'),
  sfx_metal: sfxPack('Metal'),
  sfx_wood_oak: sfxPack('Paper'),
  sfx_wood_bamboo: sfxPack('Bubble'),
  sfx_wood_chest: sfxPack('Laser'),
  sfx_wood_plank: sfxPack('Stone'),
  sfx_wood_forest: sfxPack('Water'),
  sfx_glass_frost: sfxPack('Electric'),
  sfx_glass_prism: sfxPack('Toy'),
  sfx_glass_ice: sfxPack('Clay'),
  sfx_glass_neon: sfxPack('Bell'),
  sfx_glass_chime: sfxPack('Whoosh'),
  sfx_retro_chip: sfxPack('Typewriter'),
  sfx_retro_terminal: sfxPack('Spring'),
  sfx_retro_laser: sfxPack('Ice'),
  sfx_retro_coin: sfxPack('Fire'),
  sfx_retro_console: sfxPack('Coin'),
  sfx_metal_steel: sfxPack('Drum'),
  sfx_metal_anvil: sfxPack('SciFi'),
  sfx_metal_robot: sfxPack('Snap'),
  sfx_metal_cyber: sfxPack('Pluck'),
  sfx_metal_titan: sfxPack('Soft'),
  sfx_camera: sfxPack('Camera'),
  sfx_clock: sfxPack('Clock'),
  sfx_rubber: sfxPack('Rubber'),
  sfx_ceramic: sfxPack('Ceramic'),
  sfx_spark: sfxPack('Spark'),
  sfx_bass: sfxPack('Bass'),
  sfx_digital: sfxPack('Digital'),
  sfx_magic: sfxPack('Magic'),
  sfx_crunch: sfxPack('Crunch'),
  sfx_wind: sfxPack('Wind'),
  sfx_quartz: sfxPack('Quartz'),
  sfx_velvet: sfxPack('Velvet'),
  sfx_arcade: sfxPack('Arcade'),
  sfx_moon: sfxPack('Moon'),
  sfx_jade: sfxPack('Jade'),
  sfx_rain: sfxPack('Rain'),
  sfx_pearl: sfxPack('Pearl'),
  sfx_thunder: sfxPack('Thunder'),
  sfx_neon: sfxPack('Neon'),
  sfx_snow: sfxPack('Snow'),
  sfx_copper: sfxPack('Copper'),
  sfx_ghost: sfxPack('Ghost'),
  sfx_lime: sfxPack('Lime'),
  sfx_orbit: sfxPack('Orbit'),
  sfx_bronze: sfxPack('Bronze'),
  sfx_silk: sfxPack('Silk'),
  sfx_starlight: sfxPack('Starlight'),
  sfx_clack: sfxPack('Clack'),
  sfx_peach: sfxPack('Peach'),
  sfx_void: sfxPack('Void'),
};

const SFX_PACK_VOLUME_MULTIPLIERS: Record<string, number> = {
  sfx_glass: 0.92,
  sfx_retro: 1.05,
  sfx_metal: 1.12,
  sfx_wood: 0.98,
  sfx_bass: 0.82,
  sfx_clock: 0.88,
  sfx_ceramic: 0.9,
  sfx_spark: 0.86,
  sfx_wind: 0.76,
  sfx_velvet: 0.78,
  sfx_moon: 0.82,
  sfx_thunder: 0.88,
  sfx_snow: 0.84,
  sfx_void: 0.86,
};

function getSfxRole(type: SoundType): keyof SfxRoleAssets | null {
  if (type === 'placeBlock') return 'place';
  if (type === 'breakLine' || type.startsWith('combo')) return 'clear';
  if (type === 'menuClick' || type === 'buttonHover' || type === 'invalidPlacement') return 'click';
  return null;
}

export function mapSfxForPack(type: SoundType, sfxPackId: string): SfxAssetKey {
  const pack = SFX_PACK_ASSETS[sfxPackId];
  const role = getSfxRole(type);
  return pack && role ? pack[role] : type;
}

export function hasSfxAssetsForPack(sfxPackId: string): boolean {
  return sfxPackId === 'sfx_classic' || Object.prototype.hasOwnProperty.call(SFX_PACK_ASSETS, sfxPackId);
}

/**
 * Our songs average about -17 dB and play at half volume by default; the chess, card and board effects were recorded
 * at -9 to -13 dB and the bought packs about 7 dB hotter than the classic effects, so they are turned down.
 * A message is news, not an event of the game: a little quieter than the rest.
 */
export function sfxGain(type: SoundType, assetKey: string): number {
  if (type === 'chatPing') return 0.75;
  if (/^(chess|card|shot|ship|tic[XO]|checkers)/.test(type)) return 0.6;
  return assetKey === type ? 1 : 0.7;
}

// Статичные импорты звуков вместо динамических
// В React Native require() требует статических путей
// Мы будем использовать функцию, которая выбирает правильный ресурс по имени
const getSoundResource = (type: SoundAssetKey) => {
  const mappedResource = SFX_RESOURCES[type as SfxAssetKey] ?? MUSIC_TRACK_RESOURCES[type as BuiltInMusicTrackKey];
  if (mappedResource) return mappedResource;
  // Используем switch вместо динамического пути
  switch (type) {
    case 'placeBlock': 
      try { return require('../assets/sounds/place-block.mp3'); } catch { return null; }
    case 'breakLine': 
      try { return require('../assets/sounds/pixel-break-line.mp3'); } catch { return null; }
    case 'comboBreak': 
      try { return require('../assets/sounds/pixel-combo-break.mp3'); } catch { return null; }
    case 'comboX2': 
      try { return require('../assets/sounds/pixel-combo-x2.mp3'); } catch { return null; }
    case 'comboX3': 
      try { return require('../assets/sounds/pixel-combo-x3.mp3'); } catch { return null; }
    case 'comboX4': 
      try { return require('../assets/sounds/pixel-combo-x4.mp3'); } catch { return null; }
    case 'comboX5': 
      try { return require('../assets/sounds/pixel-combo-x5.mp3'); } catch { return null; }
    case 'gameOver': 
      try { return require('../assets/sounds/pixel-game-over.mp3'); } catch { return null; }
    case 'menuClick': 
      try { return require('../assets/sounds/menu-click.mp3'); } catch { return null; }
    case 'invalidPlacement': 
      try { return require('../assets/sounds/invalid-placement.mp3'); } catch { return null; }
    case 'buttonHover': 
      try { return require('../assets/sounds/button-hover.mp3'); } catch { return null; }
    case 'backgroundMusic': 
      try { return require('../assets/sounds/background-music.mp3'); } catch { return null; }
    case 'musicLofi':
      try { return require('../assets/sounds/generated/music-lofi.mp3'); } catch { return null; }
    case 'musicArcade':
      try { return require('../assets/sounds/generated/music-arcade.mp3'); } catch { return null; }
    case 'musicCave':
      try { return require('../assets/sounds/generated/music-cave.mp3'); } catch { return null; }
    case 'musicSpace':
      try { return require('../assets/sounds/generated/music-space.mp3'); } catch { return null; }
    case 'sfxWoodPlace':
      try { return require('../assets/sounds/generated/sfx-wood-place.mp3'); } catch { return null; }
    case 'sfxWoodClear':
      try { return require('../assets/sounds/generated/sfx-wood-clear.mp3'); } catch { return null; }
    case 'sfxWoodClick':
      try { return require('../assets/sounds/generated/sfx-wood-click.mp3'); } catch { return null; }
    case 'sfxGlassPlace':
      try { return require('../assets/sounds/generated/sfx-glass-place.mp3'); } catch { return null; }
    case 'sfxGlassClear':
      try { return require('../assets/sounds/generated/sfx-glass-clear.mp3'); } catch { return null; }
    case 'sfxGlassClick':
      try { return require('../assets/sounds/generated/sfx-glass-click.mp3'); } catch { return null; }
    case 'sfxRetroPlace':
      try { return require('../assets/sounds/generated/sfx-retro-place.mp3'); } catch { return null; }
    case 'sfxRetroClear':
      try { return require('../assets/sounds/generated/sfx-retro-clear.mp3'); } catch { return null; }
    case 'sfxRetroClick':
      try { return require('../assets/sounds/generated/sfx-retro-click.mp3'); } catch { return null; }
    case 'sfxMetalPlace':
      try { return require('../assets/sounds/generated/sfx-metal-place.mp3'); } catch { return null; }
    case 'sfxMetalClear':
      try { return require('../assets/sounds/generated/sfx-metal-clear.mp3'); } catch { return null; }
    case 'sfxMetalClick':
      try { return require('../assets/sounds/generated/sfx-metal-click.mp3'); } catch { return null; }
    default:
      return null;
  }
};

// Класс для управления звуковыми эффектами
export class SoundManager {
  // Sound effects reuse their players. A new player for every sound, never released (remove() only forgets it),
  // piled up native players until the music stuttered and dropped out.
  private sfxPool: PooledSfxPlayer[] = [];
  private musicStalledChecks = 0;
  private musicTracks: Map<MusicTrackKey, AudioPlayer> = new Map();
  private currentMusicKey: MusicTrackKey = 'backgroundMusic';
  /** The default music: songs one after another instead of one looping track. */
  private playlistMode = false;
  private playlist: MusicTrackKey[] = MUSIC_PLAYLIST;
  private playlistPack: string | null = null;
  private advancingPlaylist = false;
  private musicPlaying = false;
  private initialized = false;
  private musicRequestId = 0;
  private musicRate = 1;
  private musicLoopTimer: ReturnType<typeof setInterval> | null = null;
  private musicLooping = false;
  private currentMusicVolume = 1;
  private scene: MusicScene = 'menu';
  private ducked = false;
  private duckTimer: ReturnType<typeof setTimeout> | null = null;
  /** The share of the player's own volume that plays now: the screen's level and the hush at the end of a game. */
  private mix = 1;
  private mixRequestId = 0;
  private webAudioUnlocked = Platform.OS !== 'web';
  private webAudioUnlockListening = false;
  private pendingWebMusic: { volume?: number; musicPackId: string } | null = null;
  /** The Siege plays music of its own: until it is done the songs wait, and this is what goes on afterwards. */
  private yielded = false;
  private heldMusic: { volume?: number; musicPackId: string } | null = null;

  // Загрузка настроек
  async loadSettings() {
    try {
      const musicVolume = await AsyncStorage.getItem(MUSIC_VOLUME_KEY);
      const sfxVolume = await AsyncStorage.getItem(SFX_VOLUME_KEY);
      const musicEnabled = await AsyncStorage.getItem(MUSIC_ENABLED_KEY);
      const sfxEnabled = await AsyncStorage.getItem(SFX_ENABLED_KEY);
      
      return {
        musicVolume: musicVolume !== null ? parseFloat(musicVolume) : 0.5,
        sfxVolume: sfxVolume !== null ? parseFloat(sfxVolume) : 0.7,
        musicEnabled: musicEnabled !== null ? musicEnabled === 'true' : true,
        sfxEnabled: sfxEnabled !== null ? sfxEnabled === 'true' : true
      };
    } catch (error) {
      console.error('Error loading sound settings:', error);
      return {
        musicVolume: 0.5,
        sfxVolume: 0.7,
        musicEnabled: true,
        sfxEnabled: true
      };
    }
  }

  // Сохранение настроек
  async saveSettings(settings: {
    musicVolume?: number;
    sfxVolume?: number;
    musicEnabled?: boolean;
    sfxEnabled?: boolean;
  }) {
    try {
      if (settings.musicVolume !== undefined) {
        await AsyncStorage.setItem(MUSIC_VOLUME_KEY, settings.musicVolume.toString());
      }
      if (settings.sfxVolume !== undefined) {
        await AsyncStorage.setItem(SFX_VOLUME_KEY, settings.sfxVolume.toString());
      }
      if (settings.musicEnabled !== undefined) {
        await AsyncStorage.setItem(MUSIC_ENABLED_KEY, settings.musicEnabled.toString());
      }
      if (settings.sfxEnabled !== undefined) {
        await AsyncStorage.setItem(SFX_ENABLED_KEY, settings.sfxEnabled.toString());
      }
    } catch (error) {
      console.error('Error saving sound settings:', error);
    }
  }

  private async loadMusicSafely(key: MusicTrackKey): Promise<AudioPlayer | null> {
    try {
      let soundResource: ReturnType<typeof getSoundResource> | { uri: string } | null;
      if (key.startsWith('remote:')) {
        const songId = key.slice('remote:'.length);
        // a song played before is on the device; offline and never played, there is nothing to load
        const uri = await resolveMusicSource(songId, songUrl(songId, isDiscordActivityRuntime()));
        if (!uri) {
          console.log(`Song "${songId}" is not saved and there is no network`);
          return null;
        }
        soundResource = { uri };
      } else {
        soundResource = getSoundResource(key as SoundType);
      }
      if (!soundResource) {
        console.log(`Resource not found for music "${key}"`);
        return null;
      }

      const music = createAudioPlayer(soundResource);
      if (music) {
        music.loop = false;
        this.musicTracks.set(key, music);
        return music;
      }
    } catch (error) {
      console.log(`Error loading music "${key}": ${error}`);
    }
    return null;
  }

  private async getOrLoadMusic(key: MusicTrackKey): Promise<AudioPlayer | null> {
    return this.musicTracks.get(key) ?? await this.loadMusicSafely(key);
  }

  private stopSoftLoopMonitor() {
    if (this.musicLoopTimer) {
      clearInterval(this.musicLoopTimer);
      this.musicLoopTimer = null;
    }
    this.musicLooping = false;
  }

  private startSoftLoopMonitor() {
    this.stopSoftLoopMonitor();
    let rest = 0;
    this.musicLoopTimer = setInterval(() => {
      // Every question to the player is answered by the main thread of the phone, and the game stands still until it is. When
      // that thread is overloaded the answers take seconds: then it is asked seldom, so that most of the time stays with the game.
      const asked = Date.now();
      if (asked < rest) return;
      void this.maybeSoftLoopCurrentMusic();
      const took = Date.now() - asked;
      if (took > SLOW_ANSWER_MS) rest = asked + took * 10;
    }, SOFT_LOOP_INTERVAL_MS);
  }

  private async maybeSoftLoopCurrentMusic() {
    if (!this.musicPlaying || this.musicLooping) {
      this.musicStalledChecks = 0;
      return;
    }

    const music = this.musicTracks.get(this.currentMusicKey);
    if (!music) {
      return;
    }

    if (this.playlistMode) {
      const duration = Number(music.duration) || 0;
      const currentTime = Number(music.currentTime) || 0;
      if (music.loop) music.loop = false;
      const ended = duration > 0 && (currentTime >= duration || (!music.playing && !music.isBuffering && currentTime >= duration - 1));
      if (ended) await this.advancePlaylist();
      else if (!music.playing && !music.isBuffering) {
        this.musicStalledChecks += 1;
        // a website song that does not start (no internet): the songs inside the app play instead. A song that is
        // still loading gets much longer than one that loaded and stopped; the pack is tried again next time.
        const giveUpAfter = music.isLoaded ? MUSIC_STALL_CHECKS * 3 : REMOTE_LOAD_CHECKS;
        if (this.currentMusicKey.startsWith('remote:') && currentTime === 0 && this.musicStalledChecks >= giveUpAfter) {
          this.musicStalledChecks = 0;
          this.playlist = SCENE_SONGS[this.scene];
          this.playlistPack = null;
          await this.advancePlaylist();
          return;
        }
        if (this.musicStalledChecks % MUSIC_STALL_CHECKS === 0 && this.musicStalledChecks > 0) {
          try { music.play(); } catch {}
        }
      } else this.musicStalledChecks = 0;
      return;
    }

    // The track should be playing but is not (a seek that never resumed, the system stopping the player): after
    // about a second of silence start it again, from the top when it had run out.
    if (!music.playing && !music.isBuffering) {
      this.musicStalledChecks += 1;
      if (this.musicStalledChecks >= MUSIC_STALL_CHECKS) {
        this.musicStalledChecks = 0;
        const ended = (Number(music.duration) || 0) - (Number(music.currentTime) || 0) < SOFT_LOOP_WINDOW_SECONDS;
        try {
          if (ended) {
            const requestId = this.musicRequestId;
            await music.seekTo(0);
            if (requestId !== this.musicRequestId || !this.musicPlaying) return;
          }
          music.volume = this.level();
          music.play();
        } catch (error) {
          console.log('Music restart failed:', error);
        }
      }
      return;
    }
    this.musicStalledChecks = 0;

    const duration = Number(music.duration) || 0;
    const currentTime = Number(music.currentTime) || 0;
    // a short loop repeats by itself, with no fade
    const seamless = isSeamlessLoopDuration(duration);
    if (music.loop !== seamless) music.loop = seamless;
    if (seamless) return;
    if (duration <= SOFT_LOOP_WINDOW_SECONDS + 0.5 || duration - currentTime > SOFT_LOOP_WINDOW_SECONDS) {
      return;
    }

    await this.softRestartCurrentMusic();
  }

  // Start quietly even when the first PCM sample is loud. A delayed load must not
  // consume the fade before the player starts producing audio.
  private startTrack(player: AudioPlayer, requestId: number) {
    player.volume = this.level() * 0.08;
    player.play();
    const ramp = async () => {
      for (let step = 1, polls = 0; step <= 6; polls++) {
        await delay(16);
        if (requestId !== this.musicRequestId || !this.musicPlaying) return;
        if (!player.playing && polls < 60) continue;
        player.volume = this.level() * (step++ / 6);
      }
    };
    void ramp().catch(error => console.log('Music fade failed:', error));
  }

  /** The song ended: the next one of the playlist starts from its beginning. The old player is freed. */
  private async advancePlaylist() {
    if (this.advancingPlaylist) return;
    this.advancingPlaylist = true;
    const requestId = this.musicRequestId;
    try {
      const previousKey = this.currentMusicKey;
      let nextKey = nextPlaylistTrack(previousKey, Math.random, this.playlist);
      let next = await this.getOrLoadMusic(nextKey);
      if (requestId !== this.musicRequestId || !this.musicPlaying) return;
      if (!next && nextKey.startsWith('remote:')) {
        // not saved and offline: continue with the songs inside the app
        this.playlist = SCENE_SONGS[this.scene];
        this.playlistPack = null;
        nextKey = nextPlaylistTrack(previousKey, Math.random, this.playlist);
        next = await this.getOrLoadMusic(nextKey);
      }
      if (!next || requestId !== this.musicRequestId || !this.musicPlaying) return;
      const previous = this.musicTracks.get(previousKey);
      if (previous && previous !== next) {
        this.musicTracks.delete(previousKey);
        releasePlayer(previous);
      }
      this.currentMusicKey = nextKey;
      next.loop = false;
      next.volume = this.level();
      try { next.setPlaybackRate(this.musicRate, 'high'); } catch {}
      await next.seekTo(0);
      if (requestId !== this.musicRequestId || !this.musicPlaying) return;
      this.startTrack(next, requestId);
    } catch (error) {
      console.log('Next song failed:', error);
    } finally {
      this.advancingPlaylist = false;
    }
  }

  private async softRestartCurrentMusic() {
    if (this.musicLooping) {
      return;
    }

    const requestId = this.musicRequestId;
    const music = this.musicTracks.get(this.currentMusicKey);
    if (!music || !this.musicPlaying) {
      return;
    }

    this.musicLooping = true;
    const targetVolume = this.level();

    try {
      for (let step = 1; step <= SOFT_LOOP_FADE_STEPS; step += 1) {
        if (requestId !== this.musicRequestId || !this.musicPlaying) return;
        music.volume = targetVolume * (1 - step / SOFT_LOOP_FADE_STEPS);
        await delay(SOFT_LOOP_FADE_STEP_MS);
      }

      if (requestId !== this.musicRequestId || !this.musicPlaying) return;
      await music.seekTo(0);
      if (requestId !== this.musicRequestId || !this.musicPlaying) return;
      music.play();

      for (let step = 1; step <= SOFT_LOOP_FADE_STEPS; step += 1) {
        if (requestId !== this.musicRequestId || !this.musicPlaying) return;
        music.volume = targetVolume * (step / SOFT_LOOP_FADE_STEPS);
        await delay(SOFT_LOOP_FADE_STEP_MS);
      }

      if (requestId === this.musicRequestId && this.musicPlaying) music.volume = this.level();
    } catch (error) {
      console.log('Soft music loop failed:', error);
    } finally {
      this.musicLooping = false;
    }
  }

  private canPlayOneShotNow(): boolean {
    if (Platform.OS !== 'web' || this.webAudioUnlocked) {
      return true;
    }

    if (typeof navigator === 'undefined') {
      return false;
    }

    const userActivation = (navigator as Navigator & {
      userActivation?: { isActive?: boolean; hasBeenActive?: boolean };
    }).userActivation;

    return userActivation?.hasBeenActive === true || userActivation?.isActive === true;
  }

  private playOneShot(key: string, resource: unknown, volume: number) {
    if (!this.canPlayOneShotNow()) {
      return;
    }

    const now = Date.now();
    const sameKey = this.sfxPool.filter((entry) => entry.key === key);
    // a free player of this sound, else a new one while there are few, else the one started longest ago
    let entry = sameKey.find((candidate) => now - candidate.startedAt > SFX_START_GRACE_MS && !candidate.player.playing);
    if (!entry && sameKey.length < SFX_PLAYERS_PER_SOUND) {
      entry = { key, player: createAudioPlayer(resource as any, { keepAudioSessionActive: true }), startedAt: 0 };
      this.sfxPool.push(entry);
      this.trimSfxPool(entry);
    }
    entry ??= sameKey.reduce((oldest, candidate) => (candidate.startedAt < oldest.startedAt ? candidate : oldest));

    entry.startedAt = now;
    // most recently used last, so trimming drops the least recently used first
    const chosen = entry;
    this.sfxPool = [...this.sfxPool.filter((candidate) => candidate !== chosen), chosen];
    chosen.player.volume = volume;
    void chosen.player.seekTo(0);
    chosen.player.play();
  }

  /** Keeps at most SFX_POOL_LIMIT players, releasing the least recently used ones (idle ones first). */
  private trimSfxPool(keep: PooledSfxPlayer) {
    while (this.sfxPool.length > SFX_POOL_LIMIT) {
      const now = Date.now();
      const victim = this.sfxPool.find((candidate) => candidate !== keep && now - candidate.startedAt > SFX_START_GRACE_MS && !candidate.player.playing)
        ?? this.sfxPool.find((candidate) => candidate !== keep);
      if (!victim) return;
      this.sfxPool = this.sfxPool.filter((candidate) => candidate !== victim);
      releasePlayer(victim.player);
    }
  }

  private pauseMusicTracksExcept(activeKey: MusicTrackKey) {
    this.musicTracks.forEach((music, key) => {
      if (key !== activeKey) {
        music.pause();
        void music.seekTo(0);
      }
    });
  }

  // Инициализация звуков
  private completeWebAudioUnlock = () => {
    if (Platform.OS !== 'web') return;

    this.webAudioUnlocked = true;
    this.webAudioUnlockListening = false;

    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.completeWebAudioUnlock, true);
      window.removeEventListener('keydown', this.completeWebAudioUnlock, true);
      window.removeEventListener('touchend', this.completeWebAudioUnlock, true);
    }

    const pending = this.pendingWebMusic;
    this.pendingWebMusic = null;
    if (pending) void this.playMusic(pending.volume, pending.musicPackId);
  };

  private waitForWebAudioUnlock(volume: number | undefined, musicPackId: string): boolean {
    if (Platform.OS !== 'web' || this.webAudioUnlocked) {
      return false;
    }

    // The user may already have interacted while settings were loading or music was muted.
    if (this.canPlayOneShotNow()) {
      this.pendingWebMusic = null;
      this.completeWebAudioUnlock();
      return false;
    }
    this.pendingWebMusic = { volume, musicPackId };

    if (!this.webAudioUnlockListening && typeof window !== 'undefined') {
      this.webAudioUnlockListening = true;
      window.addEventListener('pointerdown', this.completeWebAudioUnlock, { once: true, capture: true });
      window.addEventListener('keydown', this.completeWebAudioUnlock, { once: true, capture: true });
      window.addEventListener('touchend', this.completeWebAudioUnlock, { once: true, capture: true });
    }

    return true;
  }

  async initialize() {
    if (this.initialized) return;

    try {
      await setAudioModeAsync(getAudioModeOptions()).catch(err => console.log('Error setting audio mode:', err));
      this.initialized = true;
    } catch (error) {
      console.error('Error initializing sounds:', error);
    }
  }

  // Get appropriate combo sound based on combo count
  getComboSound(comboCount: number): SoundType {
    if (comboCount >= 5) return 'comboX5';
    if (comboCount >= 4) return 'comboX4';
    if (comboCount >= 3) return 'comboX3';
    if (comboCount >= 2) return 'comboX2';
    return 'comboBreak';
  }

  // Воспроизведение звукового эффекта
  async playSfx(type: SfxAssetKey, volume?: number, sfxPackId?: string) {
    // Nothing sounds while the player is in another app: a bell of the Siege or a move of an opponent would be heard there.
    if (!appInFront()) return;
    try {
      if (!this.initialized) {
        await this.initialize();
        if (!appInFront()) return;
      }
      
      const soundResource = getSoundResource(type);
      if (soundResource) {
        this.playOneShot(type, soundResource, volume ?? 1);
      } else {
        console.log('Sound not found:', type);
      }
    } catch (error) {
      console.error(`Error playing sound ${type}:`, error);
    }
  }

  // Воспроизведение фоновой музыки
  async playMusic(volume?: number, musicPackId: string = 'music_classic') {
    if (this.waitForWebAudioUnlock(volume, musicPackId)) {
      return;
    }
    this.heldMusic = { volume, musicPackId };
    // asked for behind another app: the return to the screen asks again
    if (this.yielded || !appInFront()) return;

    const requestId = ++this.musicRequestId;

    try {
      if (!this.initialized) {
        await this.initialize();
      }

      if (requestId !== this.musicRequestId) return;

      const playlist = isPlaylistPack(musicPackId);
      this.playlistMode = playlist;
      const packChanged = playlist && this.playlistPack !== musicPackId;
      if (packChanged) {
        this.playlistPack = musicPackId;
        this.playlist = playlistForMusicPack(musicPackId, this.scene);
      }
      // A new pack always starts one of its songs, never the song that is playing now: some packs share a song,
      // and keeping it made a pack change sound as if nothing happened. The same pack (volume change, return from
      // the background) keeps its song.
      let musicKey = playlist
        ? (!packChanged && this.playlist.includes(this.currentMusicKey)
          ? this.currentMusicKey
          : nextPlaylistTrack(this.currentMusicKey, Math.random, this.playlist))
        : getMusicTrackKey(musicPackId);
      let nextMusic = await this.getOrLoadMusic(musicKey);
      if (requestId !== this.musicRequestId) return;
      if (!nextMusic && musicKey.startsWith('remote:')) {
        // a pack song that is neither saved on the device nor reachable: the songs inside the app play instead
        this.playlist = SCENE_SONGS[this.scene];
        this.playlistPack = null;
        musicKey = nextPlaylistTrack(this.currentMusicKey, Math.random, this.playlist);
        nextMusic = await this.getOrLoadMusic(musicKey);
        if (requestId !== this.musicRequestId) return;
      }
      if (!nextMusic) return;

      if (musicKey !== this.currentMusicKey) {
        this.pauseMusicTracksExcept(musicKey);
        // songs of another pack are not needed any more: free them (each holds a stream from the website)
        this.musicTracks.forEach((player, key) => {
          if (key !== musicKey && !this.playlist.includes(key)) {
            this.musicTracks.delete(key);
            releasePlayer(player);
          }
        });
        this.currentMusicKey = musicKey;
        this.musicPlaying = false;
      } else {
        this.pauseMusicTracksExcept(musicKey);
      }

      this.currentMusicVolume = volume ?? 1;
      nextMusic.volume = this.level();
      if (!this.musicPlaying) {
        this.startTrack(nextMusic, requestId);
        this.musicPlaying = true;
      }
      this.startSoftLoopMonitor();
    } catch (error) {
      if (String(error).includes('NotAllowedError')) {
        console.log('Background music will start after user interaction.');
        return;
      }
      console.error('Error playing background music:', error);
    }
  }

  private level() {
    return this.currentMusicVolume * this.mix;
  }

  /** Moves the level smoothly to `target`; a newer move takes over from where this one is. */
  private async glide(target: number, ms: number) {
    const id = ++this.mixRequestId;
    const from = this.mix;
    const steps = Math.max(1, Math.round(ms / 40));
    for (let step = 1; step <= steps; step += 1) {
      await delay(40);
      if (id !== this.mixRequestId) return false;
      this.mix = from + (target - from) * (step / steps);
      const music = this.musicTracks.get(this.currentMusicKey);
      if (music && this.musicPlaying && !this.musicLooping) music.volume = this.level();
    }
    return true;
  }

  /** The Siege takes the music over (its own themes, siege-engine/audio) or gives it back. */
  async yieldMusic(on: boolean) {
    if (this.yielded === on) return;
    this.yielded = on;
    if (on) {
      // another change of the level on the way (a new screen) is of no matter: it ends in silence as well
      if (this.musicPlaying) await this.glide(0, 600);
      // a song whose file is still on its way: a browser complains when it is stopped before it has begun, and it is silent anyway
      for (let i = 0; i < 300 && this.yielded && this.musicPlaying && this.musicTracks.get(this.currentMusicKey)?.currentTime === 0; i++) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      if (this.yielded) await this.pauseMusic();
      return;
    }
    const held = this.heldMusic;
    this.mixRequestId += 1;
    if (!held || shouldPauseMusicForAppState(AppState.currentState)) {
      this.mix = this.targetMix();
      return;
    }
    // a song the hand-over had no time to stop comes back up from where it is
    if (!this.musicPlaying) {
      this.mix = 0;
      await this.playMusic(held.volume, held.musicPackId);
      if (this.yielded) return;
    }
    await this.glide(this.targetMix(), 900);
  }

  private targetMix() {
    if (this.yielded) return 0;
    return SCENE_GAIN[this.scene] * (this.ducked ? DUCK_GAIN : 1);
  }

  /** Another screen: its level, and with the default music its songs. A song that fits both plays on. */
  async setScene(scene: MusicScene) {
    if (this.scene === scene) return;
    this.scene = scene;
    if (this.playlistPack === null || isDefaultPack(this.playlistPack)) this.playlist = SCENE_SONGS[scene];
    if (!this.musicPlaying) {
      this.mixRequestId += 1;
      this.mix = this.targetMix();
      return;
    }
    if (this.playlist.includes(this.currentMusicKey)) {
      await this.glide(this.targetMix(), 600);
      return;
    }
    if (!(await this.glide(0, 600))) return;
    this.mix = this.targetMix();
    if (this.musicPlaying) await this.advancePlaylist();
  }

  /** The game is over: the music steps back for a moment, so the result is heard, and returns. */
  duckMusic() {
    if (this.duckTimer) clearTimeout(this.duckTimer);
    this.ducked = true;
    void this.glide(this.targetMix(), 120);
    this.duckTimer = setTimeout(() => {
      this.duckTimer = null;
      this.ducked = false;
      void this.glide(this.targetMix(), 600);
    }, DUCK_MS);
  }

  /** Plays the music faster or slower (1 = normal); used for the "board is almost full" signal. */
  setMusicRate(rate: number) {
    if (this.musicRate === rate) return;
    this.musicRate = rate;
    try {
      this.musicTracks.forEach((music) => music.setPlaybackRate(rate, 'high'));
    } catch (error) {
      console.log('Music rate change failed:', error);
    }
  }

  // Остановка фоновой музыки
  async stopMusic() {
    this.pendingWebMusic = null;
    this.heldMusic = null;
    try {
      this.musicRequestId++;
      this.stopSoftLoopMonitor();
      this.musicTracks.forEach((music) => {
        music.pause();
        void music.seekTo(0);
      });
      this.musicPlaying = false;
    } catch (error) {
      console.error('Error stopping background music:', error);
    }
  }

  // Пауза фоновой музыки
  async pauseMusic() {
    this.pendingWebMusic = null;
    try {
      this.musicRequestId++;
      this.stopSoftLoopMonitor();
      this.musicTracks.forEach((music) => {
        music.pause();
      });
      this.musicPlaying = false;
    } catch (error) {
      console.error('Error pausing background music:', error);
    }
  }

  stopSfx() {
    this.sfxPool.forEach(({ player }) => {
      try {
        player.pause();
      } catch {}
    });
  }

  // Обновление громкости фоновой музыки
  async updateMusicVolume(volume: number, musicPackId: string = 'music_classic') {
    try {
      if (this.pendingWebMusic) this.pendingWebMusic = { volume, musicPackId };
      this.currentMusicVolume = volume;
      if (this.heldMusic) this.heldMusic = { volume, musicPackId };
      const musicKey: MusicTrackKey = this.currentMusicKey;
      const music = this.musicTracks.get(musicKey);
      if (music) {
        music.volume = this.level();
      }
    } catch (error) {
      console.error('Error updating background music volume:', error);
    }
  }
}

// Экспортируем экземпляр менеджера звуков
export const soundManager = new SoundManager();

/** See SoundManager.setMusicRate. */
export function setMusicRate(rate: number) {
  soundManager.setMusicRate(rate);
}

// Хук для управления звуком
export function useSoundSettings(options: { manageMusicPlayback?: boolean } = {}) {
  const manageMusicPlayback = options.manageMusicPlayback ?? false;
  const [ready, setReady] = useAtom(soundReadyAtom);
  const [musicVolume, setMusicVolume] = useAtom(musicVolumeAtom);
  const [sfxVolume, setSfxVolume] = useAtom(sfxVolumeAtom);
  const [musicEnabled, setMusicEnabled] = useAtom(musicEnabledAtom);
  const [sfxEnabled, setSfxEnabled] = useAtom(sfxEnabledAtom);
  const shopState = useAtomValue(shopStateAtom);
  const shopLoaded = useAtomValue(shopLoadedAtom);
  const musicPackId = shopState.equipped.music;
  const sfxPackId = shopState.equipped.sfx;

  const updateMusicVolume = async (volume: number) => {
    setMusicVolume(volume);
    await soundManager.saveSettings({ musicVolume: volume });
  };

  const updateSfxVolume = async (volume: number) => {
    setSfxVolume(volume);
    await soundManager.saveSettings({ sfxVolume: volume });
  };

  const toggleMusic = async (enabled: boolean) => {
    setMusicEnabled(enabled);
    await soundManager.saveSettings({ musicEnabled: enabled });
  };

  const toggleSfx = async (enabled: boolean) => {
    setSfxEnabled(enabled);
    if (!enabled) soundManager.stopSfx();
    await soundManager.saveSettings({ sfxEnabled: enabled });
  };

  const playSfx = async (type: SoundType) => {
    if (ready && sfxEnabled && sfxVolume > 0) {
      if (GAME_END_SOUNDS.has(type)) soundManager.duckMusic();
      const asset = mapSfxForPack(type, sfxPackId);
      await soundManager.playSfx(asset, sfxVolume * getSfxVolumeMultiplier(sfxPackId) * sfxGain(type, asset), sfxPackId);
    }
  };

  // Play combo sound based on combo count
  const playComboSound = async (comboCount: number) => {
    if (ready && sfxEnabled && sfxVolume > 0) {
      const soundType = soundManager.getComboSound(comboCount);
      const asset = mapSfxForPack(soundType, sfxPackId);
      await soundManager.playSfx(asset, sfxVolume * getSfxVolumeMultiplier(sfxPackId) * sfxGain(soundType, asset), sfxPackId);
    }
  };

  // Инициализация при первом использовании хука
  const initialize = async () => {
    await soundManager.initialize();
    const settings = await soundManager.loadSettings();
    
    setMusicVolume(settings.musicVolume);
    setSfxVolume(settings.sfxVolume);
    setMusicEnabled(settings.musicEnabled);
    setSfxEnabled(settings.sfxEnabled);
    setReady(true);
    
    // The music itself is started by the effect below with the equipped pack: musicPackId here is the value of the
    // first render, before the shop state loads, so playing it here switched every player to the classic pack.
  };

  useEffect(() => {
    // wait for the saved shop state: before it loads the equipped music is the default pack, which would start
    // a classic song for a moment before the player's own pack
    if (!manageMusicPlayback || !ready || !shopLoaded) {
      return;
    }

    if (!musicEnabled) {
      void soundManager.stopMusic();
    } else if (!shouldPauseMusicForAppState(AppState.currentState)) {
      void soundManager.playMusic(musicVolume * getMusicVolumeMultiplier(musicPackId), musicPackId);
    }
  }, [manageMusicPlayback, ready, shopLoaded, musicEnabled, musicPackId, musicVolume]);

  // The Siege makes its own sounds; they follow the same switch and the same slider.
  useEffect(() => {
    if (manageMusicPlayback && ready) siegeAudio?.setVolume(sfxEnabled ? sfxVolume : 0);
  }, [manageMusicPlayback, ready, sfxEnabled, sfxVolume]);
  // So does its music, with those of the music; while it plays, the songs of the app keep still.
  useEffect(() => {
    if (manageMusicPlayback && ready) siegeAudio?.setMusicVolume(musicEnabled ? musicVolume : 0);
  }, [manageMusicPlayback, ready, musicEnabled, musicVolume]);
  useEffect(() => {
    if (manageMusicPlayback) return siegeAudio?.onClaim((on) => void soundManager.yieldMusic(on));
  }, [manageMusicPlayback]);

  // The music is paused while the app is in the background (see app/index.tsx); start it again on return.
  const resumeRef = useRef({ musicEnabled, musicVolume, musicPackId });
  resumeRef.current = { musicEnabled, musicVolume, musicPackId };
  useEffect(() => {
    if (!manageMusicPlayback || !ready || !shopLoaded) {
      return;
    }
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      const current = resumeRef.current;
      if (nextAppState === 'active' && current.musicEnabled) {
        void soundManager.playMusic(current.musicVolume * getMusicVolumeMultiplier(current.musicPackId), current.musicPackId);
      }
    });
    return () => subscription.remove();
  }, [manageMusicPlayback, ready, shopLoaded]);

  return {
    musicVolume,
    sfxVolume,
    musicEnabled,
    sfxEnabled,
    updateMusicVolume,
    updateSfxVolume,
    toggleMusic,
    toggleSfx,
    playSfx,
    playComboSound,
    initialize
  };
}
