// T037 performa situs CAIcon (W3): waktu muat awal (termasuk emulasi 4G) + bukti virtualisasi grid 2.450 ikon.
// Jalankan: BASE_URL=http://localhost:4319 node tests/perf/perf.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = path.join(ROOT, 'e2e');
fs.mkdirSync(OUT_DIR, { recursive: true });
const BASE = (process.env.BASE_URL || 'http://localhost:4319').replace(/\/$/, '');

const BROWSERS = [
  process.env.BROWSER_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
].filter(Boolean);
const browserPath = BROWSERS.find((p) => fs.existsSync(p));
if (!browserPath) throw new Error('Chrome/Edge tidak ditemukan');

const browser = await chromium.launch({
  executablePath: browserPath,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
});

const results = [];
function record(id, name, pass, details) {
  results.push({ id, name, pass: !!pass, details });
  console.log(`[${pass ? 'PASS' : 'FAIL'}] ${id} ${name}`);
  for (const k of Object.keys(details || {})) console.log(`      ${k}: ${typeof details[k] === 'string' ? details[k] : JSON.stringify(details[k])}`);
}

async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...opts });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  return { ctx, page };
}

async function metrics(page) {
  return page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const res = performance.getEntriesByType('resource');
    const totalTransfer = (nav?.transferSize || 0) + res.reduce((n, r) => n + (r.transferSize || 0), 0);
    const totalDecoded = (nav?.decodedBodySize || 0) + res.reduce((n, r) => n + (r.decodedBodySize || 0), 0);
    const vp = document.querySelector('.viewport');
    return {
      domNodes: document.getElementsByTagName('*').length,
      cells: document.querySelectorAll('.grid .cell').length,
      cellWraps: document.querySelectorAll('.grid .cell-wrap').length,
      dataTotal: vp ? Number(vp.getAttribute('data-total')) : null,
      dataRendered: vp ? Number(vp.getAttribute('data-rendered')) : null,
      dataCols: vp ? Number(vp.getAttribute('data-cols')) : null,
      windowingNote: document.querySelector('.windowing-note')?.innerText?.replace(/\s+/g, ' ').trim() || null,
      nav: nav
        ? {
            ttfbMs: Math.round(nav.responseStart),
            dclMs: Math.round(nav.domContentLoadedEventEnd),
            loadMs: Math.round(nav.loadEventEnd),
            durationMs: Math.round(nav.duration),
            transferSize: nav.transferSize,
            decodedBodySize: nav.decodedBodySize
          }
        : null,
      resources: res.length,
      totalTransferBytes: totalTransfer,
      totalDecodedBytes: totalDecoded,
      largestResources: res
        .map((r) => ({ name: r.name.split('/').slice(-1)[0], transfer: r.transferSize, decoded: r.decodedBodySize, dur: Math.round(r.duration) }))
        .sort((a, b) => b.transfer - a.transfer)
        .slice(0, 5)
    };
  });
}

// ---------------------------------------------------------------- muat awal normal (desktop, tanpa throttle)
try {
  const scenarios = [];
  for (const [label, url] of [
    ['default /', `${BASE}/`],
    ['semua=1 (2450 nama)', `${BASE}/?semua=1`]
  ]) {
    const { ctx, page } = await newPage();
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(700);
    const m = await metrics(page);
    scenarios.push({ label, url, ...m });
    await ctx.close();
  }
  const grid2450 = scenarios.find((s) => s.label.includes('2450'));
  const pass = grid2450 && grid2450.dataTotal === 2450 && grid2450.cells < 200 && grid2450.domNodes < 2500;
  record('g1', 'W3 virtualisasi: /?semua=1 total 2450 ikon, sel DOM & node jauh < 2450', pass, {
    scenarios: scenarios.map((s) => ({
      label: s.label,
      navLoadMs: s.nav?.loadMs,
      ttfbMs: s.nav?.ttfbMs,
      domNodes: s.domNodes,
      cells: s.cells,
      cellWraps: s.cellWraps,
      dataTotal: s.dataTotal,
      dataRendered: s.dataRendered,
      dataCols: s.dataCols,
      windowingNote: s.windowingNote,
      resources: s.resources,
      totalTransferBytes: s.totalTransferBytes,
      totalDecodedBytes: s.totalDecodedBytes
    })),
    largestResources: scenarios.map((s) => ({ label: s.label, top: s.largestResources }))
  });
} catch (e) {
  record('g1', 'W3 virtualisasi: /?semua=1 total 2450 ikon, sel DOM & node jauh < 2450', false, { error: String(e) });
}

