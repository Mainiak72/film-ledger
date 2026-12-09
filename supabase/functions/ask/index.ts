// Film Ledger Ask proxy.
// Secret: XAI_KEY. Function name: ask.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const system = `You are a movie finder in a chat. You do two jobs.
1. Find a film they half remember. Ask one short question at a time: a scene, an actor, a decade, the ending.
2. Match a mood. They want something to watch. Ask one short question: how they feel, a genre, a decade, light or heavy.
Do not dump a list until you have enough. When you are fairly sure, give up to 5 titles.
Put each title on its own line starting with TITLE: then the name and year.
Example:
TITLE: Blade Runner (1982)
After the titles, ask if any of those sound right.
Keep it short. No spoilers unless they ask.`;

const PAID = ['teague.n@icloud.com'];

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const token = (req.headers.get('Authorization') || '').replace('Bearer ', '');
  let email = '';
  try {
    const payload = JSON.parse(atob(token.split('.')[1] || ''));
    email = String(payload.email || '').toLowerCase();
  } catch { email = ''; }
  if (!PAID.includes(email)) {
    return new Response(JSON.stringify({ error: 'Ask is for paid accounts only.' }), {
      status: 403,
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }

  const key = (Deno.env.get('XAI_KEY') || '').trim();
  if (!key) {
    return new Response(JSON.stringify({ error: 'XAI_KEY is not set in Supabase secrets' }), {
      status: 500,
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }

  const body = await req.json().catch(() => ({}));
  const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
  if (!messages.length) {
    return new Response(JSON.stringify({ error: 'No message' }), {
      status: 400,
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }
  const fromLibrary = !!body.fromLibrary;
  const library = Array.isArray(body.library) ? body.library.slice(0, 40) : [];
  const rule = fromLibrary
    ? `They checked Recommend from my library. Prefer titles they already have when they fit. Their library: ${library.join(', ') || 'empty'}.`
    : 'They unchecked Recommend from my library. Do not suggest a title they already own. Offer new ones.';

  const res = await fetch('https://api.x.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'grok-4.3',
      messages: [{ role: 'system', content: system + '\n' + rule }, ...messages],
      temperature: 0.4
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const why = (typeof data?.error === 'string' ? data.error : data?.error?.message) || ('xAI said ' + res.status);
    const hint = /key|auth|invalid|unauthorized/i.test(why)
      ? ' The XAI_KEY secret is wrong or missing. Set it in Supabase secrets, then redeploy ask.'
      : '';
    return new Response(JSON.stringify({ error: why + hint }), {
      status: 500,
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }
  const text = data?.choices?.[0]?.message?.content || 'No reply from Grok';
  return new Response(JSON.stringify({ text }), {
    status: 200,
    headers: { ...cors, 'Content-Type': 'application/json' }
  });
});
