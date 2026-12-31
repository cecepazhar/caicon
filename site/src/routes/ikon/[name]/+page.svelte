<script>
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { browser } from '$app/environment';
  import {
    THEMES,
    STYLES,
    THEME_IDS,
    STYLE_IDS,
    categoryLabel,
    themeLabel,
    styleLabel,
    isFreeVariant,
    hasVariant,
    variantUrl,
    variantCount
  } from '$lib/catalog.js';

  let { data } = $props();
  const icon = $derived(data.icon);

  // Prerender has no query string; read defaults on the server, real params in browser.
  const temaRaw = $derived(browser ? (page.url.searchParams.get('tema') ?? 'garis') : 'garis');
  const gayaRaw = $derived(browser ? (page.url.searchParams.get('gaya') ?? 'regular') : 'regular');
  // Effective (validated) selection. If the URL asks for a variant that is not available,
  // fall back to garis/regular without mutating the URL.
  const tema = $derived.by(() => {
    const rt = THEME_IDS.includes(temaRaw) ? temaRaw : 'garis';
    const rg = STYLE_IDS.includes(gayaRaw) ? gayaRaw : 'regular';
    return hasVariant(icon, rt, rg) ? rt : 'garis';
  });
  const gaya = $derived.by(() => {
    const rt = THEME_IDS.includes(temaRaw) ? temaRaw : 'garis';
    const rg = STYLE_IDS.includes(gayaRaw) ? gayaRaw : 'regular';
    return hasVariant(icon, rt, rg) ? rg : 'regular';
  });

  const total = $derived(variantCount(icon));
  const totalSlots = THEMES.length * STYLES.length;
  const selectedKey = $derived(`${tema}/${gaya}`);
  const selectedUrl = $derived(variantUrl(icon, tema, gaya));

  let code = $state(icon.svgInline ?? '');
  let codeLoading = $state(false);
  let copied = $state(false);
  let copyError = $state('');
  let fetchToken = 0;

  // Load the SVG source for the selected variant into the code panel.
  $effect(() => {
    const url = selectedUrl;
    const key = selectedKey;
    if (!browser) return;
    if (!url) {
      code = icon.svgInline ?? '';
      codeLoading = false;
      return;
    }
    if (key === 'garis/regular') {
      code = icon.svgInline ?? '';
      codeLoading = false;
      return;
    }
    const token = ++fetchToken;
    codeLoading = true;
    fetch(url)
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error('HTTP ' + res.status))))
      .then((text) => {
        if (token !== fetchToken) return;
        code = text.trim();
        codeLoading = false;
      })
      .catch(() => {
        if (token !== fetchToken) return;
        code = icon.svgInline ?? '';
        codeLoading = false;
      });
  });

  function setParams(patch) {
    const params = new URLSearchParams(page.url.searchParams);
    for (const [key, value] of Object.entries(patch)) {
      if (!value) params.delete(key);
      else params.set(key, value);
    }
    const qs = params.toString();
    goto(`${page.url.pathname}${qs ? '?' + qs : ''}`, { keepFocus: true, noScroll: true, replaceState: true });
  }

  function selectVariant(theme, style) {
    if (!hasVariant(icon, theme, style)) return;
    const isDefault = theme === 'garis' && style === 'regular';
    setParams({ tema: isDefault ? null : theme, gaya: isDefault ? null : style });
  }

  async function copyCode() {
    copyError = '';
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(code);
      } else {
        const ta = document.createElement('textarea');
        ta.value = code;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      copied = true;
      setTimeout(() => (copied = false), 1800);
    } catch {
      copyError = 'Gagal menyalin otomatis. Pilih teks kode lalu Ctrl+C.';
    }
  }
</script>

<svelte:head>
  <title>{icon.name} — CAIcon</title>
  <meta name="description" content={`Ikon ${icon.name} kategori ${icon.category}: ${(icon.keywords.id || []).join(', ')}.`} />
</svelte:head>

<nav class="crumbs" aria-label="Breadcrumb">
  <a href="/">Katalog</a>
  <span aria-hidden="true">/</span>
  <a href={`/?kategori=${icon.category}`}>{categoryLabel(icon.category)}</a>
  <span aria-hidden="true">/</span>
  <span aria-current="page">{icon.name}</span>
</nav>

