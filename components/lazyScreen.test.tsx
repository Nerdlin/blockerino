const mockPop = jest.fn();
jest.mock("@/hooks/useAppState", () => ({ useAppState: () => [null, null, null, mockPop] }));
jest.mock("@/constants/Localization", () => ({ useLanguage: () => ({ t: (key: string) => key }) }));
jest.mock("./StylizedButton", () => ({ __esModule: true, default: ({ onClick }: { onClick: () => void }) => {
	const { Pressable } = require("react-native");
	return <Pressable testID="back" onPress={onClick} />;
} }));

import { Text } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { lazyScreen } from "./lazyScreen";

const has = (renderer: ReactTestRenderer, id: string) => renderer.root.findAll((node) => node.props.testID === id).length > 0;
const Screen = () => <Text testID="screen">ready</Text>;

async function open(Component: React.ComponentType<object>) {
	let renderer!: ReactTestRenderer;
	await act(async () => { renderer = create(<Component />); });
	return renderer;
}

describe("lazyScreen", () => {
	it("opens the screen once its code is here", async () => {
		const renderer = await open(lazyScreen(async () => ({ default: Screen })));
		expect(has(renderer, "screen")).toBe(true);
	});

	it("says so when the code cannot be fetched, leads back, and tries again the next time", async () => {
		const load = jest.fn<Promise<{ default: typeof Screen }>, []>()
			.mockRejectedValueOnce(new Error("offline"))
			.mockResolvedValue({ default: Screen });
		const Lazy = lazyScreen(load);
		const first = await open(Lazy);
		expect(has(first, "screen-unavailable")).toBe(true);
		act(() => first.root.findAll((node) => node.props.testID === "back" && node.props.onPress)[0].props.onPress());
		expect(mockPop).toHaveBeenCalledTimes(1);
		act(() => first.unmount());

		const second = await open(Lazy);
		expect(has(second, "screen")).toBe(true);
		expect(load).toHaveBeenCalledTimes(2);
	});

	it("shows nothing in place of a small part when it is told to", async () => {
		const renderer = await open(lazyScreen(async () => { throw new Error("offline"); }, () => null));
		expect(renderer.toJSON()).toBeNull();
	});
});
