import { useEffect, useRef, useState } from "react";
import { clearTimeout, setTimeout } from "@/constants/CampTime";

export const HIT_MS = 100;

/** Restart the short silhouette highlight on every confirmed hit. */
export function useHitFlash(enabled: boolean) {
	const [lit, setLit] = useState(false);
	const timer = useRef<number | undefined>(undefined);
	useEffect(() => () => clearTimeout(timer.current), []);
	return { lit: enabled && lit, hit() {
		if (!enabled) return;
		clearTimeout(timer.current);
		setLit(true);
		timer.current = setTimeout(() => setLit(false), HIT_MS);
	} };
}
