import { reloadPage } from "./Portal";
import { atom, useAtom } from "jotai";
import { useCallback } from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { moduleTranslations } from "./i18n";
import { isDiscordActivityRuntime } from "./DiscordEnvironment";

export type Language = "en" | "ru";

export const LANGUAGE_KEY = "APP_LANGUAGE";
export const SUPPORTED_LANGUAGES: Language[] = ["en", "ru"];
export const DEFAULT_LANGUAGE: Language = "en";

export const LANGUAGE_LABELS: Record<Language, string> = {
	en: "English",
	ru: "Русский",
};

export function normalizeLanguage(value: string | null | undefined): Language {
	return value === "ru" ? "ru" : "en";
}

/** The phone or browser language, when it is one we support; English otherwise. */
export function detectDeviceLanguage(): Language {
	try {
		const locale = Intl.DateTimeFormat().resolvedOptions().locale || "";
		const browser = typeof navigator !== "undefined" ? navigator.language || "" : "";
		const russian = /^(ru|be|uk|kk)([-_]|$)/i;
		return russian.test(locale) || russian.test(browser) ? "ru" : DEFAULT_LANGUAGE;
	} catch {
		return DEFAULT_LANGUAGE;
	}
}

// Reads the saved language at startup so font loading can pick a Cyrillic-capable face. With nothing saved yet
// (first launch) the device language is used and saved: switching later reloads the app for the font, which would
// throw a new player out of their first game.
export async function loadStoredLanguage(): Promise<Language> {
	try {
		const stored = await AsyncStorage.getItem(LANGUAGE_KEY);
		if (stored) return normalizeLanguage(stored);
		const detected = detectDeviceLanguage();
		await AsyncStorage.setItem(LANGUAGE_KEY, detected);
		return detected;
	} catch {
		return DEFAULT_LANGUAGE;
	}
}

type Dictionary = Record<string, string>;

const en: Dictionary = {
	"common.on": "On",
	"common.off": "Off",
	"common.back": "Back",
	"common.save": "Save",
	"common.cancel": "Cancel",
	"common.play": "Play",
	"common.host": "Host",
	"common.join": "Join",
	"common.leave": "Leave",
	"common.refresh": "Refresh",
	"common.coins": "Coins",

	// Settings
	"settings.title": "Settings",
	"settings.sound": "Sound",
	"settings.theme": "Theme",
	"settings.language": "Language",
	"settings.languageDesc": "Menu and game text language",
	"settings.updates": "Updates",
	"settings.privacy": "Privacy",
	"settings.about": "About",
	"settings.licenses": "Licenses & credits",
	"settings.github": "Source code on GitHub",
	"settings.analytics": "Help improve the game",
	"settings.analyticsDesc": "Sends anonymous info: screens and modes used, scores, crash reports. No name or email. Never sold or shared.",
	"settings.checkUpdates": "Check for Updates",
	"settings.checkingUpdates": "Checking...",
	"settings.version": "Version",
	"settings.restart": "Restart",
	"settings.resume": "Resume",
	"settings.endGame": "End Game",
	"settings.endGameSure": "Tap again to end",
	"settings.music": "Music",
	"settings.musicDesc": "Background game music",
	"settings.sfx": "Sound Effects",
	"settings.sfxDesc": "Game action sounds",
	"online.required": "Online Required",
	"online.checking": "Checking connection...",
	"online.check": "Check Connection",

	// Sudoku
	"sudoku.solved": "Solved",
	"sudoku.gameOver": "Game Over",
	"sudoku.mistakes": "Mistakes",
	"sudoku.selectCell": "Select a cell",
	"sudoku.notes": "Notes",
	"sudoku.cleanBoard": "Clean board, well played",
	"sudoku.restart": "Restart",
	"sudoku.newGame": "New Game",
	"sudoku.clear": "Clear",

	// Mahjong
	"mahjong.tilesLeft": "{count} tiles left",
	"mahjong.boardCleared": "Board cleared",
	"mahjong.noMoves": "No moves left — shuffle or start a new board",
	"mahjong.undo": "Undo",
	"mahjong.shuffle": "Shuffle",
	"mahjong.new": "New",

	// Durak
	"durak.yourBet": "Your bet",
	"durak.players": "Players",
	"durak.deck": "Deck",
	"durak.modes": "Game modes",
	"durak.modeThrowIn": "Throw-in",
	"durak.modeTransfer": "Transfer",
	"durak.modeCheat": "Cheat",
	"durak.create": "Create",
	"durak.balance": "Balance",
	"durak.notEnough": "Not enough coins for this bet",
	"durak.pot": "Pot",
	"durak.prize": "1st place prize",
	"durak.hostDeals": "Host deals the deck",
	"durak.trump": "Trump",
	"durak.pass": "Pass",
	"durak.take": "Take",
	"durak.emoji": "Emoji",
	"durak.wins": "{seat} wins",
	"durak.youWon": "You won +{amount}",
	"durak.youLost": "You lost {amount}",
	"durak.deckLabel": "Deck {deck} | Discard {discard}",
	"durak.bank": "Bet {bet} | Pot {pot} | 1st place +{prize}",
};

