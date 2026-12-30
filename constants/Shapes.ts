/** A figure before it gets a colour: its cells row by row (1 is a block) and how often it is dealt. */
export interface Shape {
	matrix: number[][];
	distributionPoints: number;
}

// Every figure of the game as a picture, rows divided by "/". The order must stay: a hand made from a seed (the puzzle of
// the day, a duel) counts through this list, and both players have to be dealt the same figures.
const CATALOGUE: [picture: string, weight: number][] = [
	["#../###", 2], ["##/#./#.", 2], ["###/..#", 2], [".#/.#/##", 2],
	["..#/###", 2], ["#./#./##", 2], ["###/#..", 2], ["##/.#/.#", 2],
	["###/.#.", 1.5], ["#./##/#.", 1.5], [".#./###", 1.5], [".#/##/.#", 1.5],
	[".##/##.", 1], ["#./##/.#", 1], ["##./.##", 1], [".#/##/#.", 1],
	["###/###/###", 3], ["##/##", 6],
	["#/#/#/#", 2], ["####", 2], ["#/#/#", 4], ["###", 4], ["#/#", 2], ["##", 2], ["#", 6],
	["##/#.", 4], ["##/.#", 4], ["#./##", 4], [".#/##", 4],
	["#../#../###", 2], ["###/#../#..", 2], ["###/..#/..#", 2], ["..#/..#/###", 2],
	["#.#/###", 1.5], ["###/#.#", 1.5], ["##/#./##", 1.5], ["##/.#/##", 1.5], [".#./###/.#.", 1.5],
	["#/#/#/#/#", 1.5], ["#####", 1.5],
	["###/.#./.#.", 1], [".#./.#./###", 1], ["#../###/#..", 1], ["..#/###/..#", 1],
	["###/#../###", 1], ["###/..#/###", 1], ["###/#.#/#.#", 1], ["#.#/#.#/###", 1],
	["#../.#./..#", 1.5], ["..#/.#./#..", 1.5],
	["##./.#./.##", 1], [".##/.#./##.", 1],
];

export const SHAPES: Shape[] = CATALOGUE.map(([picture, distributionPoints]) => ({
	matrix: picture.split("/").map((row) => Array.from(row, (cell) => (cell === "#" ? 1 : 0))),
	distributionPoints,
}));

export function countBlocks(matrix: number[][]): number {
	"worklet";
	return matrix.reduce((sum, row) => sum + row.filter((cell) => cell === 1).length, 0);
}

/** Bars of up to three and the small corner: they fit almost anywhere and save a crowded board. */
export function isEasyShape(matrix: number[][]): boolean {
	"worklet";
	const blocks = countBlocks(matrix);
	const isBar = matrix.length === 1 || matrix[0].length === 1;
	const isCorner = blocks === 3 && matrix.length === 2 && matrix[0].length === 2;
	return isCorner || (isBar && blocks > 0 && blocks <= 3);
}

/** Five blocks and more, or a diagonal of three: hard to fit, kept out of a young Classic run. */
export function isHardShape(matrix: number[][]): boolean {
	"worklet";
	const blocks = countBlocks(matrix);
	if (blocks >= 5) return true;
	const isDiagonal = blocks === 3 && matrix.length === 3 && matrix[0].length === 3 && matrix[1][1] === 1;
	return isDiagonal && matrix[0][0] === matrix[2][2] && matrix[0][2] === matrix[2][0] && matrix[0][0] !== matrix[0][2];
}

/** The index the roll (0..1) falls on when every entry takes a stretch as long as its weight; -1 when it falls past the end. */
export function pickByWeight(weights: number[], roll: number): number {
	"worklet";
	let left = roll * weights.reduce((sum, weight) => sum + weight, 0);
	return weights.findIndex((weight) => {
		left -= weight;
		return weight > 0 && left < 0;
	});
}
