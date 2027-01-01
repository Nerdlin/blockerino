import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { lazyScreen } from "./lazyScreen";
import type { LatePart } from "./LateHosts";

const LateHosts = lazyScreen(async () => ({ default: (await import("./Screens")).LateHosts }), () => null);
/** How long the first screen has the network and the processor for itself. In an app everything is on the phone already. */
const WAIT_MS = Platform.OS === "web" ? 1500 : 0;

export default function LateHostsLayer({ part }: { part: LatePart }) {
	const [ready, setReady] = useState(WAIT_MS === 0);
	useEffect(() => {
		if (WAIT_MS === 0) return;
		const timer = setTimeout(() => setReady(true), WAIT_MS);
		return () => clearTimeout(timer);
	}, []);
	return ready ? <LateHosts part={part} /> : null;
}
