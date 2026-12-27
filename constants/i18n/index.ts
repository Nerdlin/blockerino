// Aggregates per-screen translation modules so screens can be translated
// independently without touching one shared dictionary file.
import type { Language } from "@/constants/Localization";
import { mainmenu } from "./mainmenu";
import { shop } from "./shop";
import { achievements } from "./achievements";
import { multiplayer } from "./multiplayer";
import { challenges } from "./challenges";
import { highscores } from "./highscores";
import { profile } from "./profile";
import { gameover } from "./gameover";
import { friends } from "./friends";
import { hud } from "./hud";
import { moregames } from "./moregames";
import { update } from "./update";
import { daily } from "./daily";
import { firstrun } from "./firstrun";
import { goals } from "./goals";
import { levels } from "./levels";
import { notifications } from "./notifications";
import { playerprofile } from "./playerprofile";
import { chess } from "./chess";
import { chests } from "./chests";
import { moment } from "./moment";
import { seasonpass } from "./seasonpass";
import { options } from "./options";
import { discord } from "./discord";
import { offline } from "./offline";
import { referral } from "./referral";
import { winter } from "./winter";
import { kingdom } from "./kingdom";
import { chat } from "./chat";
import { siegecamp } from "./siegecamp";
import { chronicle } from "./chronicle";
import { endless } from "./endless";

export type ScreenDictionary = { en: Record<string, string>; ru: Record<string, string> };

const modules: ScreenDictionary[] = [
	mainmenu,
	shop,
	achievements,
	multiplayer,
	challenges,
	highscores,
	profile,
	gameover,
	friends,
	hud,
	moregames,
	update,
	daily,
	firstrun,
	goals,
	levels,
	notifications,
	playerprofile,
	chess,
	chests,
	moment,
	seasonpass,
	options,
	discord,
	offline,
	referral,
	winter,
	kingdom,
	chat,
	siegecamp,
	chronicle,
	endless,
];

export const moduleTranslations: Record<Language, Record<string, string>> = {
	en: Object.assign({}, ...modules.map((module) => module.en)),
	ru: Object.assign({}, ...modules.map((module) => module.ru)),
};