<section class="head">
  <div class="preview-box">
    <span class="big-icon" class:tile={tema !== 'garis' || gaya === 'solid'}>
      {#if selectedUrl && !(tema === 'garis' && gaya === 'regular')}
        <img src={selectedUrl} alt={`Ikon ${icon.name} tema ${tema} gaya ${gaya}`} width="96" height="96" />
      {:else}
        <span class="inline-svg">{@html icon.svgInline}</span>
      {/if}
    </span>
    <span class="preview-caption">{themeLabel(tema)} · {styleLabel(gaya)}</span>
  </div>

  <div class="meta">
    <h1>{icon.name}</h1>
    <dl>
      <div><dt>Kategori</dt><dd>{categoryLabel(icon.category)} <code>{icon.category}</code></dd></div>
      <div><dt>Batch</dt><dd>{icon.batch}</dd></div>
      <div><dt>Varian tersedia</dt><dd>{total} / {totalSlots}</dd></div>
    </dl>

    <div class="chips-group">
      <h2>Kata kunci Indonesia</h2>
      <ul class="chips">
        {#each icon.keywords.id || [] as kw}
          <li><a href={`/?q=${encodeURIComponent(kw)}`}>{kw}</a></li>
        {/each}
      </ul>
    </div>
    <div class="chips-group">
      <h2>Kata kunci Inggris</h2>
      <ul class="chips">
        {#each icon.keywords.en || [] as kw}
          <li><a href={`/?q=${encodeURIComponent(kw)}`}>{kw}</a></li>
        {/each}
      </ul>
    </div>
    {#if icon.aliases && icon.aliases.length}
      <div class="chips-group">
        <h2>Alias</h2>
        <ul class="chips">
          {#each icon.aliases as alias}
            <li><a href={`/?q=${encodeURIComponent(alias)}`}>{alias}</a></li>
          {/each}
        </ul>
      </div>
    {/if}
  </div>
</section>

<section class="panel code-panel" aria-label="Kode SVG">
  <div class="panel-head">
    <h2>Kode SVG <span class="sub">{themeLabel(tema)} · {styleLabel(gaya)}</span></h2>
    <div class="code-actions">
      {#if selectedUrl}
        <a class="btn" href={selectedUrl} download={`${icon.name}-${tema}-${gaya}.svg`}>Unduh SVG</a>
      {/if}
      <button type="button" class="btn primary" onclick={copyCode} disabled={codeLoading}>
        {copied ? 'Tersalin ✓' : 'Salin SVG'}
      </button>
    </div>
  </div>
  {#if isFreeVariant(tema, gaya)}
    <p class="badge free">Free — tema garis, gaya {styleLabel(gaya)}</p>
  {:else}
    <p class="badge pro">Pro — pratinjau {themeLabel(tema)} / {styleLabel(gaya)}</p>
  {/if}
  {#if codeLoading}
    <p class="loading">Memuat kode varian…</p>
  {/if}
  {#if copyError}
    <p class="error" role="alert">{copyError}</p>
  {/if}
  <pre><code>{code}</code></pre>
</section>

<section class="panel" aria-label="Semua varian">
  <div class="panel-head">
    <h2>Varian tema × gaya</h2>
    <span class="sub">{total} dari {totalSlots} slot terisi dari dist</span>
  </div>
  <p class="legend">
    Klik varian yang tersedia untuk mengganti pratinjau dan kode. Slot kosong berarti varian belum ada di <code>dist/</code>.
  </p>

  <div class="variants">
    {#each THEMES as t}
      <div class="theme-row">
        <div class="theme-head">
          <span class="theme-name">{t.label}</span>
          <code>{t.id}</code>
          {#if t.free}<span class="tag free">Free</span>{/if}
        </div>
        <div class="style-grid">
          {#each STYLES as s}
            {@const ok = hasVariant(icon, t.id, s.id)}
            {#if ok}
              <button
                type="button"
                class="slot"
                class:active={t.id === tema && s.id === gaya}
                class:tile={t.id !== 'garis' || s.id === 'solid'}
                onclick={() => selectVariant(t.id, s.id)}
                title={`${icon.name} — ${t.label} / ${s.label}`}
                aria-label={`Pilih varian ${t.label} ${s.label}`}
                aria-pressed={t.id === tema && s.id === gaya}
              >
                <img src={variantUrl(icon, t.id, s.id)} alt="" width="32" height="32" loading="lazy" decoding="async" />
                <span>{s.label}</span>
              </button>
            {:else}
              <div class="slot empty" aria-disabled="true" title={`${t.label} / ${s.label} belum tersedia`}>
                <span class="dash" aria-hidden="true">—</span>
                <span>{s.label}</span>
              </div>
            {/if}
          {/each}
        </div>
      </div>
    {/each}
  </div>
</section>

<style>
  .crumbs {
    display: flex;
    gap: 8px;
    align-items: center;
    color: var(--muted);
    font-size: 13px;
    margin-bottom: 14px;
    flex-wrap: wrap;
  }
  .crumbs span[aria-current] {
    color: var(--text);
    font-weight: 600;
  }
  .head {
    display: grid;
    grid-template-columns: minmax(160px, 240px) 1fr;
    gap: 20px;
    margin-bottom: 18px;
  }
  @media (max-width: 700px) {
    .head {
      grid-template-columns: 1fr;
    }
  }
  .preview-box {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 18px;
  }
  .big-icon {
    display: grid;
    place-items: center;
    width: 120px;
    height: 120px;
    color: #e2e8f0;
  }
  .big-icon.tile {
    background: #eef2f7;
    border-radius: 14px;
    color: #0b1020;
  }
  .inline-svg :global(svg) {
    width: 96px;
    height: 96px;
    display: block;
  }
  .preview-caption {
    font-size: 12px;
    color: var(--muted);
  }
  h1 {
    margin: 0 0 8px;
    font-size: 30px;
    letter-spacing: -0.01em;
  }
  dl {
    display: flex;
    gap: 20px;
    flex-wrap: wrap;
    margin: 0 0 12px;
  }
  dt {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  dd {
    margin: 0;
    font-size: 14px;
  }
  .chips-group {
    margin-top: 10px;
  }
  h2 {
    font-size: 16px;
    margin: 0 0 8px;
  }
  .chips-group h2 {
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
    margin-bottom: 4px;
  }
  .chips {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    list-style: none;
    padding: 0;
    margin: 0;
  }
  .chips a {
    display: inline-block;
    padding: 3px 9px;
    border: 1px solid var(--line);
    border-radius: 999px;
    font-size: 12px;
    background: var(--bg-soft);
    color: var(--text);
  }
  .chips a:hover {
    border-color: var(--accent);
    text-decoration: none;
  }
  .panel {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 16px;
    margin-bottom: 16px;
  }
  .panel-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 8px;
  }
  .panel-head h2 {
    margin: 0;
    font-size: 16px;
  }
  .sub {
    color: var(--muted);
    font-size: 12px;
    font-weight: 500;
  }
  .code-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 12px;
    border-radius: 8px;
    border: 1px solid var(--line);
    background: var(--panel-2);
    color: var(--text);
    font-size: 13px;
    cursor: pointer;
  }
  .btn:hover {
    border-color: var(--accent);
    text-decoration: none;
  }
  .btn.primary {
    background: var(--accent);
    color: var(--accent-ink);
    border-color: var(--accent);
    font-weight: 600;
  }
  .btn:disabled {
    opacity: 0.6;
  }
  .badge {
    display: inline-block;
    font-size: 11px;
    padding: 2px 8px;
    border-radius: 999px;
    margin: 0 0 6px;
  }
  .badge.free,
  .tag.free {
    background: rgba(52, 211, 153, 0.14);
    color: #6ee7b7;
    border: 1px solid rgba(52, 211, 153, 0.4);
  }
  .badge.pro {
    background: rgba(251, 191, 36, 0.12);
    color: #fcd34d;
    border: 1px solid rgba(251, 191, 36, 0.35);
  }
  .loading,
  .error {
    font-size: 12px;
    margin: 4px 0;
  }
  .error {
    color: #fca5a5;
  }
  pre {
    margin: 0;
    background: #0a0f1d;
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 12px;
    overflow: auto;
    max-height: 260px;
    font-size: 12.5px;
    line-height: 1.55;
    white-space: pre;
  }
  .legend {
    color: var(--muted);
    font-size: 13px;
    margin: 0 0 10px;
  }
  .variants {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .theme-row {
    border-top: 1px solid var(--line);
    padding-top: 10px;
  }
  .theme-head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
    font-size: 13px;
  }
  .theme-name {
    font-weight: 600;
  }
  .theme-head code {
    color: var(--muted);
    font-size: 11px;
  }
  .tag {
    font-size: 10px;
    padding: 1px 6px;
    border-radius: 999px;
  }
  .style-grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 6px;
  }
  @media (max-width: 760px) {
    .style-grid {
      grid-template-columns: repeat(auto-fill, minmax(86px, 1fr));
    }
  }
  .slot {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 6px 4px;
    border-radius: 8px;
    border: 1px solid var(--line);
    background: var(--bg-soft);
    color: var(--text);
    font-size: 11px;
    cursor: pointer;
    min-height: 76px;
  }
  .slot.tile {
    background: #eef2f7;
    color: #0b1020;
  }
  .slot:hover:not(.empty) {
    border-color: var(--accent);
  }
  .slot.active {
    box-shadow: 0 0 0 2px var(--accent);
    border-color: var(--accent);
  }
  .slot.empty {
    opacity: 0.4;
    cursor: default;
    background: transparent;
  }
  .slot .dash {
    color: var(--muted);
    font-size: 16px;
    line-height: 32px;
  }
  .slot img {
    display: block;
  }
</style>
