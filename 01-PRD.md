# PRD CAIcon v2.0
31 Desember 2026. Status: DRAF untuk disetujui. Menggantikan PRD v1.

## 1. Ringkasan
CAIcon adalah set ikon buatan sendiri: 2.000+ ikon, 10 tema, 7 gaya (70 varian per ikon, 140.000+ varian), dengan situs pencarian dan pengaturan, paket Svelte dan Templ. Dipakai semua produk CA dan dijual (Free + Pro).

## 2. Keputusan yang mengikat
| ID | Keputusan |
|---|---|
| D1 | Semua ikon digambar sendiri; tidak menyalin set lain |
| D2 | Kerapian gambar dan fitur setara pola Lucide |
| D3 | 10 tema: garis, neon, pensil, krayon, kertas, piksel, isometrik, boneka, dot-bulat, dot-kotak |
| D4 | 7 gaya di semua tema: Thin, Light, Regular, Bold, Solid, Duotone, Sharp |
| D5 | Rilis publik sekaligus dengan 2.000+ ikon; produksi internal per batch |
| D6 | Master digambar AI agent; Cecep menyetujui lembar contoh tiap batch |
| D7 | Free: tema garis Regular dan Solid, semua ikon. Pro: sisanya, sekali bayar sekitar Rp299.000 (belum diuji pasar), masuk bundle CA |
| D8 | Web dulu; dashboard progres HTML lokal |

## 3. Masalah dan tujuan
Ikon produk CA tidak seragam dan bergantung pada pihak lain.
Tujuan: (1) satu identitas ikon untuk semua produk CA; (2) produk digital yang bisa dijual.
Ukuran keberhasilan (usulan): 2 produk CA memakai dalam 1 bulan setelah rilis; penjualan 90 hari dicatat.

## 4. Bukan tujuan v1
Editor geser titik, icon font, WinUI/XAML, TUI Rust, logo merek, animasi, unggahan pengguna.

## 5. Pengguna dan skenario
| Pengguna | Skenario |
|---|---|
| Cecep dan agent | Memasang paket di produk CA dengan satu impor |
| Developer web | Cari "keranjang", pilih gaya, salin SVG atau kode |
| Pembuat konten | Pilih tema neon atau dot, atur warna, unduh PNG |
| Pembeli Pro | Bayar, masuk, unduh semua varian |

## 6. Kebutuhan fungsional
Kriteria terima harus dibuktikan dengan perintah dan output.

### 6.1 Katalog
| ID | Kebutuhan | Kriteria terima |
|---|---|---|
| K1 | 2.000+ ikon dengan nama unik kebab-case Inggris | validasi: 0 nama ganda |
| K2 | Kategori dan kuota (12-Katalog-2000.md) | jumlah per kategori memenuhi kuota |
| K3 | Kata kunci Indonesia dan Inggris, minimal 2 per bahasa | validasi metadata lolos |
| K4 | Alias untuk nama lama | impor alias tetap jalan |

### 6.2 Situs
| ID | Kebutuhan | Kriteria terima |
|---|---|---|
| W1 | Pencarian nama, alias, kata kunci | "rumah" menemukan home |
| W2 | Filter kategori, pilih tema dan gaya | URL menyimpan pilihan |
| W3 | Grid 2.000 ikon tetap lancar | daftar divirtualisasi; target muat awal di bawah 3 detik pada 4G |
| W4 | Halaman detail: semua varian, nama, kata kunci, kode | 70 pratinjau tampil |
| W5 | Pengaturan: warna, ukuran, tebal garis (garis, neon), garis tidak ikut membesar, putar, balik, warna kedua, latar, ukuran titik (dot) | pratinjau sama dengan hasil ekspor |
| W6 | Salin SVG, Svelte, Templ; unduh SVG dan PNG 64-512 | hasil unduhan dibuka dan diperiksa |
| W7 | Unduh banyak ikon terpilih (zip) | zip berisi sesuai pilihan |
| W8 | Halaman harga, lisensi, pasang, changelog | tautan tidak rusak |

### 6.3 Paket
| ID | Kebutuhan | Kriteria terima |
|---|---|---|
| P1 | Svelte 5, impor per ikon | build contoh hanya memuat ikon yang diimpor |
| P2 | Modul Go Templ | `go test ./...` lolos; binari tidak memuat tema yang tidak diimpor |
| P3 | Props: size, color, weight, strokeWidth, label | uji otomatis |
| P4 | Aksesibel: aria-hidden bawaan, label opsional | uji otomatis |

### 6.4 Pro
| ID | Kebutuhan | Kriteria terima |
|---|---|---|
| L1 | Bayar lewat Mayar via GCC | transaksi sandbox sampai akses terbuka |
| L2 | Hak akses dari entitlement GCC | tanpa hak ditolak 401/403 |
| L3 | Unduhan tautan bertanda tangan, kedaluwarsa | tautan lama ditolak |
| L4 | Aset Pro tidak ada di build publik | pindai hasil build: 0 berkas |

Pratinjau Pro di situs publik berupa raster kecil, bukan SVG asli.

## 7. Non-fungsional
- Hasil build deterministik (dua build, hash sama).
- Anggaran ukuran per SVG (usulan, dikunci setelah pilot): garis 1,5 KB; dot 12 KB; neon, kertas, isometrik, boneka 6 KB; pensil, krayon 15 KB; piksel 6 KB.
- Git hanya menyimpan master, metadata, dan override. Varian dihasilkan saat build.
- Build bertahap: hanya ikon yang berubah dibuat ulang.

## 8. Risiko
| ID | Risiko | Penanganan |
|---|---|---|
| R1 | Isometrik, boneka, piksel otomatis terlihat murahan. Menggambar manual 2.000 ikon x 3 tema tidak realistis | Pilot 50 menentukan; bila gagal, Cecep memilih: perbaiki generator, tunda tema, atau tambah desainer |
| R2 | Rilis langsung 2.000: lama tanpa pemasukan, kesalahan terlambat ketahuan | Gerbang internal 50, 250, 500, 1.000, 2.000; produk CA memakai build internal sejak 250 |
| R3 | Kualitas agent turun di batch besar | Batch 50, validasi otomatis, persetujuan visual |
| R4 | Gambar mirip set lain | Aturan agent + uji kemiripan path |
| R5 | Situs berat | Virtualisasi, sprite per halaman, muat saat perlu |
| R6 | Gaya nyaris sama (Sharp vs Regular) | Uji beda piksel antar gaya |

## 9. Di luar keputusan (perlu jawaban nanti)
Refund, lisensi tim, cara distribusi paket Pro, domain situs, lisensi Free (usulan MIT).
