<svelte:head><title>Lisensi — CAIcon</title></svelte:head>

<section class="page">
  <p class="eyebrow">Lisensi</p>
  <h1>Lisensi ikon</h1>
  <p class="lead">Placeholder (T033). Keputusan lisensi final menyusul di T042.</p>

  <div class="card">
    <h2>Free</h2>
    <p>
      Usulan lisensi untuk ikon Free adalah <strong>MIT</strong>. Ikon Free adalah tema <code>garis</code> dengan gaya
      <code>Regular</code> dan <code>Solid</code> untuk semua ikon.
    </p>
    <h2>Pro</h2>
    <p>
      Tema dan gaya lain adalah Pro. Ketentuan lengkap (penggunaan komersial, tim, redistribusi) belum ditetapkan;
      halaman ini akan diperbarui sebelum rilis publik.
    </p>
    <h2>Atribusi</h2>
    <p>CAIcon dibuat sendiri (tanpa menyalin set ikon lain). Atribusi belum diwajibkan pada usulan lisensi MIT.</p>
  </div>

  <p class="back"><a href="/">← Kembali ke katalog</a> · <a href="/harga">Lihat harga</a></p>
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
    margin: 14px 0 6px;
  }
  h2:first-child {
    margin-top: 0;
  }
  p {
    margin: 0 0 8px;
  }
  .back {
    margin-top: 22px;
  }
</style>
