# Spesifikasi Desain Master v2
## Kanvas
- viewBox 0 0 24 24, area aman 2 px, koordinat kelipatan 0,5 (lengkung boleh 3 desimal).
- stroke currentColor 2, fill none, ujung dan sambungan bulat.
- Elemen: path, circle, rect, line, ellipse. Dilarang: transform, style, id, gradient, teks, script, gambar.
- Jarak antar garis minimal 2 px. Maksimal 12 elemen.

## Atribut wajib (kunci otomatisasi)
- `data-role="body"`: bidang tertutup yang diisi pada Solid, Duotone, kertas.
- `data-role="detail"`: dilubangi pada Solid.
- `data-eye="x,y"` di root: posisi mata boneka, di area yang tidak menutupi simbol.
- `data-depth="back|front"`: urutan lapisan isometrik (opsional).

```svg
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" data-eye="12,11">
  <path data-role="body" d="M3 11 12 3l9 8h-2v10H5V11z"/>
  <path data-role="detail" d="M9.5 21v-6h5v6"/>
</svg>
```

## Metadata (`icons/meta/<nama>.json`)
`{"name":"home","category":"navigation","keywords":{"id":["rumah","beranda"],"en":["house","main"]},"aliases":[],"batch":1}`

## Konsistensi
- Keyline: lingkaran 20, persegi 18, persegi panjang 20x16.
- Keluarga ikon (file, file-plus, file-minus) memakai bentuk dasar yang sama.
- Badge (plus, minus, check, x) selalu di kanan bawah, ukuran sama.

## Orisinalitas
Dilarang membuka, menyalin, atau menjiplak path dari set ikon lain, termasuk Lucide. Metafora umum (rumah, kaca pembesar) boleh.

## Daftar periksa visual per batch
Terbaca 16 px; bobot seimbang; keluarga konsisten; Solid tidak kehilangan detail; mata boneka tidak menutupi simbol.
