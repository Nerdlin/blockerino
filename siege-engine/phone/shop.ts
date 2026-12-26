import type CampScene from "@/components/CampScene";
import { DISTRICTS, type District } from "@/constants/Camp";
import { BOOTHS, type Booth } from "@/constants/CampWorld";

// The scene's `shop` is data and functions. The data is copied into the page; the functions stay in the app and are asked
// by name through one bridge function. `price` and `label` have to answer at once, so they are worked out beforehand.

export type Shop = NonNullable<React.ComponentProps<typeof CampScene>["shop"]>;
type Expedition = NonNullable<Shop["expedition"]>;

export type ShopData = Omit<Shop, "defeat" | "hire" | "pickup" | "sound" | "buy" | "grow" | "price" | "label" | "expedition"> & {
	expedition?: Omit<Expedition, "finish">;
	prices: Partial<Record<Booth, number | null>>;
	labels: Partial<Record<Booth, string | null>>;
	has: { grow: boolean; defeat: boolean; hire: boolean; pickup: boolean; sound: boolean };
};

export type ShopMethod = "buy" | "grow" | "hire" | "finish" | "defeat" | "pickup" | "sound";
export type ShopCall = (method: ShopMethod, arg?: string) => Promise<unknown>;

/** The calls that take money or change the village: the scene is not taken down while one is on its way. */
export const isPaid = (method: string): boolean => method === "buy" || method === "grow" || method === "hire" || method === "finish" || method === "defeat";

export function serializeShop(shop: Shop): ShopData {
	const { defeat, hire, pickup, sound, buy: _buy, grow, price, label, expedition, ...data } = shop;
	const stands = Object.keys(BOOTHS) as Booth[];
	let trip: ShopData["expedition"];
	if (expedition) {
		const { finish: _finish, ...rest } = expedition;
		trip = rest;
	}
	return {
		...data,
		expedition: trip,
		prices: Object.fromEntries(stands.map((stand) => [stand, price(stand)])),
		labels: Object.fromEntries(stands.map((stand) => [stand, label(stand)])),
		has: { grow: !!grow, defeat: !!defeat, hire: !!hire, pickup: !!pickup, sound: !!sound },
	};
}

/** The shop as the page's scene sees it. */
export function buildShop(data: ShopData, call: ShopCall): Shop {
	const { prices, labels, has, expedition, ...rest } = data;
	const yes = (method: ShopMethod, arg?: string) => call(method, arg).then((result) => result === true, () => false);
	const tell = (method: ShopMethod, arg?: string) => void call(method, arg).catch(() => undefined);
	return {
		...rest,
		expedition: expedition && { ...expedition, finish: () => yes("finish") },
		price: (stand) => prices[stand] ?? null,
		label: (stand) => labels[stand] ?? null,
		// the price goes along: the app refuses an order for a level it has already sold
		buy: (stand, price) => yes("buy", price === undefined ? stand : stand + ":" + price),
		grow: has.grow ? (yard, price) => yes("grow", yard + ":" + price) : undefined,
		hire: has.hire ? (coins?: number) => yes("hire", coins === undefined ? undefined : String(coins)) : undefined,
		defeat: has.defeat ? async () => void (await call("defeat")) : undefined,
		// `own` is his coin won back from a thief: it must not come out of the island's pot
		pickup: has.pickup ? (own?: boolean) => tell("pickup", own ? "own" : undefined) : undefined,
		sound: has.sound ? (cue) => tell("sound", cue) : undefined,
	};
}

/** The app's side of a call: one call of the page is one call of the shop, and a failed one says no. */
export async function runShopCall(shop: Shop | undefined, method: ShopMethod, arg?: string): Promise<unknown> {
	if (!shop) return false;
	try {
		switch (method) {
			case "buy": {
				const [stand, price] = (arg ?? "").split(":");
				return Object.prototype.hasOwnProperty.call(BOOTHS, stand) ? await shop.buy(stand as Booth, price ? Number(price) : undefined) : false;
			}
			case "grow": {
				const [yard, price] = (arg ?? "").split(":");
				return (DISTRICTS as readonly string[]).includes(yard) ? (await shop.grow?.(yard as District, Number(price))) ?? false : false;
			}
			case "hire": return (await shop.hire?.(Math.max(1, Math.floor(Number(arg) || 1)))) ?? false;
			case "finish": return (await shop.expedition?.finish()) ?? false;
			case "defeat": await shop.defeat?.(); return true;
			case "pickup": shop.pickup?.(arg === "own"); return true;
			case "sound": shop.sound?.(arg as Parameters<NonNullable<Shop["sound"]>>[0]); return true;
			default: return false;
		}
	} catch {
		return false;
	}
}
