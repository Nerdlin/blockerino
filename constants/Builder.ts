import type { Front } from "./CampFront";
import { BUILD_MS, CUT_MS, leftOf, plots, settlePlot, treeOf } from "./Frontier";

// Nothing goes up by itself. What is paid for is only marked out: a scaffold round the place, a cross on the tree. A builder who is free
// walks there, and the work goes on for as long as he stands before it with his hammer. Called away, robbed or driven in by the night he
// leaves it as it is, and it waits for the next pair of hands. Pure rules; the man himself is camp/people.tsx (WorkCrew).

/** What is raised a level higher: a wall or a tower (Works.Site), a yard of the village, or the hall. */
export type Work = {
	id: string; /** the middle of it, cells */ x: number; /** how high it stands until the work is done */ from: number;
	/** ms of hammering for one builder that are still wanted */ left: number;
	/** somebody is at it: when it will be done, and how many times faster than one man they are */ due?: number; pace?: number;
	/** the levels of the castle before it, where it lifts the castle too: wall, tower, fire, flag */ was?: [number, number, number, number];
};
export const WORK_MS = BUILD_MS;
export const HALL = "hall";

export type Task = { key: string; /** where he stands */ x: number; tree: boolean; due?: number };
/** Everything that is paid for and not done yet: the trees first, then what stands on their places, then the rest in the order it was paid. */
export function tasksOf(front: Pick<Front, "land" | "works">): Task[] {
	const { land, works = [] } = front, out: Task[] = [];
	if (land?.axe) out.push({ key: "axe" + land.axe.tree, x: land.axe.x, tree: true, due: land.axe.due });
	if (land?.job) {
		const { index, due } = land.job, tree = !(land.cleared & (1 << index));
		out.push({ key: "plot" + index + (tree ? "t" : ""), x: tree ? treeOf(index) : plots[index].x, tree, due });
	}
	return [...out, ...works.map(({ id, x, due }) => ({ key: id, x, tree: false, due }))];
}
/** What the builder goes to now: he finishes what he has begun, then the first one he may walk to. */
export function nextTask(front: Pick<Front, "land" | "works">, may: (x: number) => boolean = () => true): Task | undefined {
	const all = tasksOf(front);
	return all.find((it) => it.due !== undefined) ?? all.find((it) => may(it.x));
}

/** Two builders do more than one, though not twice as much; and so on with every one of them. */
export const paceOf = (hands: number) => 1 + .6 * (Math.max(1, hands) - 1);
/** He stands before it and swings the hammer. */
export function handsOn(front: Front, now: number, key = nextTask(front)?.key, hands = 1): Front {
	const task = tasksOf(front).find((it) => it.key === key), pace = paceOf(hands);
	if (!task || task.due !== undefined) return front;
	const at = (left: number) => ({ due: now + Math.ceil(left / pace), ...(pace > 1 ? { pace } : {}) });
	const { land } = front;
	if (land?.axe && key === "axe" + land.axe.tree) return { ...front, land: { ...land, axe: { ...land.axe, ...at(land.axe.left ?? CUT_MS) } } };
	if (land?.job && key!.startsWith("plot")) return { ...front, land: { ...land, job: { ...land.job, ...at(leftOf(land)) } } };
	return { ...front, works: front.works!.map((it) => (it.id === key ? { ...it, ...at(it.left) } : it)) };
}
/** The hammers rest: whatever was going on keeps what is done of it. */
export function handsOff(front: Front, now: number): Front {
	if (!tasksOf(front).some((it) => it.due !== undefined && it.due > now)) return front;
	const rest = <T extends { due?: number; left?: number; pace?: number }>(it: T, most: number): T => {
		if (it.due === undefined || it.due <= now) return it;
		const { due, pace = 1, ...kept } = it;
		return { ...kept, left: Math.min(most, Math.round((due - now) * pace)) } as T;
	};
	const { land, works } = front;
	return {
		...front,
		...(land ? { land: { ...land, ...(land.axe ? { axe: rest(land.axe, CUT_MS) } : {}), ...(land.job ? { job: rest(land.job, land.cleared & (1 << land.job.index) ? BUILD_MS : CUT_MS) } : {}) } } : {}),
		...(works ? { works: works.map((it) => rest(it, WORK_MS)) } : {}),
	};
}
/** What is done by now stands. */
export function settleWork(front: Front, now: number): Front {
	const next = settlePlot(front, now), left = next.works?.filter((it) => it.due === undefined || it.due > now);
	return left && left.length < next.works!.length ? { ...next, works: left.length ? left : undefined } : next;
}
/** The hour the next of them is done; undefined while nobody works. */
export const nextDue = (front: Pick<Front, "land" | "works">) => {
	const due = tasksOf(front).flatMap((it) => it.due ?? []);
	return due.length ? Math.min(...due) : undefined;
};

export const workAt = (front: { works?: readonly Work[] }, id: string) => front.works?.find((it) => it.id === id);
/** It is marked out and waits for a builder. */
export const orderWork = (front: Front, work: Omit<Work, "left">): Front => ({ ...front, works: [...(front.works ?? []).filter((it) => it.id !== work.id), { ...work, left: WORK_MS }] });
/** It was not paid for after all, or what it stood on is gone. */
export function dropWork(front: Front, id: string): Front {
	const left = front.works?.filter((it) => it.id !== id);
	return left && left.length < front.works!.length ? { ...front, works: left.length ? left : undefined } : front;
}

/** How a scaffold draws it: running from `start`, or standing still with `done` of its `ms` behind it. */
export type Progress = { start?: number; done?: number; ms: number };
export function progressOf(it: { due?: number; left?: number; pace?: number }, full: number): Progress {
	if (it.due === undefined) return { done: full - Math.min(full, it.left ?? full), ms: full };
	const ms = full / (it.pace ?? 1);
	return { start: it.due - ms, ms };
}

const whole = (n: unknown) => Number.isSafeInteger(n) && (n as number) >= 0;
export const worksValid = (works: Front["works"]) => works === undefined || (Array.isArray(works) && works.length <= 24 && new Set(works.map((it) => it?.id)).size === works.length
	&& works.every((it) => !!it && /^(west|east|tower|yard|hall|mill|forge|range|p\d{1,2})$/.test(it.id) && Number.isFinite(it.x) && whole(it.from) && it.from <= 6 && whole(it.left) && whole(it.due ?? 0)
		&& (it.pace === undefined || (it.pace >= 1 && Number.isFinite(it.pace))) && (it.was === undefined || (Array.isArray(it.was) && it.was.length === 4 && it.was.every(whole)))));