const ru: Dictionary = {
	"common.on": "Вкл",
	"common.off": "Выкл",
	"common.back": "Назад",
	"common.save": "Сохранить",
	"common.cancel": "Отмена",
	"common.play": "Играть",
	"common.host": "Создать",
	"common.join": "Войти",
	"common.leave": "Выйти",
	"common.refresh": "Обновить",
	"common.coins": "Монеты",

	// Settings
	"settings.title": "Настройки",
	"settings.sound": "Звук",
	"settings.theme": "Тема",
	"settings.language": "Язык",
	"settings.languageDesc": "Язык меню и текста в играх",
	"settings.updates": "Обновления",
	"settings.privacy": "Приватность",
	"settings.about": "О приложении",
	"settings.licenses": "Лицензии и авторы",
	"settings.github": "Исходный код на GitHub",
	"settings.analytics": "Помогать улучшать игру",
	"settings.analyticsDesc": "Отправляет анонимно: какие экраны и режимы используют, очки, отчёты о сбоях. Без имени и почты. Не продаётся и не передаётся.",
	"settings.checkUpdates": "Проверить обновления",
	"settings.checkingUpdates": "Проверка...",
	"settings.version": "Версия",
	"settings.restart": "Заново",
	"settings.resume": "Продолжить",
	"settings.endGame": "Завершить игру",
	"settings.endGameSure": "Нажми ещё раз",
	"settings.music": "Музыка",
	"settings.musicDesc": "Фоновая музыка в игре",
	"settings.sfx": "Звуковые эффекты",
	"settings.sfxDesc": "Звуки действий в игре",
	"online.required": "Нужен интернет",
	"online.checking": "Проверяем соединение...",
	"online.check": "Проверить соединение",

	// Sudoku
	"sudoku.solved": "Решено",
	"sudoku.gameOver": "Игра окончена",
	"sudoku.mistakes": "Ошибки",
	"sudoku.selectCell": "Выбери клетку",
	"sudoku.notes": "Заметки",
	"sudoku.cleanBoard": "Чистая доска, отлично",
	"sudoku.restart": "Заново",
	"sudoku.newGame": "Новая игра",
	"sudoku.clear": "Стереть",

	// Mahjong
	"mahjong.tilesLeft": "Осталось плиток: {count}",
	"mahjong.boardCleared": "Доска очищена",
	"mahjong.noMoves": "Нет ходов: перемешай или начни заново",
	"mahjong.undo": "Отмена",
	"mahjong.shuffle": "Перемешать",
	"mahjong.new": "Новая",

	// Durak
	"durak.yourBet": "Твоя ставка",
	"durak.players": "Игроки",
	"durak.deck": "Колода",
	"durak.modes": "Режимы игры",
	"durak.modeThrowIn": "Подкидной",
	"durak.modeTransfer": "Переводной",
	"durak.modeCheat": "С шулерами",
	"durak.create": "Создать",
	"durak.balance": "Баланс",
	"durak.notEnough": "Недостаточно монет для ставки",
	"durak.pot": "Банк",
	"durak.prize": "Приз за 1 место",
	"durak.hostDeals": "Хост раздаёт колоду",
	"durak.trump": "Козырь",
	"durak.pass": "Бито",
	"durak.take": "Беру",
	"durak.emoji": "Эмодзи",
	"durak.wins": "{seat} победил",
	"durak.youWon": "Вы выиграли +{amount}",
	"durak.youLost": "Вы проиграли {amount}",
	"durak.deckLabel": "Колода {deck} | Отбой {discard}",
	"durak.bank": "Ставка {bet} | Банк {pot} | 1 место +{prize}",
};

