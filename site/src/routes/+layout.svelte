<script>
  import { page } from '$app/state';
  import { THEMES, STYLES } from '$lib/catalog.js';

  let { children } = $props();

  const nav = [
    { href: '/', label: 'Katalog' },
    { href: '/harga', label: 'Harga' },
    { href: '/lisensi', label: 'Lisensi' },
    { href: '/pasang', label: 'Pasang' },
    { href: '/changelog', label: 'Changelog' }
  ];

  function isActive(href) {
    const p = page.url.pathname;
    if (href === '/') return p === '/';
    return p === href || p.startsWith(href + '/');
  }
</script>

<div class="shell">
  <header class="topbar">
    <a class="brand" href="/" aria-label="CAIcon beranda">
      <span class="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 17V7l6 6 6-6v10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </span>
      <span class="brand-name">CAIcon</span>
      <span class="brand-sub">{THEMES.length} tema × {STYLES.length} gaya</span>
    </a>
    <nav aria-label="Navigasi utama">
      {#each nav as item}
        <a href={item.href} class:active={isActive(item.href)} aria-current={isActive(item.href) ? 'page' : undefined}>{item.label}</a>
      {/each}
    </nav>
  </header>

  <main>
    {@render children()}
  </main>

  <footer>
    <div>
      <strong>CAIcon</strong> — set ikon buatan sendiri untuk produk CA. Draf v2: {THEMES.length} tema × {STYLES.length} gaya = 70 varian per ikon.
    </div>
    <div class="foot-links">
      <a href="/">Katalog</a>
      <a href="/harga">Harga</a>
      <a href="/lisensi">Lisensi</a>
      <a href="/pasang">Pasang</a>
      <a href="/changelog">Changelog</a>
    </div>
  </footer>
</div>

<style>
  :global(:root) {
    --bg: #0b1020;
    --bg-soft: #111827;
    --panel: #151d30;
    --panel-2: #1b2439;
    --line: #263149;
    --text: #e5e7eb;
    --muted: #93a0b8;
    --accent: #22d3ee;
    --accent-ink: #052e35;
    --radius: 12px;
    color-scheme: dark;
  }
  :global(*) {
    box-sizing: border-box;
  }
  :global(html, body) {
    margin: 0;
    padding: 0;
  }
  :global(body) {
    background: radial-gradient(1200px 600px at 15% -10%, #172241 0%, var(--bg) 55%) fixed;
    color: var(--text);
    font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Ubuntu, Cantarell, 'Helvetica Neue', Arial, sans-serif;
    font-size: 15px;
    line-height: 1.5;
    min-height: 100vh;
  }
  :global(a) {
    color: var(--accent);
    text-decoration: none;
  }
  :global(a:hover) {
    text-decoration: underline;
  }
  :global(code, pre) {
    font-family: ui-monospace, 'Cascadia Code', 'SF Mono', Menlo, Consolas, monospace;
  }
  :global(button) {
    font: inherit;
  }
  .shell {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
  }
  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
    padding: 12px 22px;
    border-bottom: 1px solid var(--line);
    background: rgba(11, 16, 32, 0.86);
    backdrop-filter: blur(8px);
    position: sticky;
    top: 0;
    z-index: 20;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    color: var(--text);
    font-weight: 700;
    letter-spacing: 0.02em;
  }
  .brand:hover {
    text-decoration: none;
  }
  .brand-mark {
    display: inline-grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 9px;
    background: #0e7490;
    color: #ecfeff;
  }
  .brand-name {
    font-size: 18px;
  }
  .brand-sub {
    font-size: 12px;
    color: var(--muted);
    font-weight: 500;
  }
  nav {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
  }
  nav a {
    color: var(--muted);
    padding: 6px 10px;
    border-radius: 8px;
    font-size: 14px;
  }
  nav a:hover {
    color: var(--text);
    background: var(--panel);
    text-decoration: none;
  }
  nav a.active {
    color: var(--accent);
    background: rgba(34, 211, 238, 0.1);
  }
  main {
    flex: 1;
    width: 100%;
    max-width: 1320px;
    margin: 0 auto;
    padding: 22px;
  }
  footer {
    border-top: 1px solid var(--line);
    padding: 18px 22px;
    color: var(--muted);
    font-size: 13px;
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    justify-content: space-between;
    max-width: 1320px;
    width: 100%;
    margin: 0 auto;
  }
  .foot-links {
    display: flex;
    gap: 14px;
    flex-wrap: wrap;
  }
</style>
