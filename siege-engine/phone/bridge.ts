import type { createStore } from "jotai";
import { freshFront, frontAtom, type Front } from "@/constants/CampFront";

// What crosses between the app and the page that draws the Siege on a phone (SiegeCampDom.tsx). Everything here is
// plain data; no React and nothing native, so both sides use it and the tests can too.
//
// The app's frontAtom is the truth: it is the one that is saved. The page runs the rules and sends back what they made
// of it. `rev` counts the changes the app made by itself (a new player, a lost crown, another scene): a change the page
// made on top of an older one is out of date and is dropped, and the page takes the app's.

type Store = ReturnType<typeof createStore>;

/** `marching` keeps which squad is on the march: it has to stay the very same object as one in `squads`. */
export type PackedFront = { front: Front; marching?: number };
export type FrontLink = { rev: number; packed: PackedFront };

export function packFront(front: Front): PackedFront {
	const marching = front.assault?.squad ? front.squads?.indexOf(front.assault.squad) : undefined;
	return marching === undefined || marching < 0 ? { front } : { front, marching };
}

const fresh = JSON.stringify(freshFront);
export function unpackFront({ front, marching }: PackedFront): Front {
	// an untouched expedition is the one constant: the storage removes its key for it
	if (JSON.stringify(front) === fresh) return freshFront;
	const squad = marching === undefined ? undefined : front.squads?.[marching];
	return squad && front.assault ? { ...front, assault: { ...front.assault, squad } } : front;
}

/** The app's side. `publish` is called when the page has to be told something it did not do itself. */
export function createHostSync(store: Store, publish: (link: FrontLink) => void) {
	let link: FrontLink = { rev: 1, packed: packFront(store.get(frontAtom)) };
	let applying = false;
	const close = store.sub(frontAtom, () => {
		if (applying) return;
		link = { rev: link.rev + 1, packed: packFront(store.get(frontAtom)) };
		publish(link);
	});
	return {
		link: () => link,
		/** A change made in the page. False when it was out of date. */
		receive(message: FrontLink): boolean {
			if (message.rev !== link.rev) {
				// it has missed something: it is told how the camp stands now
				if (message.rev < link.rev) publish({ ...link });
				return false;
			}
			applying = true;
			try {
				store.set(frontAtom, unpackFront(message.packed));
			} finally {
				applying = false;
			}
			return true;
		},
		close,
	};
}

/** The page's side, over a store of its own. */
export function createGuestSync(store: Store, send: (message: FrontLink) => void, initial: FrontLink) {
	let rev = initial.rev;
	let applying = false;
	store.set(frontAtom, unpackFront(initial.packed));
	const close = store.sub(frontAtom, () => {
		if (!applying) send({ rev, packed: packFront(store.get(frontAtom)) });
	});
	return {
		/** The app's latest; told again or older, it is left alone, so nothing the page did is undone. */
		adopt(link: FrontLink) {
			if (link.rev <= rev) return;
			rev = link.rev;
			applying = true;
			try {
				store.set(frontAtom, unpackFront(link.packed));
			} finally {
				applying = false;
			}
		},
		close,
	};
}