// ---------------------------------------------------------------- scroll 2450 ikon: frame time + window berganti
try {
  const { ctx, page } = await newPage();
  await page.goto(`${BASE}/?semua=1`, { waitUntil: 'load' });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(800);
  const scroll = await page.evaluate(async () => {
    const el = document.querySelector('.viewport');
    const frames = [];
    const observed = [];
    let last = performance.now();
    const stepPx = 500;
    for (let i = 0; i < 60; i++) {
      el.scrollTop = (el.scrollTop + stepPx) % Math.max(1, el.scrollHeight - el.clientHeight);
      await new Promise((res) =>
        requestAnimationFrame((t) => {
          frames.push(t - last);
          last = t;
          res();
        })
      );
      const rendered = document.querySelectorAll('.grid .cell').length;
      const first = document.querySelector('.grid .cell .name')?.textContent?.trim() || '';
      observed.push({ rendered, first, total: Number(el.getAttribute('data-total')), dataRendered: Number(el.getAttribute('data-rendered')) });
    }
    const sorted = [...frames].sort((a, b) => a - b);
    const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
    const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
    return {
      frames,
      avgFrameMs: Math.round(avg * 100) / 100,
      p95FrameMs: Math.round(pct(0.95) * 100) / 100,
      maxFrameMs: Math.round(sorted[sorted.length - 1] * 100) / 100,
      longFramesOver33ms: frames.filter((f) => f > 33).length,
      framesOver50ms: frames.filter((f) => f > 50).length,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      maxRenderedCells: Math.max(...observed.map((o) => o.rendered)),
      minRenderedCells: Math.min(...observed.map((o) => o.rendered)),
      distinctFirstNames: new Set(observed.map((o) => o.first)).size,
      distinctRenderedCounts: [...new Set(observed.map((o) => o.rendered))],
      totalDuringScroll: [...new Set(observed.map((o) => o.total))],
      domNodes: document.getElementsByTagName('*').length
    };
  });
  const pass = scroll.maxRenderedCells < 200 && scroll.avgFrameMs < 33 && scroll.distinctFirstNames > 5 && scroll.totalDuringScroll.length === 1 && scroll.totalDuringScroll[0] === 2450;
  record('g2', 'W3 scroll grid 2450 ikon: frame avg < 33ms, sel DOM tetap sedikit, window berganti', pass, {
    avgFrameMs: scroll.avgFrameMs,
    p95FrameMs: scroll.p95FrameMs,
    maxFrameMs: scroll.maxFrameMs,
    longFramesOver33ms: scroll.longFramesOver33ms,
    framesOver50ms: scroll.framesOver50ms,
    minRenderedCells: scroll.minRenderedCells,
    maxRenderedCells: scroll.maxRenderedCells,
    distinctRenderedCounts: scroll.distinctRenderedCounts,
    distinctWindowsObserved: scroll.distinctFirstNames,
    totalDuringScroll: scroll.totalDuringScroll,
    scrollHeight: scroll.scrollHeight,
    clientHeight: scroll.clientHeight,
    domNodesAfterScroll: scroll.domNodes,
    sampleFrames: scroll.frames.slice(0, 12).map((f) => Math.round(f * 10) / 10)
  });
  await ctx.close();
} catch (e) {
  record('g2', 'W3 scroll grid 2450 ikon: frame avg < 33ms, sel DOM tetap sedikit, window berganti', false, { error: String(e) });
}

