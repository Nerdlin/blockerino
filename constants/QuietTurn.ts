import { getDefaultStore } from "jotai";
import { boardDraggingAtom } from "./ChatInbox";

// Work that can wait, done in a browser one piece at a time: when the browser has nothing else to do and no piece is under the finger.

/** The first screen has the network and the processor for itself. */
const FIRST_MS = 1500;
/** How long a piece of work waits for an idle moment before it goes anyway (a slow phone may never have one). */
const PATIENCE_MS = 3000;

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const idle = () => new Promise<void>((done) => {
	if (typeof requestIdleCallback === "function") requestIdleCallback(() => done(), { timeout: PATIENCE_MS });
	else setTimeout(done, 200);
});

let last: Promise<void> | null = null;

/** Resolves when it is the caller's turn. Turns come in the order they were asked for, with a breath between them. */
export function quietTurn(): Promise<void> {
	const before = last ?? wait(FIRST_MS);
	last = before.then(async () => {
		await wait(50);
		do await idle(); while (getDefaultStore().get(boardDraggingAtom) && (await wait(250), true));
	});
	return last;
}
