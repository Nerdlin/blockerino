import { webcrypto } from "node:crypto";
import { renderGoogleSignIn } from "./GoogleAuth";

describe("Google Identity script loading", () => {
	const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
	const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
	const browser = { crypto: webcrypto, google: undefined as unknown };
	const appendChild = jest.fn();
	const start = (controller = new AbortController()) =>
		renderGoogleSignIn({ clientWidth: 300 } as HTMLElement, controller.signal, jest.fn(), jest.fn());

	beforeEach(() => {
		browser.google = undefined;
		appendChild.mockClear();
		Object.defineProperty(globalThis, "window", { configurable: true, value: browser });
		Object.defineProperty(globalThis, "document", { configurable: true, value: {
			createElement: () => ({ remove: jest.fn() }),
			head: { appendChild },
		} });
	});

	afterEach(() => {
		jest.useRealTimers();
		if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
		else Reflect.deleteProperty(globalThis, "window");
		if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
		else Reflect.deleteProperty(globalThis, "document");
	});

	it("shares the script across remounts and renders only the active button", async () => {
		const first = new AbortController();
		const closed = start(first);
		first.abort();
		const active = start();
		expect(appendChild).toHaveBeenCalledTimes(1);
		const script = appendChild.mock.calls[0][0];
		expect(script.src).toBe("https://accounts.google.com/gsi/client");
		const id = { initialize: jest.fn(), renderButton: jest.fn() };
		browser.google = { accounts: { id } };
		script.onload();
		await Promise.all([closed, active]);
		expect(id.initialize).toHaveBeenCalledTimes(1);
		expect(id.renderButton).toHaveBeenCalledTimes(1);
	});

	it("releases a stalled script and lets the user retry after a network failure", async () => {
		jest.useFakeTimers();
		const stalled = start();
		jest.advanceTimersByTime(15000);
		await expect(stalled).rejects.toThrow();
		expect(appendChild.mock.calls[0][0].remove).toHaveBeenCalled();
		const retry = start();
		expect(appendChild).toHaveBeenCalledTimes(2);
		appendChild.mock.calls[1][0].onerror();
		await expect(retry).rejects.toThrow();
	});
});
