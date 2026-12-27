import { campNow, setTimeout, clearTimeout, setInterval, clearInterval } from "@/constants/CampTime";
import React, { useContext, useEffect, useRef, useState } from "react";
import { FoesContext } from "@/constants/CampFoes";
import type { Attacker } from "@/constants/CampFront";
import { MONSTER_SIZE } from "@/constants/CampWorld";
import { lootOf } from "@/constants/Raids";
import { DEATH } from "./greed";
import { Greed, type GreedStage } from "./raiders";

type Part = Omit<React.ComponentProps<typeof Greed>, "kind" | "stage" | "startAt" | "endAt" | "delay" | "march" | "loot" | "spat">;
/** between two of them, and the way each has before he looks for somebody to fight, ms */
const GAP_MS = 340, RUN_MS = 2400;

/**
 * A few raiders who are no part of the raid of the night: those who come out of the crypt by day, or whom the Colossus calls.
 * They break out at `from` and run `reach` cells towards `way`; `done` when the last of them is down or time has driven the rest off.
 */
export function Pack({ kinds, from, reach, way, ms, over = false, done, ...part }: Part & { kinds: readonly Attacker[]; from: number; reach: number; way: 1 | -1; /** the longest they stay */ ms: number; /** the night is over, or he who called them is down */ over?: boolean; done: () => void }) {
	const foes = useContext(FoesContext);
	const [stage, setStage] = useState<GreedStage>("walk");
	/** who was on the field before them; read now, for they are on it before the first effect of their leader runs */
	const [before] = useState(() => new Set(foes?.keys()));
	const end = useRef(done);
	end.current = done;
	const march = RUN_MS + kinds.length * GAP_MS;
	useEffect(() => {
		const begun = campNow();
		const fight = setTimeout(() => setStage("attack"), march), late = setTimeout(() => setStage("die"), ms);
		// nobody of theirs is on the field any more
		const watch = setInterval(() => { if (foes && campNow() - begun > march + 400 && ![...foes.keys()].some((key) => !before.has(key))) setStage("die"); }, 300);
		return () => { clearTimeout(fight); clearTimeout(late); clearInterval(watch); };
	}, [foes, before, march, ms]);
	useEffect(() => { if (over) setStage("die"); }, [over]);
	useEffect(() => {
		if (stage !== "die") return;
		const gone = setTimeout(() => end.current(), DEATH * 110 + 700);
		return () => clearTimeout(gone);
	}, [stage]);
	return <>{kinds.map((kind, i) => <Greed key={i} {...part} kind={kind} stage={stage} march={march} delay={i * GAP_MS + 20} loot={lootOf(kind, i)} startAt={from - MONSTER_SIZE / 2 + i * .1} endAt={from + way * (reach - i * 2) - MONSTER_SIZE / 2} />)}</>;
}
