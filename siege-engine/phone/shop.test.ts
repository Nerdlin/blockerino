import { buildShop, isPaid, runShopCall, serializeShop, type Shop, type ShopMethod } from "./shop";
import { createPending } from "./pending";

function shopOf(over: Partial<Shop> = {}): Shop {
	return {
		coins: 4, owned: ["mount:wolf"], stationLabels: undefined,
		price: (stand) => (stand === "bow" ? null : 3),
		label: (stand) => (stand === "bow" ? null : `Hire ${stand}`),
		buy: jest.fn(async () => true), hire: jest.fn(async () => true), pickup: jest.fn(), sound: jest.fn(), defeat: jest.fn(async () => {}),
		expedition: { pier: "p", cave: "c", ready: true, finish: jest.fn(async () => true), labels: {} as never },
		...over,
	};
}

test("the shop crosses as plain data, prices and labels worked out", () => {
	const data = serializeShop(shopOf());
	expect(JSON.parse(JSON.stringify(data))).toMatchObject({
		coins: 4, owned: ["mount:wolf"], expedition: { pier: "p", ready: true },
		prices: { hall: 3, hammer: 3, bow: null }, labels: { hammer: "Hire hammer", bow: null },
		has: { grow: false, defeat: true, hire: true, pickup: true, sound: true },
	});
	const flat = JSON.stringify(data, (_key, value) => (typeof value === "function" ? "FUNCTION" : value));
	expect(flat).not.toContain("FUNCTION");
});

test("one hold in the page is one purchase in the app", async () => {
	const app = shopOf();
	const page = buildShop(serializeShop(app), (method, arg) => runShopCall(app, method, arg));
	expect(page.price("hammer")).toBe(3);
	expect(page.label("bow")).toBeNull();
	await expect(page.buy("hammer")).resolves.toBe(true);
	await expect(page.hire!()).resolves.toBe(true);
	await expect(page.expedition!.finish()).resolves.toBe(true);
	// the price the player saw goes along with the order
	await page.buy("hammer", 3);
	expect(app.buy).toHaveBeenLastCalledWith("hammer", 3);
	await page.defeat!();
	page.sound!("coinOut");
	page.pickup!();
	expect((app.buy as jest.Mock).mock.calls).toEqual([["hammer", undefined], ["hammer", 3]]);
	expect(app.hire).toHaveBeenCalledTimes(1);
	expect(app.expedition!.finish).toHaveBeenCalledTimes(1);
	expect(app.defeat).toHaveBeenCalledTimes(1);
	expect(app.sound).toHaveBeenCalledWith("coinOut");
	expect(app.pickup).toHaveBeenCalledTimes(1);
});

test("a coin won back from a thief is told apart from one found", async () => {
	const app = shopOf();
	const page = buildShop(serializeShop(app), (method, arg) => runShopCall(app, method, arg));
	page.pickup!(true);
	page.pickup!();
	await Promise.resolve();
	expect((app.pickup as jest.Mock).mock.calls).toEqual([[true], [false]]);
});

test("a purchase that fails or breaks says no", async () => {
	const app = shopOf({ buy: async () => { throw new Error("offline"); }, hire: undefined });
	const page = buildShop(serializeShop(app), (method, arg) => runShopCall(app, method, arg));
	await expect(page.buy("hammer")).resolves.toBe(false);
	expect(page.hire).toBeUndefined();
	await expect(runShopCall(app, "buy", "toString")).resolves.toBe(false);
	await expect(buildShop(serializeShop(app), async () => { throw new Error("gone"); }).buy("hammer")).resolves.toBe(false);
});

test("only the calls that cost something are waited for", () => {
	expect((["buy", "hire", "finish", "defeat", "sound", "pickup"] as ShopMethod[]).filter(isPaid)).toEqual(["buy", "hire", "finish", "defeat"]);
});

test("a scene is idle once every purchase was heard of, or after a while", async () => {
	jest.useFakeTimers();
	const pending = createPending(1000);
	const done = jest.fn();
	pending.begin();
	pending.begin();
	void pending.idle().then(done);
	pending.end();
	await Promise.resolve();
	expect(pending.busy()).toBe(true);
	expect(done).not.toHaveBeenCalled();
	jest.advanceTimersByTime(1000);
	await Promise.resolve();
	expect(pending.busy()).toBe(false);
	expect(done).toHaveBeenCalled();
	jest.useRealTimers();
});
