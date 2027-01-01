// The menus and the late windows, one file for the browser. Apart they used many of the same parts, and the bundler puts a part that
// two files need into what the page loads at the start; together those parts stay here, out of the first download.
export { default as LateHosts } from "./LateHosts";
export { default as MultiplayerGame } from "./game/MultiplayerGame";
export { default as HighScores } from "./HighScoresMenu";
export { default as OptionsMenu } from "./OptionsMenu";
export { default as MultiplayerMenu } from "./MultiplayerMenu";
export { default as DailyChallengesMenu } from "./DailyChallengesMenu";
export { default as MultiplayerConnectionGate } from "./MultiplayerConnectionGate";
export { default as AchievementsMenu } from "./AchievementsMenu";
export { default as ShopMenu } from "./ShopMenu";
export { default as ChatMenu } from "./ChatMenu";
export { default as SeasonResultsMenu } from "./SeasonResultsMenu";
export { default as SeasonPassMenu } from "./SeasonPassMenu";
export { default as ProfileMenu } from "./ProfileMenu";