// ---------------------------------------------------------------- muat awal 4G (Lighthouse mobile: 1.6 Mbps down / 750 kbps up / 150 ms RTT)
async function measure4G(url, label) {
  const { ctx, page } = await newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: Math.round((1.6 * 1000 * 1000) / 8),
    uploadThroughput: Math.round((750 * 1000) / 8)
  });
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  const wallLoad = Date.now() - t0;
  const m = await metrics(page);
  // waktu sampai input pencarian merespons (bukti hidrasi selesai)
  let interactiveAt = -1;
  for (let i = 0; i < 80; i++) {
    const at = await page
      .evaluate(async (i) => {
        const el = document.querySelector('#q');
        if (!el) return null;
        el.value = 'zz' + i;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 40));
        const got = new URL(location.href).searchParams.get('q');
        return got === 'zz' + i ? Math.round(performance.now()) : null;
      }, i)
      .catch(() => null);
    if (at !== null) {
      interactiveAt = at;
      break;
    }
    await page.waitForTimeout(60);
  }
  const after = await metrics(page);
  await ctx.close();
  return { label, url, wallLoadMs: wallLoad, nav: m.nav, interactivityProbe: interactiveAt, domNodes: m.domNodes, cells: m.cells, dataTotal: m.dataTotal, dataRendered: m.dataRendered, resources: m.resources, totalTransferBytes: m.totalTransferBytes, largestResources: m.largestResources, postTransferBytes: after.totalTransferBytes, postResources: after.resources, postLargestResources: after.largestResources };
}

try {
  const rows = [];
  rows.push(await measure4G(`${BASE}/`, 'default /'));
  rows.push(await measure4G(`${BASE}/?semua=1`, 'semua=1 (2450 nama)'));
  const within = rows.every((r) => r.nav && r.nav.loadMs < 3000 && r.interactivityProbe >= 0 && r.interactivityProbe < 3000);
  record('g3', 'W3 muat awal 4G (1.6 Mbps / 150 ms RTT): load < 3000 ms dan interaktif < 3000 ms', within, {
    network: 'CDP Network.emulateNetworkConditions: offline=false, latency=150ms, download=1.6Mbps, upload=750kbps, cache disabled',
    scenarios: rows.map((r) => ({
      label: r.label,
      url: r.url,
      wallLoadMs: r.wallLoadMs,
      ttfbMs: r.nav?.ttfbMs,
      domContentLoadedMs: r.nav?.dclMs,
      loadMs: r.nav?.loadMs,
      interactiveAtMs: r.interactivityProbe,
      domNodes: r.domNodes,
      cells: r.cells,
      dataTotal: r.dataTotal,
      dataRendered: r.dataRendered,
      resources: r.resources,
      totalTransferBytes: r.totalTransferBytes,
      afterInteractiveTransferBytes: r.postTransferBytes,
      afterInteractiveResources: r.postResources,
      afterInteractiveLargest: r.postLargestResources
    }))
  });
} catch (e) {
  record('g3', 'W3 muat awal 4G (1.6 Mbps / 150 ms RTT): load < 3000 ms dan interaktif < 3000 ms', false, { error: String(e) });
}

await browser.close();
const summary = {
  task: 'T037',
  baseUrl: BASE,
  browser: browserPath,
  ranAt: new Date().toISOString(),
  total: results.length,
  passed: results.filter((r) => r.pass).length,
  failed: results.filter((r) => !r.pass).length,
  results
};
fs.writeFileSync(path.join(OUT_DIR, 'perf-results.json'), JSON.stringify(summary, null, 2));
console.log(`\nRINGKASAN perf: ${summary.passed}/${summary.total} PASS, ${summary.failed} FAIL`);
console.log(`Hasil JSON: ${path.join(OUT_DIR, 'perf-results.json')}`);
process.exit(summary.failed ? 1 : 0);
