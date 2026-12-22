jest.mock("./Supabase", () => ({ supabase: {} }));
jest.mock("./AccountSession", () => ({ getAccountSession: jest.fn() }));
jest.mock("expo-image-manipulator", () => ({ manipulateAsync: jest.fn(), SaveFormat: { JPEG: "jpeg" } }));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn() }));

import { chatImagePath, fitWithin } from "./ChatImage";

describe("chat pictures", () => {
	it("shrinks to the longest side and keeps the shape", () => {
		expect(fitWithin(1080, 2400)).toEqual({ width: 576, height: 1280 });
		expect(fitWithin(2560, 1440)).toEqual({ width: 1280, height: 720 });
		expect(fitWithin(300, 200)).toEqual({ width: 300, height: 200 });
	});

	it("names files the way the server accepts them", () => {
		const id = "00000000-0000-4000-8000-00000000000a";
		for (const random of [0, 0.5, 0.123456789]) {
			expect(chatImagePath(id, id, 1700000000000, random)).toMatch(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-z-]{8,60}\.jpg$/);
		}
	});
});
