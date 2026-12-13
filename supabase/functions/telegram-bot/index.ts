import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

// The bot's webhook. /start answers with a short note and buttons: play right in Telegram (Mini App), the web
// version and Google Play. Telegram proves a request is its own with a secret header that we derive from the bot
// token, so nothing extra has to be stored. POST {"action":"setup"} (re)registers the webhook; it only ever points
// the bot at this function, so it is safe to leave open.

const SITE = 'https://blockerino.aionerdlin.me/';
const PLAY = 'https://play.google.com/store/apps/details?id=com.nerdlin.blockerino';
const enc = new TextEncoder();

async function webhookSecret(botToken: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(`blockerino-webhook:${botToken}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 48);
}

const TEXT = {
  ru: 'Blockerino: Pixel Duels\n\nПиксельная блочная головоломка с дуэлями 1 на 1, рейтингом и сезонами.\n\n🎮 Играть можно прямо здесь, в Telegram\n🌐 В браузере: blockerino.aionerdlin.me\n📱 На Android: Google Play',
  en: 'Blockerino: Pixel Duels\n\nA pixel block puzzle with 1v1 duels, ranking and seasons.\n\n🎮 Play right here in Telegram\n🌐 In the browser: blockerino.aionerdlin.me\n📱 On Android: Google Play',
};
const BUTTONS = {
  ru: { play: '🎮 Играть в Telegram', web: '🌐 Веб-версия', store: '📱 Google Play' },
  en: { play: '🎮 Play in Telegram', web: '🌐 Web version', store: '📱 Google Play' },
};

async function call(botToken: string, method: string, body: unknown) {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}

serve(async (req) => {
  const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN');
  if (!botToken) return new Response('not configured', { status: 500 });
  const secret = await webhookSecret(botToken);
  try {
    if (req.headers.get('x-telegram-bot-api-secret-token') !== secret) {
      const body = await req.json().catch(() => ({}));
      if (body?.action !== 'setup') return new Response('forbidden', { status: 403 });
      const url = `${Deno.env.get('SUPABASE_URL')}/functions/v1/telegram-bot`;
      const hook = await call(botToken, 'setWebhook', { url, secret_token: secret, allowed_updates: ['message'] });
      const commands = await call(botToken, 'setMyCommands', { commands: [{ command: 'start', description: 'Play Blockerino' }] });
      return new Response(JSON.stringify({ webhook: hook.ok, commands: commands.ok }), { headers: { 'Content-Type': 'application/json' } });
    }
    const update = await req.json();
    const message = update?.message;
    if (message?.chat?.id && typeof message.text === 'string' && message.text.startsWith('/start')) {
      const lang = String(message.from?.language_code ?? '').startsWith('ru') ? 'ru' : 'en';
      await call(botToken, 'sendMessage', {
        chat_id: message.chat.id,
        text: TEXT[lang],
        reply_markup: {
          inline_keyboard: [
            [{ text: BUTTONS[lang].play, web_app: { url: SITE } }],
            [{ text: BUTTONS[lang].web, url: SITE }],
            [{ text: BUTTONS[lang].store, url: PLAY }],
          ],
        },
      });
    }
  } catch (error) {
    console.error('telegram-bot error:', error);
  }
  return new Response('ok');
});
