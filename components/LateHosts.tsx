import SeasonRewardsHost from "./SeasonRewardsHost";
import SeasonPassHost from "./SeasonPassHost";
import DailyRewardHost from "./DailyRewardHost";
import NotificationsHost from "./NotificationsHost";
import ChatToastHost from "./ChatToastHost";
import PlayerProfileHost from "./PlayerProfileHost";
import InviteModeHost from "./InviteModeHost";
import AccountDeleteHost from "./AccountDeleteHost";
import GiftHost from "./GiftHost";
import ReferralHost from "./ReferralHost";

// Windows nobody sees in the first seconds: each waits for a timer, an answer of the server or a tap. They are one file of their
// own that comes after the first screen (LateHostsLayer), so the first download does not carry them.
export type LatePart = "under" | "toast" | "over";

/** `part` keeps their old places between the windows that are there from the start (app/index.tsx). */
export default function LateHosts({ part }: { part: LatePart }) {
	if (part === "under") return <><SeasonRewardsHost /><SeasonPassHost /><DailyRewardHost /><NotificationsHost /></>;
	if (part === "toast") return <><ChatToastHost /></>;
	return <><PlayerProfileHost /><InviteModeHost /><AccountDeleteHost /><GiftHost /><ReferralHost /></>;
}
