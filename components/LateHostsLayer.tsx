import { Platform } from "react-native";
import { quietTurn } from "@/constants/QuietTurn";
import { lazyScreen } from "./lazyScreen";
import type { screens } from "./Screens";

// Windows nobody sees in the first seconds: each waits for a timer, an answer of the server or a tap. In a browser they come after
// the first screen, one at a time and never under a dragged piece; in an app everything is on the phone already.
const late = (name: keyof typeof screens) => lazyScreen<object>(async () => {
	if (Platform.OS === "web") await quietTurn();
	return { default: (await import("./Screens")).screens[name]() as React.ComponentType<object> };
}, () => null);

const PARTS = {
	under: [late("SeasonRewardsHost"), late("SeasonPassHost"), late("DailyRewardHost"), late("NotificationsHost")],
	toast: [late("ChatToastHost")],
	over: [late("PlayerProfileHost"), late("InviteModeHost"), late("AccountDeleteHost"), late("GiftHost"), late("ReferralHost")],
};

/** `part` keeps their old places between the windows that are there from the start (app/index.tsx). */
export default function LateHostsLayer({ part }: { part: keyof typeof PARTS }) {
	return <>{PARTS[part].map((Host, i) => <Host key={i} />)}</>;
}
