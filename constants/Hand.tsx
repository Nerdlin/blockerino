import { getRandomPiece, isClassicComplexPiece, pieceColors, PieceData, piecesData } from "./Piece";
import { pickByWeight } from "./Shapes";

/** The figures a player can place now; a used one leaves an empty place. */
export type Hand = (PieceData | null)[];

export function makeSeededPrng(seed: number) {
	"worklet";
	let s = seed;
	return {
		next: () => {
			s = (s * 1664525 + 1013904223) % 4294967296;
			return s / 4294967296;
		},
		nextInt: (min: number, max: number) => {
			s = (s * 1664525 + 1013904223) % 4294967296;
			const rand = s / 4294967296;
			return Math.floor(rand * (max - min + 1)) + min;
		}
	};
}

export function getNumericSeedFromDate(dateStr: string): number {
	"worklet";
	let hash = 0;
	for (let i = 0; i < dateStr.length; i++) {
		const char = dateStr.charCodeAt(i);
		hash = (hash << 5) - hash + char;
		hash = hash & hash; // Convert to 32bit integer
	}
	return Math.abs(hash);
}

export function getDailyPuzzleKey(date: Date = new Date()): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

/** The same hand for everybody who has the same seed. Hard figures stay out of it. */
export function createSeededHand(size: number, seedNum: number): Hand {
	"worklet";
	const prng = makeSeededPrng(seedNum);
	const weights = piecesData.map((shape) => (isClassicComplexPiece(shape) ? 0 : shape.distributionPoints));
	const hand: Hand = [];
	while (hand.length < size) {
		const color = pieceColors[prng.nextInt(0, pieceColors.length - 1)];
		const { matrix, distributionPoints } = piecesData[Math.max(0, pickByWeight(weights, prng.next()))];
		hand.push({ matrix: matrix.map((row) => row.slice()), color, distributionPoints });
	}
	return hand;
}

/** Deals a hand. Works on both threads: the first hand is dealt by the screen, the next ones by the game's worklet. */
export function createRandomHand(size: number, gameMode?: string, difficulty: number = 0): Hand {
	"worklet";
	const place = (chance: number) => (Math.random() < chance ? Math.floor(Math.random() * size) : -1);
	const chaos = gameMode === "chaos";
	// Most hands hold one easy figure for sure; the harder the run, the more hands come without it.
	const easyAt = place(1 - 0.75 * difficulty);
	// Classic lets a hard figure into one place of the hand, more and more often; Chaos allows about half a hand of them.
	const hardAt = chaos ? -1 : place(0.7 * difficulty);
	let hardLeft = Math.max(1, Math.floor(size / 2)) + (difficulty >= 0.5 ? 1 : 0);

	const hand: Hand = [];
	for (let i = 0; i < size; i++) {
		const easy = i === easyAt;
		const noHard = chaos ? !easy && hardLeft <= 0 : i !== hardAt;
		const piece = getRandomPiece(gameMode, easy, noHard, difficulty);
		if (isClassicComplexPiece(piece)) hardLeft--;
		hand.push(piece);
	}
	return hand;
}
