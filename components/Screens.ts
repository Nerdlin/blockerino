// The menus and the late windows, one file for the browser. Apart they used many of the same parts, and the bundler puts a part that
// two files need into what the page loads at the start; together those parts stay here, out of the first download.
//
// Each is asked for by a function: the file arrives whole, but the browser runs only the one that is opened. Run all at once they
// held it for so long that the first move of a new player could stutter.
export const screens = {
	MultiplayerGame: () => (require("./game/MultiplayerGame") as typeof import("./game/MultiplayerGame")).default,
	HighScores: () => (require("./HighScoresMenu") as typeof import("./HighScoresMenu")).default,
	OptionsMenu: () => (require("./OptionsMenu") as typeof import("./OptionsMenu")).default,
	MultiplayerMenu: () => (require("./MultiplayerMenu") as typeof import("./MultiplayerMenu")).default,
	DailyChallengesMenu: () => (require("./DailyChallengesMenu") as typeof import("./DailyChallengesMenu")).default,
	MultiplayerConnectionGate: () => (require("./MultiplayerConnectionGate") as typeof import("./MultiplayerConnectionGate")).default,
	AchievementsMenu: () => (require("./AchievementsMenu") as typeof import("./AchievementsMenu")).default,
	ShopMenu: () => (require("./ShopMenu") as typeof import("./ShopMenu")).default,
	ChatMenu: () => (require("./ChatMenu") as typeof import("./ChatMenu")).default,
	SeasonResultsMenu: () => (require("./SeasonResultsMenu") as typeof import("./SeasonResultsMenu")).default,
	SeasonPassMenu: () => (require("./SeasonPassMenu") as typeof import("./SeasonPassMenu")).default,
	ProfileMenu: () => (require("./ProfileMenu") as typeof import("./ProfileMenu")).default,
	// windows nobody sees in the first seconds (LateHostsLayer)
	SeasonRewardsHost: () => (require("./SeasonRewardsHost") as typeof import("./SeasonRewardsHost")).default,
	SeasonPassHost: () => (require("./SeasonPassHost") as typeof import("./SeasonPassHost")).default,
	DailyRewardHost: () => (require("./DailyRewardHost") as typeof import("./DailyRewardHost")).default,
	NotificationsHost: () => (require("./NotificationsHost") as typeof import("./NotificationsHost")).default,
	ChatToastHost: () => (require("./ChatToastHost") as typeof import("./ChatToastHost")).default,
	PlayerProfileHost: () => (require("./PlayerProfileHost") as typeof import("./PlayerProfileHost")).default,
	InviteModeHost: () => (require("./InviteModeHost") as typeof import("./InviteModeHost")).default,
	AccountDeleteHost: () => (require("./AccountDeleteHost") as typeof import("./AccountDeleteHost")).default,
	GiftHost: () => (require("./GiftHost") as typeof import("./GiftHost")).default,
	ReferralHost: () => (require("./ReferralHost") as typeof import("./ReferralHost")).default,
};
