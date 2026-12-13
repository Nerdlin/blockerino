import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { corsHeaders } from '../_shared/cors.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { readLinkToken } from '../_shared/tglink.ts';

// Signs a player in from a Telegram Mini App. The client sends `initData` (the query string Telegram gives the
// Mini App); it is signed with the bot token, so only Telegram can have produced it. We check the signature and its
// age, then find or create the player's account and return a one-time login token (the client calls verifyOtp).
// No password is ever derived from the public Telegram id.

const MAX_AGE_SECONDS = 24 * 60 * 60;

const enc = new TextEncoder();

async function hmac(key: ArrayBuffer | Uint8Array, data: string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(data));
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Checks the signature of initData and returns the Telegram user it carries. */
export async function verifyInitData(initData: string, botToken: string, nowSeconds = Math.floor(Date.now() / 1000)) {
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) throw new Error('initData has no hash');
  params.delete('hash');
  const dataCheckString = [...params.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = await hmac(enc.encode('WebAppData'), botToken);
  const expected = hex(await hmac(secret, dataCheckString));
  if (!sameText(expected, hash.toLowerCase())) throw new Error('initData signature is invalid');
  const authDate = Number(params.get('auth_date'));
  if (!Number.isFinite(authDate) || nowSeconds - authDate > MAX_AGE_SECONDS || authDate - nowSeconds > 300) throw new Error('initData is too old');
  const user = JSON.parse(params.get('user') ?? 'null');
  if (!user || typeof user.id !== 'number' || !Number.isSafeInteger(user.id) || user.id <= 0) throw new Error('initData has no user');
  const startParam = params.get('start_param') ?? '';
  return { ...user, start_param: startParam } as { start_param: string; id: number; first_name?: string; last_name?: string; username?: string; photo_url?: string; language_code?: string };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { init_data } = await req.json();
    if (typeof init_data !== 'string' || !init_data.trim() || init_data.length > 4096) throw new Error('init_data is required');
    const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN');
    if (!botToken) throw new Error('Telegram is not configured');

    const tgUser = await verifyInitData(init_data, botToken);
    const telegramId = String(tgUser.id);
    const baseName = (tgUser.username || tgUser.first_name || `Player_${telegramId.slice(-6)}`).slice(0, 16);
    const avatarUrl = typeof tgUser.photo_url === 'string' && tgUser.photo_url.startsWith('https://') ? tgUser.photo_url : null;

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const findLinked = async (): Promise<{ id: string; email: string } | null> => {
      for (let page = 1; ; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) throw error;
        const hit = data.users.find((u) => String(u.app_metadata?.telegram_id ?? '') === telegramId && u.email);
        if (hit) return { id: hit.id, email: hit.email! };
        if (data.users.length < 1000) return null;
      }
    };

    let email = `telegram_${telegramId}@blockerino.app`;
    const userMeta = { player_name: baseName, avatar_url: avatarUrl, telegram_id: telegramId, name: baseName };

    let userId: string | null = null;
    let isNew = false;
    let linkedExisting = false;

    // 1. "Link my Telegram": the start parameter carries a token our server signed for a signed-in player.
    const linkTarget = tgUser.start_param ? await readLinkToken(serviceKey, tgUser.start_param) : null;
    if (linkTarget) {
      const { data: target, error: targetError } = await admin.auth.admin.getUserById(linkTarget);
      if (targetError || !target.user?.email) throw new Error('The account to link is unavailable');
      const already = target.user.app_metadata?.telegram_id;
      if (already && String(already) !== telegramId) throw new Error('This account is linked to another Telegram');
      const other = await findLinked();
      if (other && other.id !== linkTarget) throw new Error('This Telegram is already linked to another account');
      if (!already) {
        const { error: updateError } = await admin.auth.admin.updateUserById(linkTarget, { app_metadata: { ...target.user.app_metadata, telegram_id: telegramId } });
        if (updateError) throw updateError;
      }
      userId = linkTarget;
      email = target.user.email;
      linkedExisting = true;
    } else {
      // 2. A Telegram that was linked to an existing account signs into that account.
      const linked = await findLinked();
      if (linked) {
        userId = linked.id;
        email = linked.email;
        linkedExisting = true;
      }
    }

    if (!userId) {
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email,
        password: crypto.randomUUID() + crypto.randomUUID(),
        email_confirm: true,
        user_metadata: userMeta,
      });
      if (created?.user) {
        userId = created.user.id;
        isNew = true;
      } else if (createError) {
        // already registered: find it by its e-mail
        for (let page = 1; !userId; page++) {
          const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
          if (error) throw error;
          userId = data.users.find((u) => u.email === email)?.id ?? null;
          if (data.users.length < 1000) break;
        }
        if (!userId) throw createError;
      }
    }

    let playerName = baseName;
    if (isNew && userId) {
      for (let attempt = 0; attempt < 5; attempt++) {
        const { error } = await admin.from('profiles').upsert(
          { auth_user_id: userId, player_id: userId, player_name: playerName, avatar_url: avatarUrl, last_login_at: new Date().toISOString() },
          { onConflict: 'auth_user_id' },
        );
        if (!error) break;
        if (error.code === '23505' && error.message?.includes('player_name')) {
          playerName = `${baseName.slice(0, 11)}_${Math.floor(1000 + Math.random() * 9000)}`;
        } else {
          console.error('telegram-auth profile upsert:', error);
          break;
        }
      }
    } else if (userId) {
      // keep the nickname and avatar the player chose; only note the visit
      await admin.from('profiles').update({ last_login_at: new Date().toISOString() }).eq('auth_user_id', userId);
    }

    const { data: login, error: loginError } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
    if (loginError || !login?.properties?.hashed_token) throw new Error('Unable to create a session');
    return new Response(JSON.stringify({ token_hash: login.properties.hashed_token, player_name: playerName, new_player: isNew, linked: linkedExisting }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (error) {
    console.error('telegram-auth error:', error);
    return new Response(JSON.stringify({ error: `Telegram sign-in failed: ${(error as Error).message}` }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  }
});
