import { Platform } from "react-native";

/** True in the page that draws the scene inside the phone app: a web page with no keyboard. */
export const inPhoneShell = (): boolean => typeof window !== "undefined" && !!(window as unknown as { ReactNativeWebView?: unknown }).ReactNativeWebView;
/** Played with a finger: no keys to name on the buttons. */
export const onGlass = (): boolean => Platform.OS !== "web" || inPhoneShell() || (typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches);
