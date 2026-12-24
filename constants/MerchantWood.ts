// The trees that hide the camp of the merchant: those of the western lookout and of the western outer wall (Frontier.ts, plots 1
// and 2). Apart from Frontier.ts because the rules of the expedition need it too.
type Land = { cleared: number };
const HIDING = 0b000110;
/** Where his camp stands, between those two plots. */
export const MERCHANT_X = 138.3;
/** Once both are cut he packs up, and never comes to this island again. */
export const merchantGone = (land?: Land) => ((land?.cleared ?? 0) & HIDING) === HIDING;
/** Would cutting plot `index` drive him away? */
export const lastShelter = (land: Land, index: number) => !merchantGone(land) && !(land.cleared & (1 << index)) && merchantGone({ cleared: land.cleared | (1 << index) });
