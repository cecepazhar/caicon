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
  import {
    DEFAULT_SETTINGS,
    PNG_SIZES,
    ROTATIONS,
    baseStrokeWidth,
    dotBaseRadius,
    dotThemeOf,
    isStrokeSvg,
    transformSvg
  } from '$lib/transform.js';
  import { SNIPPET_FORMATS, snippetFor } from '$lib/snippets.js';
  import { downloadBlob, downloadText, exportPngBlob } from '$lib/png.js';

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

  // --- raw SVG source of the selected variant (server: garis/regular inline, browser: fetch) ---
  let rawSvg = $state(icon.svgInline ?? '');
  let rawKey = $state('garis/regular');
  let rawLoading = $state(false);
  let fetchToken = 0;
  const svgCache = new Map();

  $effect(() => {
    const url = selectedUrl;
    const key = selectedKey;
    if (!browser) return;
    if (!url || key === 'garis/regular') {
      rawSvg = icon.svgInline ?? '';
      rawKey = 'garis/regular';
      rawLoading = false;
      return;
    }
    if (svgCache.has(url)) {
      rawSvg = svgCache.get(url);
      rawKey = key;
      rawLoading = false;
      return;
    }
    const token = ++fetchToken;
    rawLoading = true;
    fetch(url)
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error('HTTP ' + res.status))))
      .then((text) => {
        const clean = text.trim();
        svgCache.set(url, clean);
        if (token !== fetchToken) return;
        rawSvg = clean;
        rawKey = key;
        rawLoading = false;
      })
      .catch(() => {
        if (token !== fetchToken) return;
        rawSvg = icon.svgInline ?? '';
        rawKey = 'garis/regular';
        rawLoading = false;
      });
  });

  // --- W5: settings panel state (one source for preview + export) ---
  let settings = $state({ ...DEFAULT_SETTINGS });
  let lastKey = 'garis/regular';

  // If the route param changes without remounting (client-side navigation between icons),
  // restart from the new icon's source instead of the previous icon's SVG.
  let lastIcon = $state('');
  $effect(() => {
    if (icon.name !== lastIcon) {
      lastIcon = icon.name;
      rawSvg = icon.svgInline ?? '';
      rawKey = 'garis/regular';
      svgCache.clear();
      settings = { ...DEFAULT_SETTINGS };
      lastKey = 'garis/regular';
    }
  });
  $effect(() => {
    // per-variant defaults: a stroke width / dot radius tuned for one variant must not leak to another
    if (rawKey !== lastKey) {
      lastKey = rawKey;
      settings = { ...settings, strokeWidth: null, dotRadius: null };
    }
  });

  function update(patch) {
    settings = { ...settings, ...patch };
  }
  function resetSettings() {
    settings = { ...DEFAULT_SETTINGS };
  }

  const strokeTheme = $derived(isStrokeSvg(rawSvg));
  const dotKind = $derived(dotThemeOf(rawSvg));
  const baseStroke = $derived(baseStrokeWidth(rawSvg));
  const dotBase = $derived(dotBaseRadius(rawSvg));
  // Solid dot themes are merged bars, not a dot grid: the radius control does not apply there.
  const dotApplicable = $derived(dotKind !== null && dotBase !== null);

  const finalSvg = $derived.by(() => {
    try {
      return transformSvg(rawSvg, settings);
    } catch {
      return rawSvg;
    }
  });

  const strokeValue = $derived(settings.strokeWidth ?? baseStroke);
  const dotValue = $derived(settings.dotRadius ?? dotBase ?? 0.44);
  const strokeThicknessPx = $derived(
    settings.fixedStroke && strokeTheme ? Math.round(strokeValue * 100) / 100 : null
  );

  // --- W6: copy tabs + exports ---
  let tab = $state('svg');
  let copiedTab = $state('');
  let copyError = $state('');
  let downloadMsg = $state('');

  const snippet = $derived.by(() => {
    try {
      return snippetFor(tab, { name: icon.name, theme: tema, style: gaya, svg: finalSvg, settings });
    } catch {
      return finalSvg;
    }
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

  async function writeClipboard(text) {
    if (browser && navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }

  async function copyCode() {
    copyError = '';
    try {
      await writeClipboard(snippet);
      copiedTab = tab;
      setTimeout(() => (copiedTab = ''), 1800);
    } catch {
      copyError = 'Gagal menyalin otomatis. Pilih teks kode lalu Ctrl+C.';
    }
  }

  function fileBase() {
    return `${icon.name}-${tema}-${gaya}`;
  }

  function downloadSvg() {
    downloadText(finalSvg, `${fileBase()}.svg`);
    downloadMsg = `SVG ${fileBase()}.svg diunduh (sesuai pratinjau).`;
  }

  async function downloadPng(size) {
    downloadMsg = `Menyiapkan PNG ${size}x${size}…`;
    try {
      const blob = await exportPngBlob(rawSvg, settings, size);
      downloadBlob(blob, `${fileBase()}-${size}.png`);
      downloadMsg = `PNG ${size}x${size} diunduh.`;
    } catch (err) {
      downloadMsg = 'Gagal membuat PNG: ' + (err && err.message ? err.message : 'tidak diketahui');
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
    <div class={`stage${!settings.background ? ' checker' : ''}`} data-preview-size={settings.size}>
      <span class={`stage-art${rawLoading ? ' loading' : ''}`}>{@html finalSvg}</span>
    </div>
    <span class="preview-caption">
      {themeLabel(tema)} · {styleLabel(gaya)} · {settings.size}px
      {#if rawLoading}· memuat varian…{/if}
    </span>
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

<!-- W5: settings panel. Preview and every export call transformSvg with these values. -->
<section class="panel settings" aria-label="Pengaturan ikon">
  <div class="panel-head">
    <h2>Pengaturan</h2>
    <div class="panel-actions">
      <button type="button" class="btn" onclick={resetSettings}>Atur ulang</button>
    </div>
  </div>
  <p class="legend">
    Pratinjau dan semua ekspor (SVG, PNG, zip) memakai satu fungsi <code>transformSvg</code> yang sama, jadi hasilnya
    identik. <code>viewBox</code> selalu tetap <code>0 0 24 24</code>; ukuran hanya mengubah <code>width</code>/<code>height</code>.
  </p>

  <div class="controls">
    <fieldset class="ctl">
      <legend>Warna</legend>
      <div class="row">
        <input
          type="color"
          aria-label="Warna utama"
          value={settings.color || '#e2e8f0'}
          oninput={(e) => update({ color: e.currentTarget.value })}
        />
        <code>{settings.color || 'currentColor'}</code>
      </div>
      <label class="check">
        <input
          type="checkbox"
          checked={!settings.color}
          onchange={(e) => update({ color: e.currentTarget.checked ? '' : '#e2e8f0' })}
        />
        Pakai currentColor
      </label>
    </fieldset>

    <fieldset class="ctl">
      <legend>Warna kedua (accent duotone)</legend>
      <div class="row">
        <input
          type="color"
          aria-label="Warna kedua"
          value={settings.accent || settings.color || '#22d3ee'}
          oninput={(e) => update({ accent: e.currentTarget.value })}
        />
        <code>{settings.accent || (settings.color || 'currentColor')}</code>
      </div>
      <label class="check">
        <input
          type="checkbox"
          checked={!settings.accent}
          onchange={(e) => update({ accent: e.currentTarget.checked ? '' : '#22d3ee' })}
        />
        Sama dengan warna utama
      </label>
    </fieldset>

    <fieldset class="ctl">
      <legend>Ukuran</legend>
      <div class="row">
        <input
          type="range"
          aria-label="Ukuran ikon"
          min="16"
          max="256"
          step="8"
          value={settings.size}
          oninput={(e) => update({ size: Number(e.currentTarget.value) })}
        />
        <output>{settings.size}px</output>
      </div>
    </fieldset>

    <fieldset class="ctl" disabled={!strokeTheme}>
      <legend>Tebal garis</legend>
      <div class="row">
        <input
          type="range"
          aria-label="Tebal garis"
          min="0.5"
          max="6"
          step="0.1"
          value={strokeValue}
          disabled={!strokeTheme}
          oninput={(e) => update({ strokeWidth: Number(e.currentTarget.value) })}
        />
        <output>{strokeTheme ? Number(strokeValue).toFixed(1) : '—'}</output>
        <button
          type="button"
          class="mini"
          disabled={!strokeTheme || settings.strokeWidth === null}
          onclick={() => update({ strokeWidth: null })}>Ikuti gaya</button
        >
      </div>
      <label class="check">
        <input
          type="checkbox"
          checked={settings.fixedStroke}
          disabled={!strokeTheme}
          onchange={(e) => update({ fixedStroke: e.currentTarget.checked })}
        />
        Garis tidak ikut membesar (tebal tetap{strokeThicknessPx ? ` ${strokeThicknessPx}px` : ''})
      </label>
      {#if !strokeTheme}
        <p class="hint">Tema ini tidak memakai garis (stroke).</p>
      {/if}
    </fieldset>

    <fieldset class="ctl">
      <legend>Putar</legend>
      <div class="row segmented" role="group" aria-label="Putar ikon">
        {#each ROTATIONS as deg}
          <button
            type="button"
            class={{ active: settings.rotate === deg }}
            aria-pressed={settings.rotate === deg}
            onclick={() => update({ rotate: deg })}>{deg}°</button
          >
        {/each}
      </div>
    </fieldset>

    <fieldset class="ctl">
      <legend>Balik</legend>
      <div class="row segmented" role="group" aria-label="Balik ikon">
        <button type="button" class={{ active: settings.flipH }} aria-pressed={settings.flipH} onclick={() => update({ flipH: !settings.flipH })}>
          Balik H
        </button>
        <button type="button" class={{ active: settings.flipV }} aria-pressed={settings.flipV} onclick={() => update({ flipV: !settings.flipV })}>
          Balik V
        </button>
      </div>
    </fieldset>

    <fieldset class="ctl">
      <legend>Latar</legend>
      <div class="row">
        <input
          type="color"
          aria-label="Warna latar"
          value={settings.background || '#0b1020'}
          oninput={(e) => update({ background: e.currentTarget.value })}
        />
        <code>{settings.background || 'transparan'}</code>
      </div>
      <label class="check">
        <input
          type="checkbox"
          checked={!!settings.background}
          onchange={(e) => update({ background: e.currentTarget.checked ? '#0b1020' : '' })}
        />
        Pakai latar (rect 24×24)
      </label>
    </fieldset>

    <fieldset class="ctl" disabled={!dotApplicable}>
      <legend>Ukuran titik</legend>
      <div class="row">
        <input
          type="range"
          aria-label="Ukuran titik"
          min="0.05"
          max="0.7"
          step="0.01"
          value={dotValue}
          disabled={!dotApplicable}
          oninput={(e) => update({ dotRadius: Number(e.currentTarget.value) })}
        />
        <output>{dotApplicable ? Number(dotValue).toFixed(2) : '—'}</output>
        <button type="button" class="mini" disabled={!dotApplicable || settings.dotRadius === null} onclick={() => update({ dotRadius: null })}>
          Ikuti tema
        </button>
      </div>
      {#if dotApplicable}
        <p class="hint">Radius titik tema {dotKind}; nilai asli {Number(dotBase).toFixed(3)}.</p>
      {:else if dotKind}
        <p class="hint">Gaya solid pada tema {dotKind} bukan grid titik, jadi ukuran titik tidak berlaku.</p>
      {:else}
        <p class="hint">Hanya berlaku untuk tema dot (dot-bulat, dot-kotak).</p>
      {/if}
    </fieldset>
  </div>
</section>

<!-- W6: copy SVG / Svelte / Templ + download SVG, PNG 64..512 -->
<section class="panel code-panel" aria-label="Kode dan unduhan">
  <div class="panel-head">
    <h2>Kode <span class="sub">{themeLabel(tema)} · {styleLabel(gaya)}</span></h2>
    <div class="code-actions">
      <button type="button" class="btn primary" onclick={copyCode}>
        {copiedTab === tab ? 'Tersalin ✓' : 'Salin kode'}
      </button>
    </div>
  </div>

  {#if isFreeVariant(tema, gaya)}
    <p class="badge free">Free — tema garis, gaya {styleLabel(gaya)}</p>
  {:else}
    <p class="badge pro">Pro — pratinjau {themeLabel(tema)} / {styleLabel(gaya)}</p>
  {/if}
  {#if copyError}
    <p class="error" role="alert">{copyError}</p>
  {/if}

  <div class="tabs" role="tablist" aria-label="Format kode">
    {#each SNIPPET_FORMATS as f}
      <button
        type="button"
        role="tab"
        id={`tab-${f.id}`}
        aria-selected={tab === f.id}
        aria-controls="snippet-code"
        class={{ active: tab === f.id }}
        onclick={() => (tab = f.id)}>{f.label}</button
      >
    {/each}
  </div>
  <div id="snippet-code" class="snippet-pane" role="tabpanel" tabindex="0" aria-labelledby={`tab-${tab}`} data-format={tab}>
    <pre><code>{snippet}</code></pre>
  </div>

  <div class="downloads">
    <h3>Unduh hasil pengaturan</h3>
    <div class="code-actions">
      <button type="button" class="btn" onclick={downloadSvg}>Unduh SVG</button>
      {#each PNG_SIZES as size}
        <button type="button" class="btn" onclick={() => downloadPng(size)}>PNG {size}</button>
      {/each}
    </div>
    {#if downloadMsg}
      <p class="hint" role="status">{downloadMsg}</p>
    {/if}
  </div>
</section>

<section class="panel" aria-label="Semua varian">
  <div class="panel-head">
    <h2>Varian tema × gaya</h2>
    <span class="sub">{total} dari {totalSlots} slot terisi dari dist</span>
  </div>
  <p class="legend">
    Klik varian yang tersedia untuk mengganti pratinjau dan sumber kode. Slot bertanda <em>belum tersedia</em> memang
    belum ada di <code>dist/</code>.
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
            {#if hasVariant(icon, t.id, s.id)}
              <button
                type="button"
                class={{ slot: true, active: t.id === tema && s.id === gaya, tile: t.id !== 'garis' || s.id === 'solid' }}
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
                <span class="unavail">belum tersedia</span>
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
    grid-template-columns: minmax(200px, 300px) 1fr;
    gap: 20px;
    margin-bottom: 18px;
  }
  @media (max-width: 760px) {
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
  .stage {
    display: grid;
    place-items: center;
    min-width: 240px;
    min-height: 240px;
    max-width: 100%;
    overflow: auto;
    border-radius: 10px;
    padding: 8px;
  }
  .stage.checker {
    background-color: #0e1628;
    background-image: linear-gradient(45deg, #141d33 25%, transparent 25%), linear-gradient(-45deg, #141d33 25%, transparent 25%),
      linear-gradient(45deg, transparent 75%, #141d33 75%), linear-gradient(-45deg, transparent 75%, #141d33 75%);
    background-size: 16px 16px;
    background-position: 0 0, 0 8px, 8px -8px, -8px 0;
  }
  .stage-art {
    display: block;
    line-height: 0;
  }
  .stage-art.loading {
    opacity: 0.45;
  }
  .stage-art :global(svg) {
    display: block;
    max-width: 512px;
    height: auto;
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
  .panel-actions,
  .code-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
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
  .error {
    font-size: 12px;
    margin: 4px 0;
    color: #fca5a5;
  }
  .hint {
    color: var(--muted);
    font-size: 12px;
    margin: 6px 0 0;
  }
  .legend {
    color: var(--muted);
    font-size: 13px;
    margin: 0 0 10px;
  }
  .controls {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 10px;
  }
  .ctl {
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 10px 12px 12px;
    margin: 0;
    background: var(--bg-soft);
    min-width: 0;
  }
  .ctl legend {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
    padding: 0 4px;
  }
  .ctl .row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    margin-bottom: 8px;
  }
  .ctl input[type='range'] {
    flex: 1 1 120px;
    accent-color: var(--accent);
  }
  .ctl input[type='color'] {
    width: 44px;
    height: 32px;
    padding: 2px;
    background: var(--panel-2);
    border: 1px solid var(--line);
    border-radius: 8px;
    cursor: pointer;
  }
  .ctl output,
  .ctl code {
    font-size: 12px;
    color: var(--text);
  }
  .check {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--muted);
    cursor: pointer;
  }
  .mini {
    padding: 3px 8px;
    font-size: 11px;
    border-radius: 6px;
    border: 1px solid var(--line);
    background: var(--panel-2);
    color: var(--text);
    cursor: pointer;
  }
  .mini:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .segmented {
    gap: 4px;
  }
  .segmented button {
    padding: 5px 10px;
    font-size: 12px;
    border-radius: 7px;
    border: 1px solid var(--line);
    background: var(--panel-2);
    color: var(--text);
    cursor: pointer;
  }
  .segmented button.active {
    border-color: var(--accent);
    box-shadow: 0 0 0 1px var(--accent);
    color: var(--accent);
  }
  .tabs {
    display: flex;
    gap: 4px;
    margin: 6px 0 0;
  }
  .tabs button {
    padding: 6px 12px;
    font-size: 13px;
    border: 1px solid var(--line);
    border-bottom: none;
    border-radius: 8px 8px 0 0;
    background: var(--bg-soft);
    color: var(--muted);
    cursor: pointer;
  }
  .tabs button.active {
    background: #0a0f1d;
    color: var(--text);
    border-color: var(--line);
  }
  pre {
    margin: 0;
    background: #0a0f1d;
    border: 1px solid var(--line);
    border-radius: 0 10px 10px 10px;
    padding: 12px;
    overflow: auto;
    max-height: 300px;
    font-size: 12.5px;
    line-height: 1.55;
    white-space: pre;
  }
  .snippet-pane:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .downloads {
    margin-top: 12px;
    border-top: 1px solid var(--line);
    padding-top: 10px;
  }
  .downloads h3 {
    margin: 0 0 8px;
    font-size: 13px;
    font-weight: 600;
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
    opacity: 0.55;
    cursor: default;
    background: transparent;
  }
  .slot .dash {
    color: var(--muted);
    font-size: 16px;
    line-height: 32px;
  }
  .slot .unavail {
    font-size: 9px;
    color: var(--muted);
    text-align: center;
    line-height: 1.2;
  }
  .slot img {
    display: block;
  }
</style>
