# Analisa Lucide (ikon dan font)
31 Desember 2026. Diukur dari paket npm `lucide-static` 1.97.0. Situs: https://lucide.dev/

## Angka terukur
| Hal | Hasil |
|---|---|
| Ikon (entri tags.json) | 2.215 |
| Berkas SVG | 2.540 (selisihnya kemungkinan nama alias) |
| Ukuran SVG | rata-rata 484 byte, terbesar 1.112 byte |
| Gaya | satu: garis, stroke-width 2 di semua 2.540 berkas, ujung bulat, grid 24 |
| Font woff2 / ttf | 340 KB / 1.084 KB |
| Font CSS | 126 KB (19 KB gzip) |
| Font dipangkas ke 50 ikon (woff2) | 8,5 KB |
| Variable font | tidak (tanpa tabel fvar) |
| 50 nama padanan daftar CAIcon | semuanya ada |
| Ikon github, facebook | tidak ada berkas SVG |
| mosque, motorbike / rupiah | ada / tidak ada |

## Kelebihan
- Konsisten, ringan, mudah dipangkas per ikon.
- Master berbasis stroke: warna, ukuran, tebal garis bisa diatur di SVG.
- Banyak paket framework, ada kata kunci pencarian.

## Kekurangan
- Tidak ada Solid, Duotone, Sharp, atau tema.
- Di icon font, garis sudah menjadi bentuk glyph, jadi tebal garis tidak bisa diatur.
- Tidak ada logo merek (kebijakan resmi).

## Lisensi
ISC; sekitar 290 ikon turunan Feather berlisensi MIT. Keduanya membolehkan ubah dan jual, dengan syarat pemberitahuan hak cipta dan lisensi disertakan. Bukan nasihat hukum.

## Untuk CAIcon
Ambil: grid 24 / garis 2 (sudah ada di 03), kata kunci per ikon, opsi garis tidak ikut membesar, impor per ikon.
Jangan bersaing di: jumlah ikon dan paket framework.
Pembeda CAIcon: 8 tema, 7 gaya, paket Templ, kata kunci Indonesia.

## Keputusan terbuka: memakai Lucide sebagai dasar tema garis?
| Pilihan | Untung | Rugi |
|---|---|---|
| Gambar sendiri (spesifikasi saat ini) | asli, identitas sendiri | paling lama |
| Turunan Lucide | 50 master tersedia | tidak bisa diklaim asli, tampilan mirip, nilai Pro turun |
| Lucide untuk produk internal dulu, CAIcon digambar bertahap | produk seragam sekarang | ada masa migrasi |
