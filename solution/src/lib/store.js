// 纯业务核心：从遗留 Express 路由中抽出，补齐状态机、校验与稳定排序
import seed from '../../../workspace/legacy/seed.json' with { type: 'json' };

export const PRIORITIES = ['low', 'medium', 'high'];
export const STATUSES = ['open', 'doing', 'done'];
export const TRANSITIONS = {
  open: ['doing', 'done'],
  doing: ['done'],
  done: []
};

export function createStore() {
  let items = seed.items.map(i => ({ ...i }));
  let seq = items.length + 1;

  function cleanTitle(v) {
    return typeof v === 'string' ? v.trim() : '';
  }
  function validateTitle(v) {
    const t = cleanTitle(v);
    return t.length >= 1 && t.length <= 80 ? t : null;
  }
  function clone(i) {
    return { ...i };
  }
  function sorted(list) {
    return list.slice().sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
    ).map(clone);
  }
  function list({ status, priority } = {}) {
    if (status && !STATUSES.includes(status)) return { error: 'invalid status filter' };
    if (priority && !PRIORITIES.includes(priority)) return { error: 'invalid priority filter' };
    let out = items;
    if (status) out = out.filter(i => i.status === status);
    if (priority) out = out.filter(i => i.priority === priority);
    return { items: sorted(out) };
  }
  function get(id) {
    const item = items.find(i => i.id === id);
    return item ? clone(item) : null;
  }
  function create(body) {
    if (!body || typeof body !== 'object') return { error: 'invalid body' };
    const title = validateTitle(body.title);
    if (!title) return { error: 'invalid title' };
    if (!PRIORITIES.includes(body.priority)) return { error: 'invalid priority' };
    const now = new Date().toISOString();
    const item = {
      id: 'item-' + String(seq++).padStart(3, '0'),
      title,
      priority: body.priority,
      status: 'open',
      createdAt: now,
      updatedAt: now
    };
    items.push(item);
    return { item: clone(item) };
  }
  function update(id, body) {
    if (!body || typeof body !== 'object') return { error: 'invalid body' };
    const idx = items.findIndex(i => i.id === id);
    if (idx < 0) return { notFound: true };
    const next = { ...items[idx] };
    if (body.title !== undefined) {
      const title = validateTitle(body.title);
      if (!title) return { error: 'invalid title' };
      next.title = title;
    }
    if (body.priority !== undefined) {
      if (!PRIORITIES.includes(body.priority)) return { error: 'invalid priority' };
      next.priority = body.priority;
    }
    if (body.status !== undefined) {
      if (!STATUSES.includes(body.status)) return { error: 'invalid status' };
      if (!TRANSITIONS[next.status].includes(body.status)) return { error: 'illegal transition' };
      next.status = body.status;
    }
    next.updatedAt = new Date().toISOString();
    items[idx] = next;
    return { item: clone(next) };
  }
  function remove(id) {
    const idx = items.findIndex(i => i.id === id);
    if (idx < 0) return false;
    items.splice(idx, 1);
    return true;
  }
  return { list, get, create, update, remove };
}

export const store = createStore();
