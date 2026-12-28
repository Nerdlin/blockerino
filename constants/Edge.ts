import { lastOfCamp } from "./Camps";
import { WOOD } from "./Wildwood";

// The two trees that hide the camp of the vagrants from the village. While one of them stands the camp is there; with the last one the
// vagrants go for good, and nothing else drives them away. Apart from Axe.ts because the rules of the expedition need it too.
type Land = { felled?: readonly number[] };
/** Their numbers in the front row of the forest. */
export const GUARDS: readonly number[] = [491, 495.5].map((x) => WOOD.findIndex((tree) => tree.x === x));
const isFelled = (land: Land | undefined, tree: number) => !!land?.felled?.includes(tree);
export const campGone = (land?: Land) => GUARDS.every((tree) => isFelled(land, tree));
/** Would cutting this tree drive them away? */
export const lastGuard = (land: Land | undefined, tree: number) => lastOfCamp(land, tree) || (GUARDS.includes(tree) && !isFelled(land, tree) && GUARDS.every((it) => it === tree || isFelled(land, it)));
