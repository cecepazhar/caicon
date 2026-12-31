<svelte:head><title>Pasang — CAIcon</title></svelte:head>

<section class="page">
  <p class="eyebrow">Pasang</p>
  <h1>Cara memasang CAIcon</h1>
  <p class="lead">Placeholder (T033). Paket Svelte dan Templ sedang dibangun; perintah di bawah adalah rencana dan belum tersedia di npm.</p>

  <div class="card">
    <h2>Paket Svelte</h2>
    <pre><code>npm install @caicon/svelte</code></pre>
    <p>Impor per ikon agar build hanya memuat ikon yang dipakai:</p>
    <pre><code>{`<script>
  import Home from '@caicon/svelte/garis/regular/home.svelte';
</script>

<Home size={24} />`}</code></pre>

    <h2>Modul Go Templ</h2>
    <pre><code>go get github.com/cecepazhar/caicon/packages/templ</code></pre>
    <p>Komponen Templ tersedia per tema/gaya; binari hanya memuat tema yang diimpor.</p>

    <h2>Salin langsung</h2>
    <p>Belum mau memasang paket? Buka <a href="/ikon/home">halaman detail ikon</a> lalu salin SVG, atau jelajahi <a href="/">katalog</a>.</p>
  </div>

  <p class="back"><a href="/">← Kembali ke katalog</a> · <a href="/changelog">Changelog</a></p>
</section>

<style>
  .page {
    max-width: 760px;
    margin: 0 auto;
  }
  .eyebrow {
    text-transform: uppercase;
    letter-spacing: 0.08em;
    font-size: 12px;
    color: var(--accent);
    margin: 0 0 4px;
  }
  h1 {
    margin: 0 0 8px;
    font-size: 28px;
  }
  .lead {
    color: var(--muted);
    margin: 0 0 18px;
  }
  .card {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 18px;
  }
  h2 {
    font-size: 16px;
    margin: 16px 0 6px;
  }
  h2:first-child {
    margin-top: 0;
  }
  pre {
    background: #0a0f1d;
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 10px 12px;
    overflow: auto;
    font-size: 13px;
    margin: 0 0 10px;
  }
  p {
    margin: 0 0 8px;
  }
  .back {
    margin-top: 22px;
  }
</style>
