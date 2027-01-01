import { Pressable, StyleSheet, Text, View } from "react-native";
import { useOpenPlayerProfile } from "@/constants/PlayerProfile";
import { nameFontFamily } from "@/constants/NameFont";
import { GlobalHighScore } from "@/constants/Supabase";
import { useTheme } from "@/constants/Theme";
import { useLanguage, TranslateVars } from "@/constants/Localization";
import { getLeaderboardTier } from "@/constants/LeaderboardTiers";
import { LeaderboardAvatar, RankChange } from "./LeaderboardPodium";
import UiIcon from "./UiIcon";

/** One row of a score table, in the same card style as the Versus and More Games tables. */
export default function GlobalScoreRow({ score, rank, highlightTop, hideTime, isMe, accent, change }: { score: GlobalHighScore; rank: number; highlightTop: boolean; hideTime?: boolean; isMe?: boolean; accent?: string; change?: number | null }) {
    const { t } = useLanguage();
    const { currentTheme } = useTheme();
    const tier = highlightTop ? getLeaderboardTier(rank) : undefined;
    const openProfile = useOpenPlayerProfile();
    return (
        <Pressable onPress={() => openProfile(score.player_name)} style={[
            styles.row,
            tier && tier.borderWidth > 0 && { backgroundColor: tier.background, borderColor: tier.color },
            isMe && { borderColor: accent ?? currentTheme.accent, backgroundColor: 'rgba(255,255,255,0.08)' },
        ]}>
            <View style={styles.rank}>
                {tier?.icon ? <UiIcon name={tier.icon} size={18} /> : <Text style={[styles.rankText, { color: tier?.color ?? currentTheme.textSecondary }]}>{rank}</Text>}
                <RankChange change={change} />
            </View>
            <LeaderboardAvatar name={score.player_name} url={score.avatar_url} size={28} />
            <View style={styles.nameColumn}>
                <Text style={[styles.name, { color: currentTheme.textPrimary, fontFamily: nameFontFamily(score.player_name, isMe ? 'SilkscreenBold' : 'Silkscreen') }]} numberOfLines={1}>
                    {score.player_name}
                </Text>
                {!hideTime && score.created_at ? (
                    <Text style={[styles.time, { color: currentTheme.textSecondary }]} numberOfLines={1}>
                        {createTimeAgoString(new Date(score.created_at).getTime(), t)}
                    </Text>
                ) : null}
            </View>
            <Text style={[styles.score, { color: tier?.color && tier.borderWidth > 0 ? tier.color : currentTheme.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>
                {score.score}
            </Text>
        </Pressable>
    );
}

const MINUTE = 60, HOUR = 60 * MINUTE, DAY = 24 * HOUR, MONTH = 30 * DAY, YEAR = 365 * DAY;
/** The biggest unit that fits names the age of a record. */
const AGES: readonly [unit: number, key: string][] = [[YEAR, "hs.yearsAgo"], [MONTH, "hs.monthsAgo"], [DAY, "hs.daysAgo"], [HOUR, "hs.hoursAgo"], [MINUTE, "hs.minutesAgo"], [1, "hs.secondsAgo"]];

export function createTimeAgoString(date: number, t: (key: string, vars?: TranslateVars) => string): string {
    const passed = Math.floor((Date.now() - date) / 1000);
    const age = AGES.find(([unit]) => passed >= unit);
    return age ? t(age[1], { count: Math.floor(passed / age[0]) }) : t("hs.timeNow");
}

const styles = StyleSheet.create({
    row: {
        width: "100%",
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingVertical: 7,
        paddingHorizontal: 8,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
        borderRadius: 8,
        backgroundColor: "rgba(0,0,0,0.2)",
        minHeight: 46,
    },
    rank: {
        width: 30,
        alignItems: "center",
        gap: 1,
    },
    rankText: {
        fontSize: 12,
        fontFamily: "SilkscreenBold",
    },
    nameColumn: {
        flex: 1,
        minWidth: 0,
        gap: 2,
    },
    name: {
        fontSize: 13,
    },
    time: {
        fontSize: 9,
        fontFamily: "Silkscreen",
    },
    score: {
        minWidth: 64,
        fontSize: 14,
        fontFamily: "SilkscreenBold",
        textAlign: "right",
    },
});
