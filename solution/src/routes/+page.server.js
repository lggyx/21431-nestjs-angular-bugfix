import { store } from '$lib/store.js';

export function load() {
  return { items: store.list().items };
}
