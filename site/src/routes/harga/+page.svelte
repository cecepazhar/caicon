<svelte:head><title>Harga — CAIcon</title></svelte:head>

<section class="page">
  <p class="eyebrow">Harga</p>
  <h1>Free dan Pro</h1>
  <p class="lead">Halaman harga masih placeholder (T033). Angka di bawah mengikuti PRD v2 dan belum diuji pasar.</p>

  <div class="plans">
    <article class="plan">
      <h2>Free</h2>
      <p class="price">Rp0</p>
      <ul>
        <li>Semua ikon yang sudah rilis</li>
        <li>Tema <strong>garis</strong>, gaya <strong>Regular</strong> dan <strong>Solid</strong></li>
        <li>Salin SVG, unduh SVG</li>
      </ul>
      <a class="cta" href="/?tema=garis&amp;gaya=regular">Lihat katalog Free</a>
    </article>

    <article class="plan pro">
      <h2>Pro</h2>
      <p class="price">± Rp299.000 <span>sekali bayar</span></p>
      <ul>
        <li>10 tema × 7 gaya (70 varian per ikon)</li>
        <li>Total 140.000+ varian saat katalog lengkap</li>
        <li>Masuk bundle produk CA</li>
      </ul>
      <p class="note">Pembayaran dan unduhan Pro belum aktif. Lihat <a href="/lisensi">Lisensi</a> dan <a href="/changelog">Changelog</a>.</p>
    </article>
  </div>

  <p class="back"><a href="/">← Kembali ke katalog</a></p>
</section>

<style>
  .page {
    max-width: 820px;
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
    margin: 0 0 20px;
  }
  .plans {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 16px;
  }
  .plan {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 18px;
  }
  .plan.pro {
    border-color: rgba(251, 191, 36, 0.45);
  }
  .plan h2 {
    margin: 0 0 6px;
    font-size: 18px;
  }
  .price {
    font-size: 26px;
    font-weight: 700;
    margin: 0 0 10px;
  }
  .price span {
    font-size: 13px;
    font-weight: 400;
    color: var(--muted);
  }
  ul {
    margin: 0 0 14px;
    padding-left: 18px;
    color: var(--text);
  }
  li {
    margin-bottom: 4px;
  }
  .cta {
    display: inline-block;
    padding: 8px 14px;
    border-radius: 8px;
    background: var(--accent);
    color: var(--accent-ink);
    font-weight: 600;
  }
  .cta:hover {
    text-decoration: none;
  }
  .note {
    font-size: 13px;
    color: var(--muted);
    margin: 0;
  }
  .back {
    margin-top: 22px;
  }
</style>
