import { createStore } from "jotai";
import { freshFront, frontAtom, type Front, type Squad } from "@/constants/CampFront";
import { createGuestSync, createHostSync, packFront, unpackFront, type FrontLink } from "./bridge";

const wire = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

/** An app and a page with the messages between them held back until asked for. */
function pair() {
	const app = createStore(), page = createStore();
	const up: FrontLink[] = [], down: FrontLink[] = [];
	const host = createHostSync(app, (link) => down.push(wire(link)));
	const guest = createGuestSync(page, (message) => up.push(wire(message)), wire(host.link()));
	const deliver = () => {
		while (up.length || down.length) {
			if (up.length) host.receive(up.shift()!);
			if (down.length) guest.adopt(down.shift()!);
		}
	};
	return { app, page, host, guest, up, down, deliver };
}
const days = (n: number) => (f: Front): Front => ({ ...f, days: (f.days ?? 0) + n });

test("the marching squad stays one of the camp's squads across the bridge", () => {
	const squad: Squad = { side: "west", archers: 2, knight: false, armour: 1 };
	const other: Squad = { side: "west", archers: 2, knight: false, armour: 1 };
	const front: Front = { ...freshFront, squads: [other, squad], assault: { side: "west", start: 5, hits: 0, squad } };
	const back = unpackFront(wire(packFront(front)));
	expect(back).toEqual(front);
	expect(back.assault!.squad).toBe(back.squads![1]);
});

test("a page that has missed the app's word is told again, and what it does from then on counts", () => {
	const { app, page, host, guest, up, down } = pair();
	// the save is read while the page is still loading: the news goes nowhere
	app.set(frontAtom, { ...freshFront, days: 40, island: 4 });
	down.length = 0;
	page.set(frontAtom, days(1));
	expect(host.receive(up.shift()!)).toBe(false);
	// the camp of the app is not written over, and the page gets it
	expect(app.get(frontAtom)).toMatchObject({ days: 40, island: 4 });
	guest.adopt(down.shift()!);
	expect(page.get(frontAtom)).toMatchObject({ days: 40, island: 4 });
	page.set(frontAtom, days(1));
	expect(host.receive(up.pop()!)).toBe(true);
	expect(app.get(frontAtom)).toMatchObject({ days: 41, island: 4 });
});

test("an untouched expedition is the same constant again, so the storage forgets it", () => {
	expect(unpackFront(wire(packFront(freshFront)))).toBe(freshFront);
});

test("a change in the page reaches the app once and does not come back", () => {
	const { app, page, up, down, deliver } = pair();
	page.set(frontAtom, days(1));
	expect(up).toHaveLength(1);
	deliver();
	expect(app.get(frontAtom).days).toBe(1);
	expect(down).toHaveLength(0);
});

test("changes in a row are all kept, in order", () => {
	const { app, page, deliver } = pair();
	page.set(frontAtom, days(1));
	page.set(frontAtom, (f) => ({ ...f, engine: true }));
	page.set(frontAtom, days(1));
	deliver();
	expect(app.get(frontAtom)).toMatchObject({ days: 2, engine: true });
});

test("the app's own change wins over what the page did on the old state", () => {
	const { app, page, deliver } = pair();
	app.set(frontAtom, { ...freshFront, defeated: true });
	page.set(frontAtom, days(1));
	deliver();
	expect(app.get(frontAtom)).toEqual({ ...freshFront, defeated: true });
	expect(page.get(frontAtom)).toEqual({ ...freshFront, defeated: true });
});

test("after taking the app's change the page writes again", () => {
	const { app, page, deliver } = pair();
	app.set(frontAtom, days(5));
	deliver();
	page.set(frontAtom, days(1));
	deliver();
	expect(app.get(frontAtom).days).toBe(6);
});

test("being told the same state twice does not undo the page's work", () => {
	const { page, host, guest } = pair();
	page.set(frontAtom, days(3));
	guest.adopt(wire(host.link()));
	expect(page.get(frontAtom).days).toBe(3);
});

test("two pages on one app: each takes what the other did", () => {
	const app = createStore();
	const scenes = [createStore(), createStore()].map((store) => {
		let guest: ReturnType<typeof createGuestSync>;
		const host = createHostSync(app, (link) => guest.adopt(wire(link)));
		guest = createGuestSync(store, (message) => host.receive(wire(message)), host.link());
		return { store, host };
	});
	scenes[0].store.set(frontAtom, days(1));
	scenes[1].store.set(frontAtom, days(1));
	expect(app.get(frontAtom).days).toBe(2);
	expect(scenes[0].store.get(frontAtom).days).toBe(2);
});

test("a closed scene hears and says nothing", () => {
	const { app, host, down } = pair();
	host.close();
	app.set(frontAtom, days(1));
	expect(down).toHaveLength(0);
});
