/** True in the page that draws the scene inside the phone app: a web page with no keyboard. */
export const inPhoneShell = (): boolean => typeof window !== "undefined" && !!(window as unknown as { ReactNativeWebView?: unknown }).ReactNativeWebView;
