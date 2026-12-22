import { useCallback, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { atom, useAtom } from "jotai";
import { FOLK_LOOKS, FOLK_UNLOCK, type FolkLook } from "./CampFolk";

// Which look the folk of the camp wear. It is kept on the device only: the looks open by themselves as the village earns
// stones (CampFolk.FOLK_UNLOCK), so there is nothing to buy and nothing for the server to know.
const KEY = "CAMP_FOLK_LOOK";
const lookAtom = atom<FolkLook>("classic");

export const isFolkLook = (value: unknown): value is FolkLook => typeof value === "string" && (FOLK_LOOKS as readonly string[]).includes(value);

/** Whether a look is open for a camp that has earned `earned` stones in all. */
export const folkUnlocked = (look: FolkLook, earned: number): boolean => earned >= FOLK_UNLOCK[look];

/** The look to wear: the chosen one, or the classic one when it has not been opened (yet). */
export function folkLookFor(chosen: unknown, earned: number): FolkLook {
	return isFolkLook(chosen) && folkUnlocked(chosen, earned) ? chosen : "classic";
}

export function useFolkLook(): [FolkLook, (look: FolkLook) => void] {
	const [look, setLook] = useAtom(lookAtom);
	useEffect(() => {
		let alive = true;
		void AsyncStorage.getItem(KEY).then((raw) => alive && isFolkLook(raw) && setLook(raw)).catch(() => {});
		return () => {
			alive = false;
		};
	}, [setLook]);
	const choose = useCallback(
		(next: FolkLook) => {
			setLook(next);
			void AsyncStorage.setItem(KEY, next).catch(() => {});
		},
		[setLook]
	);
	return [look, choose];
}
