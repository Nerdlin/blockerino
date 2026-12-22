import { crystals } from "@/constants/RewardSprites";
import PixelLoop from "./PixelLoop";

export default function FreezeCrystal({ size = 18, dimmed = false }: { size?: number; dimmed?: boolean }) {
	return <PixelLoop frames={crystals} size={size} timing={90} dimmed={dimmed} />;
}
