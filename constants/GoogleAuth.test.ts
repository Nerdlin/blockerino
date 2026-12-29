/** @jest-environment node */
import { createHash, webcrypto } from "node:crypto";
import { GOOGLE_WEB_CLIENT_ID, renderGoogleSignIn } from "./GoogleAuth";

const host = { clientWidth: 310 } as HTMLElement;
const id = { initialize: jest.fn(), renderButton: jest.fn() };
const google = { accounts: { id } };

beforeEach(() => {
	jest.clearAllMocks();
	Object.assign(globalThis, { window: { crypto: webcrypto, google } });
});

it("renders a popup button and submits the original nonce only once", async () => {
	const submit = jest.fn();
	await renderGoogleSignIn(host, new AbortController().signal, submit, jest.fn());
	const options = id.initialize.mock.calls[0][0];
	expect(options.client_id).toBe(GOOGLE_WEB_CLIENT_ID);
	expect(options.ux_mode).toBe("popup");
	expect(id.renderButton).toHaveBeenCalledWith(host, expect.objectContaining({ width: 310 }));
	expect(submit).not.toHaveBeenCalled();
	options.callback({ credential: "jwt" });
	options.callback({ credential: "duplicate" });
	expect(submit).toHaveBeenCalledTimes(1);
	const input = submit.mock.calls[0][0];
	expect(input).toEqual({ provider: "google", token: "jwt", nonce: expect.stringMatching(/^[a-f0-9]{64}$/) });
	expect(options.nonce).toBe(createHash("sha256").update(input.nonce).digest("hex"));
});

it("discards late credentials, rotates the nonce and rejects a missing token", async () => {
	const submit = jest.fn();
	const fail = jest.fn();
	const first = new AbortController();
	await renderGoogleSignIn(host, first.signal, submit, fail);
	first.abort();
	await renderGoogleSignIn(host, new AbortController().signal, submit, fail);
	const [[a], [b]] = id.initialize.mock.calls;
	expect(a.nonce).not.toBe(b.nonce);
	a.callback({ credential: "late" });
	b.callback({});
	expect(submit).not.toHaveBeenCalled();
	expect(fail).toHaveBeenCalledTimes(1);
});

it("retries a failed script and ignores a mount cancelled during loading", async () => {
	const script = { remove: jest.fn(), onerror: jest.fn(), onload: jest.fn(), src: "" };
	const appendChild = jest.fn();
	Object.assign(window, { google: undefined });
	Object.assign(globalThis, { document: { createElement: () => script, head: { appendChild } } });
	const controller = new AbortController();
	const render = () => renderGoogleSignIn(host, controller.signal, jest.fn(), jest.fn());
	const attempt = render();
	expect(script.src).toBe("https://accounts.google.com/gsi/client");
	script.onerror();
	await expect(attempt).rejects.toThrow("unavailable");
	expect(script.remove).toHaveBeenCalled();
	const retry = render();
	controller.abort();
	Object.assign(window, { google });
	script.onload();
	await retry;
	expect(appendChild).toHaveBeenCalledTimes(2);
	expect(id.initialize).not.toHaveBeenCalled();
});
