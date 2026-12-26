import React from "react";
import { act, create } from "react-test-renderer";
import { crestOf, crestSetting, DEFAULT_CREST, readCrest } from "@/constants/Crest";
import { PauseMenu } from "./PauseMenu";

jest.mock("@/constants/Localization", () => ({ useLanguage: () => ({ t: (key: string) => key }) }));
jest.mock("@react-native-async-storage/async-storage", () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined) }));

test("the arms are changed from the pause menu and kept at every touch", async () => {
	let tree!: ReturnType<typeof create>;
	await act(async () => { tree = create(<PauseMenu resume={() => undefined} leave={() => undefined} />); });
	const press = (id: string) => act(async () => { tree.root.findAll((node) => node.props.testID === id && !!node.props.onPress)[0].props.onPress(); });
	await press("pause-crest");
	expect(crestSetting.get()).toBe("");
	await press("crest-division-next");
	await press("crest-symbol-back");
	await press("crest-color-a");
	expect(crestOf(crestSetting.get())).toEqual({ ...DEFAULT_CREST, division: "pale", symbol: "moon", a: DEFAULT_CREST.a + 1 });
	await press("crest-dice");
	expect(readCrest(crestSetting.get())).not.toBeNull();
	await press("crest-done");
	expect(tree.root.findAll((node) => node.props.testID === "crest-editor")).toHaveLength(0);
	await act(async () => { tree.unmount(); });
});
