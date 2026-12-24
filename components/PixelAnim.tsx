import { useMemo } from "react";
import * as anims from "@/constants/PixelAnims";
import PixelLoop from "./PixelLoop";

export type PixelAnimName = keyof typeof anims;

/** One of our little loops. Reduced motion and `still` show its first frame. */
export default function PixelAnim({ name, size = 32, still = false }: { name: PixelAnimName; size?: number; still?: boolean }) {
	const { frames, timing } = anims[name];
	const first = useMemo(() => frames.slice(0, 1), [frames]);
	// a key of its own: a loop stopped in the middle must not look for a frame the still picture does not have
	return <PixelLoop key={still ? "still" : name} frames={still ? first : frames} size={size} timing={still ? 3600000 : timing} />;
}
