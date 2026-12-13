// A stateless "link my Telegram" token. A signed-in player asks telegram-link for one; it opens the Telegram Mini App as
// the start parameter (t.me/<bot>?startapp=<token>), and telegram-auth reads it from the signed initData to attach that
// Telegram id to the player's account. Format (only [A-Za-z0-9], as startapp requires): "lk" + user id as 32 hex + expiry
// as 8 hex (seconds) + 32 hex of the signature. The signature is an HMAC with the service key, so only the server can make one.

const enc = new TextEncoder();
export const LINK_TTL_SECONDS = 15 * 60;

async function sign(secret: string, text: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
  return [...sig].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

export async function makeLinkToken(secret: string, userId: string, nowSeconds = Math.floor(Date.now() / 1000)): Promise<string> {
  const uid = userId.replace(/-/g, '').toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(uid)) throw new Error('Bad user id');
  const exp = (nowSeconds + LINK_TTL_SECONDS).toString(16).padStart(8, '0');
  return `lk${uid}${exp}${await sign(secret, `tglink:${uid}${exp}`)}`;
}

/** The user id (with dashes) the token was made for, or null when it is not ours, tampered with or expired. */
export async function readLinkToken(secret: string, token: string, nowSeconds = Math.floor(Date.now() / 1000)): Promise<string | null> {
  const m = /^lk([0-9a-f]{32})([0-9a-f]{8})([0-9a-f]{32})$/.exec(token);
  if (!m) return null;
  const [, uid, exp, sig] = m;
  if (parseInt(exp, 16) < nowSeconds) return null;
  const expected = await sign(secret, `tglink:${uid}${exp}`);
  let diff = 0;
  for (let i = 0; i < 32; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return null;
  return `${uid.slice(0, 8)}-${uid.slice(8, 12)}-${uid.slice(12, 16)}-${uid.slice(16, 20)}-${uid.slice(20)}`;
}
