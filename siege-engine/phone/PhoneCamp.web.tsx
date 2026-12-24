import type React from "react";

// On the web the scene draws itself with siege-engine: there is no page inside the page.
export const usePhoneCamp = (_wanted: boolean): boolean => false;
export const PhoneCamp: React.ComponentType<never> = () => null;
export const phoneCampBusy = (): boolean => false;
export const phoneCampIdle = (): Promise<void> => Promise.resolve();
