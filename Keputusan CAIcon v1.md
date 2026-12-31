# CAIcon: Keputusan v1 (24 Desember 2026)

> Diganti oleh keputusan D1-D8 di 01-PRD.md v2 (31 Desember 2026). Disimpan sebagai riwayat.

## Tujuan
Satu set ikon untuk semua produk CA, sekaligus dijual (gratis + Pro).

## Keputusan
| Hal | Keputusan |
|---|---|
| Tema | Semua 8: garis, isometrik, kertas, krayon, neon, pensil, piksel, boneka |
| Gaya | Thin, Light, Regular, Bold, Solid, Duotone, Sharp (semua gaya di semua tema = 56 varian) |
| Jumlah ikon v1 | 50 ikon inti (2.800 varian) |
| Gratis | Tema garis, gaya Regular dan Solid |
| Pro | Gaya lain, 7 tema lain, pengaturan detail |
| Pengaturan detail | Warna, ukuran, tebal garis, putar, warna kedua duotone, latar; ekspor SVG dan PNG |
| Target pakai | Web dulu: SVG, web pemilih ikon, paket Svelte (CAUI) dan Templ |
| Harga | Sekali bayar, usulan Rp149.000 (belum diuji ke pasar), termasuk update versi 1; masuk bundle semua produk CA |

## Cara produksi (perkiraan, perlu diuji)
- garis: master.
- neon, pensil, krayon, kertas: sebagian besar efek otomatis dari master, lalu dirapikan.
- isometrik, piksel, boneka: digambar sendiri.

## Urutan kerja yang disarankan
1. Uji 10 ikon di 8 tema.
2. Matriks tema x gaya sudah diputuskan: 56 varian; periksa kombinasi yang nyaris sama.
3. Lengkapi 50 ikon.
4. Web pemilih ikon dan ekspor.
5. Paket Svelte dan Templ, lisensi Pro, halaman jual.

## Usulan 50 ikon inti (belum disetujui)
- Navigasi (10): home, menu, search, arrow-left, arrow-right, arrow-up, arrow-down, chevron-down, close, more
- Aksi (14): plus, minus, edit, trash, save, copy, download, upload, share, refresh, filter, sort, print, link
- Status (8): check, info, warning, error, help, lock, unlock, eye
- Akun dan komunikasi (8): user, users, login, logout, bell, mail, chat, phone
- Data dan bisnis (10): file, folder, image, calendar, clock, chart, cart, wallet, receipt, settings

## Belum diputuskan
- Lisensi versi gratis (usulan: MIT, sejalan dengan core open-core) dan isi lisensi Pro (usulan: tidak boleh disebar ulang).
- Ikon khas Indonesia: daftar dan jadwal.
- Jadwal rilis.
- Logo merek pihak lain tidak dimasukkan sebagai barang jualan.
