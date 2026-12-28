import { json } from '@sveltejs/kit';
import { store } from '$lib/store.js';

export async function GET({ url }) {
  const r = store.list({
    status: url.searchParams.get('status') || undefined,
    priority: url.searchParams.get('priority') || undefined
  });
  if (r.error) return json({ error: r.error }, { status: 400 });
  return json(r);
}

export async function POST({ request }) {
  let body;
  try { body = await request.json(); } catch { return json({ error: 'invalid JSON' }, { status: 400 }); }
  const r = store.create(body);
  if (r.error) return json({ error: r.error }, { status: 400 });
  return json(r.item, { status: 201 });
}
