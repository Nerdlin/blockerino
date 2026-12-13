import { telegramInitDataFromHash } from "./TelegramAuth";

jest.mock("./Supabase", () => ({ supabase: {} }));

describe("telegram launch data", () => {
	it("reads the signed data from the URL hash", () => {
		const data = "user=%7B%22id%22%3A1%7D&auth_date=1&hash=abc";
		expect(telegramInitDataFromHash("#tgWebAppData=" + encodeURIComponent(data) + "&tgWebAppVersion=8.0")).toBe(data);
	});

	it("ignores pages that Telegram did not open", () => {
		expect(telegramInitDataFromHash("")).toBeNull();
		expect(telegramInitDataFromHash("#section")).toBeNull();
		expect(telegramInitDataFromHash("#tgWebAppData=nothing")).toBeNull();
	});
});
