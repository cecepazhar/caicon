<svelte:head><title>Changelog — CAIcon</title></svelte:head>

<section class="page">
  <p class="eyebrow">Changelog</p>
  <h1>Riwayat perubahan</h1>
  <p class="lead">Placeholder (T033). Entri di bawah merangkum status repo saat situs katalog pertama dibangun.</p>

  <ol class="log">
    <li>
      <div class="when">Draf situs katalog (T033)</div>
      <ul>
        <li>Situs SvelteKit statis di <code>site/</code> dengan adapter-static.</li>
        <li>Grid katalog tervirtualisasi: hanya sel yang terlihat yang dirender.</li>
        <li>Pencarian nama, alias, kata kunci ID + EN; filter kategori, tema, gaya tersimpan di URL.</li>
        <li>Halaman detail per ikon dengan kode SVG dan 70 slot varian (tema × gaya).</li>
        <li>Halaman placeholder: harga, lisensi, pasang, changelog.</li>
      </ul>
    </li>
    <li>
      <div class="when">Pilot 50 ikon (batch 1)</div>
      <ul>
        <li>50 master lolos validasi dan uji kemiripan.</li>
        <li>Generator garis 7 gaya: 350 varian.</li>
      </ul>
    </li>
    <li>
      <div class="when">Fondasi</div>
      <ul>
        <li>Katalog 2.450 nama, 24 kategori, 0 duplikat.</li>
        <li>Kontrak master, metadata, dan perintah build.</li>
      </ul>
    </li>
  </ol>

  <p class="back"><a href="/">← Kembali ke katalog</a> · <a href="/harga">Harga</a></p>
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
  .log {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .log > li {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 16px;
  }
  .when {
    font-weight: 700;
    margin-bottom: 6px;
  }
  ul {
    margin: 0;
    padding-left: 18px;
    color: var(--text);
  }
  li li {
    margin-bottom: 3px;
  }
  .back {
    margin-top: 22px;
  }
</style>
