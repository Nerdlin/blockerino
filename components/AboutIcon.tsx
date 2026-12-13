import { View } from "react-native";

// Small pixel-art icons drawn as grids ("#" is a filled pixel), so they match the game's look and need no font or
// image files.
const ICONS = {
	star: [
		"....#....",
		"....#....",
		"...###...",
		"#########",
		".#######.",
		"..#####..",
		"..##.##..",
		".##...##.",
		".#.....#.",
	],
	sparkle: [
		"...#...",
		"...#...",
		"..###..",
		"#######",
		"..###..",
		"...#...",
		"...#...",
	],
	share: [
		"....#....",
		"....##...",
		".....##..",
		"#########",
		"#########",
		".....##..",
		"....##...",
		"....#....",
	],
	mail: [
		"##########",
		"##......##",
		"#.#....#.#",
		"#..#..#..#",
		"#...##...#",
		"#........#",
		"##########",
	],
	doc: [
		"#####..",
		"#...##.",
		"#...###",
		"#.....#",
		"#.###.#",
		"#.....#",
		"#.###.#",
		"#.....#",
		"#######",
	],
	shield: [
		"########",
		"########",
		"######.#",
		"#.###.##",
		"##.#.###",
		"###.####",
		".######.",
		"..####..",
		"...##...",
	],
	info: [
		"..#####..",
		".#.....#.",
		"#...#...#",
		"#.......#",
		"#...#...#",
		"#...#...#",
		"#...#...#",
		".#.....#.",
		"..#####..",
	],
	trash: [
		"..###..",
		"#######",
		".#...#.",
		".#.#.#.",
		".#.#.#.",
		".#.#.#.",
		".#####.",
	],
	download: [
		"...#...",
		"...#...",
		"...#...",
		"#..#..#",
		".#####.",
		"..###..",
		"...#...",
		".......",
		"#######",
	],
} as const;

export type AboutIconName = keyof typeof ICONS;

export default function AboutIcon({ name, color, cell = 2 }: { name: AboutIconName; color: string; cell?: number }) {
	const rows = ICONS[name];
	return (
		<View accessible={false} importantForAccessibility="no-hide-descendants">
			{rows.map((row, y) => (
				<View key={y} style={{ flexDirection: "row" }}>
					{[...row].map((ch, x) => (
						<View key={x} style={{ width: cell, height: cell, backgroundColor: ch === "#" ? color : "transparent" }} />
					))}
				</View>
			))}
		</View>
	);
}
