import React from "react";
import type { SiegeWorld } from "./state";

// On a phone build there is no WebGL canvas yet: the scene keeps its own React Native drawing (see SiegeStage.web.tsx).
// A WebView or an expo-gl version only has to replace this file.

export type SiegeStageProps = { hubHidden?: boolean; width: number; height: number; zoom: number; scale: number; world: SiegeWorld; children: React.ReactNode };

export function useSiegeEngine(_wanted: boolean): boolean {
	return false;
}
export function SiegeStage({ children }: SiegeStageProps) {
	return <>{children}</>;
}
