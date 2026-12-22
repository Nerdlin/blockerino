import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { corsHeaders } from '../_shared/cors.ts';
import { makeLinkToken } from '../_shared/tglink.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Gives a signed-in player a 15 minute token that links their Telegram to this very account (see _shared/tglink.ts).
serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!jwt) throw new Error('Sign in first');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data, error } = await admin.auth.getUser(jwt);
    if (error || !data.user) throw new Error('Sign in first');
    const user = data.user;
    if (user.is_anonymous) throw new Error('Create an account first: a guest cannot link Telegram');
    if (user.email?.startsWith('telegram_') && user.email.endsWith('@blockerino.app')) throw new Error('This is already a Telegram account');
    const token = await makeLinkToken(serviceKey, user.id);
    return new Response(JSON.stringify({ token }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
  }
});
