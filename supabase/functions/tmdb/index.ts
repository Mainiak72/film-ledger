// Film Ledger TMDB proxy.
// Holds the key so the app never ships it.
// Set the secret TMDB_KEY in Supabase, then deploy this as the function named tmdb.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS'
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const key = Deno.env.get('TMDB_KEY');
  if (!key) {
    return new Response(JSON.stringify({ status_message: 'TMDB_KEY is not set' }), {
      status: 500,
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }
  const url = new URL(req.url);
  const path = url.searchParams.get('path') || '';
  if (!path || path.includes('://') || path.startsWith('//')) {
    return new Response(JSON.stringify({ status_message: 'Bad path' }), {
      status: 400,
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }
  const join = path.includes('?') ? '&' : '?';
  const target = 'https://api.themoviedb.org/3/' + path + join + 'api_key=' + encodeURIComponent(key);
  const res = await fetch(target);
  const body = await res.text();
  return new Response(body, {
    status: res.status,
    headers: { ...cors, 'Content-Type': 'application/json' }
  });
});
