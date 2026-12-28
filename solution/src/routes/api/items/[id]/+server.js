import { json } from '@sveltejs/kit';
import { store } from '$lib/store.js';

export async function GET({ params }) {
  const item = store.get(params.id);
  if (!item) return json({ error: 'not found' }, { status: 404 });
  return json(item);
}

export async function PATCH({ params, request }) {
  let body;
  try { body = await request.json(); } catch { return json({ error: 'invalid JSON' }, { status: 400 }); }
  const r = store.update(params.id, body);
  if (r.notFound) return json({ error: 'not found' }, { status: 404 });
  if (r.error) return json({ error: r.error }, { status: r.error === 'illegal transition' ? 409 : 400 });
  return json(r.item);
}

export async function DELETE({ params }) {
  if (!store.remove(params.id)) return json({ error: 'not found' }, { status: 404 });
  return new Response(null, { status: 204 });
}
