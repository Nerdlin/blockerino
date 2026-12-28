import React from "react";
import { act, create } from "react-test-renderer";
import { buttonsSetting } from "@/constants/SiegeButtons";
import { PauseMenu } from "./PauseMenu";

jest.mock("@/constants/Localization", () => ({ useLanguage: () => ({ t: (key: string) => key }) }));
jest.mock("@react-native-async-storage/async-storage", () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined) }));

// The compiled menu lost its hooks on the second render, and the whole window went black on the phone.
test("the pause stays on the screen when it is drawn again and when a setting changes", async () => {
	let tree!: ReturnType<typeof create>;
	const menu = (leave: () => void) => <PauseMenu resume={() => undefined} leave={leave} />;
	await act(async () => { tree = create(menu(() => undefined)); });
	await act(async () => { tree.update(menu(() => undefined)); });
	await act(async () => { buttonsSetting.set(true); });
	expect(JSON.stringify(tree.toJSON())).toContain("camp.pause.buttons");
	await act(async () => { tree.unmount(); buttonsSetting.set(false); });
});
