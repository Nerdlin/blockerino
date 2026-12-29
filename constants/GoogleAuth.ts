export const GOOGLE_WEB_CLIENT_ID = "124810801663-q9dfh84aualkiqpmv5ae2f0kj08mig50.apps.googleusercontent.com";

export type GoogleWebToken = { provider: "google"; token: string; nonce: string };

type GoogleIdentity = {
	initialize(options: {
		client_id: string;
		nonce: string;
		ux_mode: "popup";
		callback: (response: { credential?: string }) => void;
	}): void;
	renderButton(host: HTMLElement, options: {
		theme: "filled_black"; size: "large"; shape: "rectangular"; width: number;
	}): void;
};

let pending: Promise<GoogleIdentity> | undefined;

function loadGoogleIdentity(): Promise<GoogleIdentity> {
	const read = () => (window as Window & { google?: { accounts?: { id?: GoogleIdentity } } }).google?.accounts?.id;
	const ready = read();
	if (ready) return Promise.resolve(ready);
	if (pending) return pending;
	pending = new Promise<GoogleIdentity>((resolve, reject) => {
		const script = document.createElement("script");
		const timeout = setTimeout(fail, 15000);
		function fail() {
			clearTimeout(timeout);
			script.remove();
			reject(new Error("Google Identity Services unavailable"));
		}
		script.async = true;
		script.src = "https://accounts.google.com/gsi/client";
		script.onerror = fail;
		script.onload = () => {
			clearTimeout(timeout);
			const id = read();
			if (id) resolve(id);
			else fail();
		};
		document.head.appendChild(script);
	}).finally(() => { pending = undefined; });
	return pending;
}

function hex(bytes: Uint8Array) {
	return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function renderGoogleSignIn(
	host: HTMLElement, signal: AbortSignal, submit: (input: GoogleWebToken) => void, failed: () => void,
) {
	const rawNonce = hex(window.crypto.getRandomValues(new Uint8Array(32)));
	const [id, digest] = await Promise.all([
		loadGoogleIdentity(),
		window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawNonce)),
	]);
	if (signal.aborted) return;
	let consumed = false;
	id.initialize({
		client_id: GOOGLE_WEB_CLIENT_ID,
		ux_mode: "popup",
		nonce: hex(new Uint8Array(digest)),
		callback: ({ credential }) => {
			if (signal.aborted || consumed) return;
			consumed = true;
			if (!credential) return failed();
			submit({ provider: "google", token: credential, nonce: rawNonce });
		},
	});
	id.renderButton(host, {
		theme: "filled_black", size: "large", shape: "rectangular",
		width: Math.min(400, host.clientWidth || 250),
	});
}
