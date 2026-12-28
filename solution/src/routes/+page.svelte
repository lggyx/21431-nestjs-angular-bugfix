<script>
  import { invalidateAll } from '$app/navigation';
  export let data;
  let title = '';
  let priority = 'medium';
  let error = '';

  async function createItem() {
    error = '';
    const res = await fetch('/api/items', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title, priority })
    });
    if (!res.ok) { error = (await res.json()).error || 'create failed'; return; }
    title = '';
    await invalidateAll();
  }

  async function advance(id, status) {
    const res = await fetch('/api/items/' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status })
    });
    if (!res.ok) { error = (await res.json()).error || 'update failed'; return; }
    await invalidateAll();
  }

  async function remove(id) {
    const res = await fetch('/api/items/' + encodeURIComponent(id), { method: 'DELETE' });
    if (!res.ok) { error = 'delete failed'; return; }
    await invalidateAll();
  }
</script>

<main>
  <h1>工单台账（Nest.js + Angular 缺陷修复参考解）</h1>
  <form on:submit|preventDefault={createItem}>
    <input aria-label="标题" bind:value={title} placeholder="工单标题" maxlength="80" />
    <select aria-label="优先级" bind:value={priority}>
      <option value="low">low</option>
      <option value="medium">medium</option>
      <option value="high">high</option>
    </select>
    <button type="submit">新建</button>
  </form>
  {#if error}<p role="alert">{error}</p>{/if}
  <ul>
    {#each data.items as item (item.id)}
      <li>
        <strong>{item.title}</strong> [{item.priority}] ({item.status}) — {item.id}
        {#if item.status === 'open'}<button on:click={() => advance(item.id, 'doing')}>开始</button>{/if}
        {#if item.status !== 'done'}<button on:click={() => advance(item.id, 'done')}>完成</button>{/if}
        <button on:click={() => remove(item.id)}>删除</button>
      </li>
    {/each}
  </ul>
</main>
