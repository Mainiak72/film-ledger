// Film Ledger Ask proxy.
// Holds the Grok key so the app never ships it.
// Set the secret XAI_KEY in Supabase, then deploy this as the function named ask.
// Only paid profiles can use it.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const system = `You help someone find a movie or TV show they half remember.
Ask one short question when you need more. When you have a good guess, list up to 5 titles.
Put each title on its own line starting with TITLE: then the name and year if you know it.
Example:
TITLE: The Godfather (1972)
Keep the chat short. No spoilers unless they ask.`;

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const key = Deno.env.get('XAI_KEY');
  if (!key) {
    return new Response(JSON.stringify({ error: 'XAI_KEY is not set' }), {
      status: 500,
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }

  const auth = req.headers.get('Authorization') || '';
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') || '',
    Deno.env.get('SUPABASE_ANON_KEY') || '',
    { global: { headers: { Authorization: auth } } }
  );
  const { data: userData } = await supabase.auth.getUser();
  const user = userData?.user;
  if (!user) {
    return new Response(JSON.stringify({ error: 'Log in first' }), {
      status: 401,
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }
  const { data: profile } = await supabase.from('profiles').select('paid').eq('id', user.id).single();
  if (!profile?.paid) {
    return new Response(JSON.stringify({ error: 'Ask is for paid accounts' }), {
      status: 403,
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }

  const body = await req.json().catch(() => ({}));
  const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
  const payload = {
    model: 'grok-3',
    messages: [{ role: 'system', content: system }, ...messages],
    temperature: 0.4
  };
  const res = await fetch('https://api.x.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  const text = data?.choices?.[0]?.message?.content || data?.error?.message || 'No reply';
  return new Response(JSON.stringify({ text }), {
    status: res.ok ? 200 : 500,
    headers: { ...cors, 'Content-Type': 'application/json' }
  });
});
