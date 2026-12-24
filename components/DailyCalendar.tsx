import { useEffect } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import type { CalendarDay, ChestSize } from "@/constants/DailyReward";
import PixelAnim from "./PixelAnim";
import PixelLoop from "./PixelLoop";
import { chestBig, chestSmall } from "@/constants/PixelAnims";

const GOLD = "#FFD700";

// the same chest as the moving one, standing still: shut, or with the lid up and the light inside
const CHEST_STILLS = {
	small: { shut: [chestSmall.frames[0]], open: [chestSmall.frames[7]] },
	big: { shut: [chestBig.frames[0]], open: [chestBig.frames[7]] },
};

export function PixelChest({ size, kind = "small", open = false }: { size: number; kind?: ChestSize; open?: boolean }) {
	return <PixelLoop frames={CHEST_STILLS[kind][open ? "open" : "shut"]} size={size} timing={3600000} />;
}

function TodayGlow({ children }: { children: React.ReactNode }) {
	const pulse = useSharedValue(1);
	useEffect(() => {
		pulse.value = withRepeat(withSequence(withTiming(1.08, { duration: 600 }), withTiming(1, { duration: 600 })), -1, false);
	}, [pulse]);
	const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
	return <Animated.View style={style}>{children}</Animated.View>;
}

/**
 * The season calendar: 4 weeks of 7 days. Collected days are ticked, today glows, chests sit on days 7, 14, 21, 28.
 * `collected` is how many days are already taken; `today` is the day the claim button takes (or took).
 */
/** The calendar date of streak day `day` when `today` is the streak day of the current date. */
export function dateOfStreakDay(day: number, today: number, now: Date = new Date()): Date {
	const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	date.setDate(date.getDate() + (day - today));
	return date;
}

export default function DailyCalendar({ calendar, collected, today, weekdays }: { calendar: CalendarDay[]; collected: number; today: number; weekdays: string[] }) {
	const { width } = useWindowDimensions();
	const cell = Math.max(32, Math.min(50, Math.floor((Math.min(width * 0.9, 480) - 60) / 7)));
	const rowHeight = cell + 4;
	const weeks: CalendarDay[][] = [];
	for (let i = 0; i < calendar.length; i += 7) weeks.push(calendar.slice(i, i + 7));

	return (
		<View style={styles.wrap} testID="daily-calendar">
			{/* the weekdays once, over the columns */}
			<View style={styles.week}>
				{(weeks[0] ?? []).map((entry) => (
					<Text key={entry.day} style={[styles.headDay, { width: cell }]} numberOfLines={1}>
						{weekdays[(dateOfStreakDay(entry.day, today).getDay() + 6) % 7]}
					</Text>
				))}
			</View>
			{weeks.map((week, w) => {
				// the days taken in a week are its first cells: one fire bar runs behind them, like a streak calendar on Duolingo
				const taken = week.filter((entry) => entry.day <= collected).length;
				return (
				<View key={w} style={styles.week}>
					{taken > 0 ? <View pointerEvents="none" style={[styles.fireBar, { width: taken * cell + (taken - 1) * 4, height: rowHeight }]} /> : null}
					{week.map((entry) => {
						const done = entry.day <= collected;
						const isToday = entry.day === today && !done;
						const big = entry.chest === "big";
						const content = (
							<View
								style={[
									styles.cell,
									{ width: cell, height: rowHeight },
									entry.chest && styles.chestCell,
									big && styles.bigCell,
									done && styles.doneCell,
									isToday && styles.todayCell,
								]}
							>
								<Text style={[styles.dayLabel, { fontSize: cell >= 42 ? 15 : 13 }, done && styles.dimText]} numberOfLines={1}>{dateOfStreakDay(entry.day, today).getDate()}</Text>
								{/* today's chest is the one ready to be taken: it alone moves */}
								{entry.chest && isToday ? <PixelAnim name={big ? "chestBig" : "chestSmall"} size={Math.round(cell * 0.5)} /> : entry.chest ? <PixelChest size={Math.round(cell * 0.4)} kind={entry.chest} open={done} /> : null}
							</View>
						);
						return <View key={entry.day}>{isToday ? <TodayGlow>{content}</TodayGlow> : content}</View>;
					})}
				</View>
				);
			})}
		</View>
	);
}

const styles = StyleSheet.create({
	wrap: {
		gap: 6,
		alignItems: "center",
	},
	week: {
		flexDirection: "row",
		gap: 4,
		position: "relative",
	},
	fireBar: {
		position: "absolute",
		left: 0,
		top: 0,
		borderRadius: 16,
		borderWidth: 2,
		borderBottomWidth: 4,
		borderColor: "#B91C1C",
		backgroundColor: "#F97316",
		experimental_backgroundImage: "linear-gradient(180deg, #FDBA3B 0%, #F97316 50%, #EF4444 100%)",
	},
	cell: {
		borderRadius: 14,
		borderWidth: 2,
		borderColor: "rgba(255,255,255,0.14)",
		backgroundColor: "rgba(255,255,255,0.05)",
		alignItems: "center",
		justifyContent: "center",
		gap: 1,
		paddingVertical: 2,
	},
	chestCell: {
		borderColor: "rgba(255,215,0,0.45)",
		backgroundColor: "rgba(255,215,0,0.08)",
	},
	bigCell: {
		borderColor: GOLD,
		backgroundColor: "rgba(255,215,0,0.16)",
	},
	doneCell: {
		backgroundColor: "transparent",
		borderColor: "transparent",
	},
	todayCell: {
		borderColor: GOLD,
		backgroundColor: "rgba(255,215,0,0.22)",
	},
	dateBox: {
		alignItems: "center",
	},
	weekday: {
		fontFamily: "Silkscreen",
		fontSize: 7,
		color: "rgba(255,255,255,0.55)",
	},
	weekend: {
		color: "#FF8A8A",
	},
	dayLabel: {
		fontFamily: "SilkscreenBold",
		color: "rgba(255,255,255,0.75)",
	},
	headDay: {
		textAlign: "center",
		fontFamily: "SilkscreenBold",
		fontSize: 11,
		color: "rgba(255,255,255,0.45)",
	},
	coins: {
		fontFamily: "Silkscreen",
		color: GOLD,
	},
	dimText: {
		color: "#FFF3D6",
	},
	tick: {
		position: "absolute",
		right: 2,
		top: 0,
		fontSize: 10,
		color: "#FFFFFF",
		fontWeight: "bold",
	},
});
