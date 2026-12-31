<script>
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import { browser } from '$app/environment';
  import icons from '$lib/icons.json';
  import {
    THEMES,
    STYLES,
    THEME_IDS,
    STYLE_IDS,
    categoryLabel,
    filterIcons,
    variantUrl,
    computeWindow
  } from '$lib/catalog.js';
  import { buildZip, planZipEntries, zipFileName } from '$lib/zip.js';
  import { downloadBlob } from '$lib/png.js';

  const CELL_W = 132;
  const ROW_H = 148;
  const OVERSCAN = 2;

  // --- URL query state (W2: pilihan disimpan di URL) ---
  // Prerender runs on the server without a query string, and SvelteKit forbids
  // touching url.searchParams while prerendering, so read defaults during SSR
  // and the real query after hydration in the browser.
  function getParam(key, fallback = '') {
    return browser ? (page.url.searchParams.get(key) ?? fallback) : fallback;
  }
  const q = $derived(getParam('q'));
  const kategori = $derived(getParam('kategori'));
  const temaRaw = $derived(getParam('tema', 'garis'));
  const gayaRaw = $derived(getParam('gaya', 'regular'));
  const tema = $derived(THEME_IDS.includes(temaRaw) ? temaRaw : 'garis');
  const gaya = $derived(STYLE_IDS.includes(gayaRaw) ? gayaRaw : 'regular');

  // Default grid = icons that already have a master (available). The 2,450-name
  // catalog can be inspected with ?semua=1, and once every name has a master
  // the default grid covers all of them automatically.
  const showUnavailable = $derived(getParam('semua') === '1');
  const candidates = $derived(showUnavailable ? icons : icons.filter((icon) => icon.available));

  const categories = $derived(
    [...new Set(icons.map((i) => i.category))].sort((a, b) => categoryLabel(a).localeCompare(categoryLabel(b), 'id'))
  );
  const availableCount = $derived(icons.filter((i) => i.available).length);
  const filtered = $derived(filterIcons(candidates, { q, category: kategori }));

  function setParams(patch) {
    const params = new URLSearchParams(page.url.searchParams);
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === undefined || value === '') params.delete(key);
      else params.set(key, value);
    }
    const qs = params.toString();
    goto(`${page.url.pathname}${qs ? '?' + qs : ''}`, {
      keepFocus: true,
      noScroll: true,
      replaceState: true
    });
  }

  function resetFilters() {
    goto(page.url.pathname, { keepFocus: true, noScroll: true, replaceState: true });
  }

  // --- Virtual grid (manual windowing, no extra dependencies) ---
  let viewport = $state(null);
  let scrollTop = $state(0);
  let viewportW = $state(1000);
  let viewportH = $state(640);

  const cols = $derived(Math.max(1, Math.floor(viewportW / CELL_W)));
  const win = $derived(
    computeWindow({ scrollTop, viewportH, rowH: ROW_H, cols, total: filtered.length, overscan: OVERSCAN })
  );
  const rows = $derived(win.rows);
  const totalHeight = $derived(rows * ROW_H);
  const visible = $derived(filtered.slice(win.startIndex, win.endIndex));
  const offsetTop = $derived(win.firstRow * ROW_H);

  // Reset scroll to top whenever the filter set changes (not on scroll).
  let filterKey = $derived(`${q}\u0000${kategori}\u0000${showUnavailable}`);
  let lastFilterKey = filterKey;
  $effect(() => {
    if (filterKey !== lastFilterKey) {
      lastFilterKey = filterKey;
      scrollTop = 0;
      if (viewport) viewport.scrollTop = 0;
    }
  });

  onMount(() => {
    const el = viewport;
    if (!el) return;
    const measure = () => {
      viewportW = el.clientWidth || viewportW;
      viewportH = el.clientHeight || viewportH;
      scrollTop = el.scrollTop;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  });

  function onScroll(event) {
    scrollTop = event.currentTarget.scrollTop;
  }

  function previewFor(icon) {
    // prefer chosen theme/style when the variant exists; otherwise inline garis/regular SVG
    const url = variantUrl(icon, tema, gaya);
    if (url && !(tema === 'garis' && gaya === 'regular')) return { kind: 'img', url };
    return { kind: 'inline' };
  }

  // --- W7: select many icons and download a zip of their SVGs ---
  let selected = $state([]);
  let zipping = $state(false);
  let zipMsg = $state('');

  const selectedIcons = $derived(icons.filter((i) => selected.includes(i.name)));
  const zipPlan = $derived(planZipEntries({ icons: selectedIcons, theme: tema, style: gaya }));

  function toggleSelect(name, checked) {
    selected = checked ? [...new Set([...selected, name])] : selected.filter((n) => n !== name);
    zipMsg = '';
  }

  function clearSelection() {
    selected = [];
    zipMsg = '';
  }

  async function downloadZip() {
    if (zipping) return;
    zipping = true;
    zipMsg = 'Menyiapkan zip…';
    try {
      const files = [];
      const skipped = [];
      for (const entry of zipPlan) {
        let text = null;
        try {
          const res = await fetch(entry.url);
          if (res.ok) text = (await res.text()).trim();
        } catch {
          text = null;
        }
        if (!text) {
          skipped.push(entry.icon);
          continue;
        }
        files.push({ name: entry.name, data: text });
      }
      if (!files.length) {
        zipMsg = `Tidak ada varian ${tema}/${gaya} yang bisa diunduh untuk pilihan ini.`;
        return;
      }
      const zip = buildZip(files);
      downloadBlob(new Blob([zip], { type: 'application/zip' }), zipFileName({ theme: tema, style: gaya, count: files.length }));
      zipMsg =
        `${files.length} berkas SVG dimasukkan ke zip (${tema}/${gaya})` +
        (skipped.length ? `; ${skipped.length} dilewati (${skipped.join(', ')}).` : '.');
    } catch (err) {
      zipMsg = 'Gagal membuat zip: ' + (err && err.message ? err.message : 'tidak diketahui');
    } finally {
      zipping = false;
    }
  }
</script>

<svelte:head>
  <title>Katalog CAIcon — {availableCount} ikon tersedia dari {icons.length} nama</title>
  <meta
    name="description"
    content="Cari ikon CAIcon berdasarkan nama, alias, kata kunci Indonesia dan Inggris. Filter kategori, tema, dan gaya."
  />
</svelte:head>

<section class="hero">
  <div>
    <h1>Katalog Ikon</h1>
    <p class="lead">
      {availableCount} ikon sudah punya master dan varian, dari {icons.length} nama di katalog. Pencarian mencakup nama,
      alias, dan kata kunci Indonesia + Inggris.
    </p>
  </div>
  <div class="stats">
    <span><strong>{THEMES.length}</strong> tema</span>
    <span><strong>{STYLES.length}</strong> gaya</span>
    <span><strong>70</strong> varian/ikon</span>
  </div>
</section>

<section class="toolbar" aria-label="Pencarian dan filter">
  <div class="field search">
    <label for="q">Cari ikon</label>
    <input
      id="q"
      type="search"
      placeholder="mis. rumah, keranjang, search…"
      value={q}
      autocomplete="off"
      oninput={(e) => setParams({ q: e.currentTarget.value })}
    />
  </div>

  <div class="field">
    <label for="kategori">Kategori</label>
    <select id="kategori" value={kategori} onchange={(e) => setParams({ kategori: e.currentTarget.value })}>
      <option value="">Semua kategori</option>
      {#each categories as cat}
        <option value={cat}>{categoryLabel(cat)} ({cat})</option>
      {/each}
    </select>
  </div>

  <div class="field">
    <label for="tema">Tema</label>
    <select id="tema" value={tema} onchange={(e) => setParams({ tema: e.currentTarget.value })}>
      {#each THEMES as t}
        <option value={t.id}>{t.label}{t.free ? ' (Free)' : ''}</option>
      {/each}
    </select>
  </div>

  <div class="field">
    <label for="gaya">Gaya</label>
    <select id="gaya" value={gaya} onchange={(e) => setParams({ gaya: e.currentTarget.value })}>
      {#each STYLES as s}
        <option value={s.id}>{s.label}{s.free ? ' (Free)' : ''}</option>
      {/each}
    </select>
  </div>

  <div class="field actions">
    <label class="check">
      <input type="checkbox" checked={showUnavailable} onchange={(e) => setParams({ semua: e.currentTarget.checked ? '1' : null })} />
      Semua nama ({icons.length - availableCount} belum ada master)
    </label>
    <button type="button" class="reset" onclick={resetFilters} disabled={!q && !kategori && tema === 'garis' && gaya === 'regular' && !showUnavailable}>
      Reset
    </button>
  </div>
</section>

<div class="result-bar" aria-live="polite">
  <span>
    <strong>{filtered.length}</strong> ikon cocok
    {#if q} untuk “{q}”{/if}
    {#if kategori} di kategori <em>{categoryLabel(kategori)}</em>{/if}
    · pratinjau tema <em>{tema}</em> / gaya <em>{gaya}</em>
  </span>
  {#if !(tema === 'garis' && gaya === 'regular')}
    <span class="hint">Varian yang belum tersedia ditampilkan dengan master garis Regular.</span>
  {/if}
</div>

{#if selected.length > 0}
  <div class="selection-bar" role="region" aria-label="Pilihan ikon untuk zip">
    <span><strong>{selected.length}</strong> ikon dipilih · zip varian <em>{tema}/{gaya}</em></span>
    <div class="selection-actions">
      <button type="button" class="primary" onclick={downloadZip} disabled={zipping || zipPlan.length === 0}>
        {zipping ? 'Menyiapkan…' : `Unduh ZIP (${zipPlan.length} SVG)`}
      </button>
      <button type="button" onclick={clearSelection} disabled={zipping}>Kosongkan</button>
    </div>
    {#if zipMsg}
      <span class="hint" role="status">{zipMsg}</span>
    {/if}
  </div>
{/if}

{#if filtered.length === 0}
  <div class="empty">
    <p>Tidak ada ikon yang cocok dengan filter ini.</p>
    <button type="button" onclick={resetFilters}>Tampilkan semua ikon</button>
  </div>
{:else}
  <div class="grid-wrap">
    <div
      class="viewport"
      bind:this={viewport}
      onscroll={onScroll}
      tabindex="0"
      role="region"
      aria-label="Grid ikon, {filtered.length} hasil. Hanya baris yang terlihat yang dirender."
      data-total={filtered.length}
      data-rendered={visible.length}
      data-cols={cols}
    >
      <div class="spacer" style="height: {totalHeight}px">
        <div class="grid" style="top: {offsetTop}px; grid-template-columns: repeat({cols}, minmax(0, 1fr));">
          {#each visible as icon (icon.name)}
            {@const preview = previewFor(icon)}
            {#if icon.available}
              <div class="cell-wrap">
                <label class="pick" title={`Pilih ${icon.name} untuk zip`}>
                  <input
                    type="checkbox"
                    checked={selected.includes(icon.name)}
                    onchange={(e) => toggleSelect(icon.name, e.currentTarget.checked)}
                    aria-label={`Pilih ${icon.name} untuk zip`}
                  />
                </label>
                <a class="cell" href={`/ikon/${icon.name}`} title={`${icon.name} — ${categoryLabel(icon.category)}`}>
                  <span class="thumb" class:tile={preview.kind === 'img'}>
                    {#if preview.kind === 'img'}
                      <img src={preview.url} alt="" width="44" height="44" loading="lazy" decoding="async" />
                    {:else}
                      <span class="inline-svg">{@html icon.svgInline}</span>
                    {/if}
                  </span>
                  <span class="name">{icon.name}</span>
                  <span class="cat">{categoryLabel(icon.category)}</span>
                </a>
              </div>
            {:else}
              <div class="cell unavailable" title={`${icon.name} — master belum dibuat`}>
                <span class="thumb placeholder" aria-hidden="true">·</span>
                <span class="name">{icon.name}</span>
                <span class="cat">belum ada master</span>
              </div>
            {/if}
          {/each}
        </div>
      </div>
    </div>
  </div>
  <p class="windowing-note">
    Virtualisasi aktif: {visible.length} dari {filtered.length} sel dirender ({rows} baris × {cols} kolom).
  </p>
{/if}

<style>
  .hero {
    display: flex;
    justify-content: space-between;
    gap: 18px;
    flex-wrap: wrap;
    align-items: flex-end;
    margin-bottom: 16px;
  }
  h1 {
    margin: 0 0 4px;
    font-size: 28px;
    letter-spacing: -0.01em;
  }
  .lead {
    margin: 0;
    color: var(--muted);
    max-width: 720px;
  }
  .stats {
    display: flex;
    gap: 14px;
    color: var(--muted);
    font-size: 13px;
  }
  .stats strong {
    color: var(--text);
    font-size: 18px;
  }
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: flex-end;
    padding: 14px;
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 12px;
    color: var(--muted);
  }
  .field.search {
    flex: 1 1 240px;
    min-width: 210px;
  }
  input,
  select {
    background: var(--bg-soft);
    color: var(--text);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 8px 10px;
    font: inherit;
    font-size: 14px;
    min-height: 38px;
  }
  input:focus-visible,
  select:focus-visible,
  button:focus-visible,
  a:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .actions {
    flex-direction: row;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
    flex-wrap: wrap;
  }
  .check {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--muted);
    cursor: pointer;
  }
  .check input {
    min-height: auto;
    padding: 0;
  }
  button {
    background: var(--panel-2);
    color: var(--text);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 8px 14px;
    cursor: pointer;
    min-height: 38px;
  }
  button:hover:not(:disabled) {
    border-color: var(--accent);
  }
  button:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .result-bar {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    margin: 12px 2px;
    color: var(--muted);
    font-size: 13px;
  }
  .result-bar strong,
  .result-bar em {
    color: var(--text);
    font-style: normal;
  }
  .hint {
    color: var(--muted);
  }
  .grid-wrap {
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--bg-soft);
    overflow: hidden;
  }
  .viewport {
    height: min(70vh, 720px);
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-gutter: stable;
  }
  .spacer {
    position: relative;
    width: 100%;
  }
  .grid {
    position: absolute;
    left: 0;
    right: 0;
    display: grid;
  }
  .cell {
    height: 148px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 8px 6px;
    color: var(--text);
    border-bottom: 1px solid rgba(38, 49, 73, 0.55);
    border-right: 1px solid rgba(38, 49, 73, 0.35);
    text-align: center;
  }
  .cell-wrap {
    position: relative;
    height: 148px;
  }
  .cell-wrap .cell {
    height: 100%;
  }
  .pick {
    position: absolute;
    top: 4px;
    left: 4px;
    z-index: 2;
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border-radius: 6px;
    background: rgba(11, 16, 32, 0.72);
    border: 1px solid var(--line);
    cursor: pointer;
  }
  .pick input {
    width: 15px;
    height: 15px;
    min-height: auto;
    padding: 0;
    margin: 0;
    accent-color: var(--accent);
    cursor: pointer;
  }
  .selection-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    padding: 10px 14px;
    margin-bottom: 12px;
    border: 1px solid var(--accent);
    border-radius: var(--radius);
    background: rgba(34, 211, 238, 0.08);
    font-size: 13px;
  }
  .selection-bar em {
    color: var(--text);
    font-style: normal;
  }
  .selection-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  button.primary {
    background: var(--accent);
    color: var(--accent-ink);
    border-color: var(--accent);
    font-weight: 600;
  }
  a.cell:hover {
    background: var(--panel);
    text-decoration: none;
  }
  .thumb {
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    color: #e2e8f0;
  }
  .thumb.tile {
    background: #eef2f7;
    border-radius: 10px;
    padding: 4px;
  }
  .thumb.placeholder {
    border: 1px dashed var(--line);
    border-radius: 10px;
    color: var(--muted);
    font-size: 24px;
  }
  .inline-svg {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
  }
  .inline-svg :global(svg) {
    width: 44px;
    height: 44px;
    display: block;
  }
  .name {
    font-size: 12px;
    font-weight: 600;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cat {
    font-size: 11px;
    color: var(--muted);
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .unavailable {
    opacity: 0.5;
  }
  .empty {
    padding: 40px 20px;
    text-align: center;
    border: 1px dashed var(--line);
    border-radius: var(--radius);
  }
  .windowing-note {
    color: var(--muted);
    font-size: 12px;
    margin: 8px 2px 0;
  }
</style>
