import { flames } from "@/constants/RewardSprites";
import PixelLoop from "./PixelLoop";

export default function StreakFlame({ size = 54, dimmed = false }: { size?: number; dimmed?: boolean }) {
	return <PixelLoop frames={flames} size={size} timing={105} dimmed={dimmed} />;
}
