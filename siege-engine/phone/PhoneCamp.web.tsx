import type React from "react";
import { flushScene } from "@/constants/CampStay";

// On the web the scene draws itself with siege-engine: there is no page inside the page.
export const usePhoneCamp = (_wanted: boolean): boolean => false;
export const PhoneCamp: React.ComponentType<never> = () => null;
export const phoneCampBusy = (): boolean => false;
export const settleCamp = async (): Promise<void> => flushScene();
export const phoneCampIdle = (): Promise<void> => Promise.resolve();