export const translations: Record<Language, Dictionary> = {
	en: { ...en, ...moduleTranslations.en },
	ru: { ...ru, ...moduleTranslations.ru },
};

export type TranslateVars = Record<string, string | number>;

/** "{n:победа|победы|побед}": the word that goes with the number `n`; English has two forms, "{n:win|wins}". */
const COUNTED = /\{(\w+):([^{}]*)\}/g;
export function countedWord(value: string | number, forms: string[]): string {
	const count = Math.abs(Number(String(value).replace(/[\s\u00A0]/g, "")));
	if (forms.length < 3) return count === 1 ? forms[0] : forms[forms.length - 1];
	const last = count % 10, two = count % 100;
	if (last === 1 && two !== 11) return forms[0];
	return last >= 2 && last <= 4 && (two < 12 || two > 14) ? forms[1] : forms[2];
}

export function translate(language: Language, key: string, vars?: TranslateVars): string {
	let value = translations[language][key] ?? translations.en[key] ?? key;
	if (vars) {
		value = value.replace(COUNTED, (whole, name: string, forms: string) => (name in vars ? countedWord(vars[name], forms.split("|")) : whole));
		for (const name of Object.keys(vars)) {
			value = value.split(`{${name}}`).join(String(vars[name]));
		}
	}
	return value;
}

export const languageAtom = atom<Language>(DEFAULT_LANGUAGE);

function reloadAppForFont() {
	// The pixel font family is chosen at startup based on the saved language, so a
	// reload is needed to swap Latin (Silkscreen) <-> Cyrillic (Pixelify) glyphs.
	if (Platform.OS === "web") {
		// Inside a Discord Activity a reload cannot be done: Discord does not answer the SDK's handshake a second time in the
		// same frame ("connection timed out"), so the player would lose the account. The strings switch at once and the font
		// follows the next time the Activity is opened.
		if (typeof window !== "undefined" && window.location && !isDiscordActivityRuntime()) {
			reloadPage();
		}
		return;
	}
	try {
		// eslint-disable-next-line @typescript-eslint/no-var-requires
		const { restartApp } = require("./AppRestart") as typeof import("./AppRestart");
		void restartApp();
	} catch {
		// Reload not available (e.g. dev client) — strings switch immediately and the
		// font updates on the next app launch.
	}
}

export function useLanguage() {
	const [language, setLanguage] = useAtom(languageAtom);

	const t = useCallback(
		(key: string, vars?: TranslateVars) => translate(language, key, vars),
		[language],
	);

	const changeLanguage = useCallback(async (next: Language, options?: { reload?: boolean }) => {
		const normalized = normalizeLanguage(next);
		setLanguage(normalized);
		try {
			await AsyncStorage.setItem(LANGUAGE_KEY, normalized);
		} catch {}
		if (options?.reload !== false) {
			reloadAppForFont();
		}
	}, [setLanguage]);

	const loadLanguage = useCallback(async () => {
		const stored = await loadStoredLanguage();
		setLanguage(stored);
		return stored;
	}, [setLanguage]);

	return { language, t, changeLanguage, loadLanguage };
}
