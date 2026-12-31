# Tema dan Gaya v2
Contoh: `contoh/tema-x-gaya.png`, `contoh/10-ikon-x-8-tema.png` (nama berkas lama, isinya kini 10 tema). Draf konsep dari script.

| Gaya | Arti dasar (grid 24) |
|---|---|
| Thin | garis 0,9 |
| Light | garis 1,35 |
| Regular | garis 2 |
| Bold | garis 3 |
| Solid | bidang terisi, detail dilubangi |
| Duotone | garis + warna kedua |
| Sharp | sudut tajam, ujung rata |

| Tema | Produksi | Arti gaya khusus | Ukuran min. (perkiraan) |
|---|---|---|---|
| garis | master | tabel di atas | 16 px |
| neon | otomatis | tebal inti + glow | 24 px |
| pensil | otomatis, seed tetap | arsir untuk Solid/Duotone | 32 px |
| krayon | otomatis, seed tetap | tekstur bintik | 32 px |
| kertas | otomatis | potongan kertas berbayang | 32 px |
| piksel | otomatis + override | grid 48 / 32 / 24 | kelipatan grid |
| isometrik | otomatis dari atribut master + override | tebal ekstrusi tetap | 48 px |
| boneka | otomatis dari titik mata master + override | jahitan | 64 px |
| dot-bulat | otomatis, grid 24 | radius titik .24/.34/.44/.50; Solid penuh | 48 px |
| dot-kotak | otomatis, grid 24 | sisi sama dengan diameter di atas x 0,9 | 48 px |

Total 10 x 7 = 70 varian per ikon.

## Temuan draf
- Dot terbaca baik pada ukuran pratinjau; Thin samar dan Sharp hampir sama dengan Regular.
- Boneka: mata menutupi simbol, perlu atribut posisi mata.
- Isometrik otomatis masih terlihat miring, belum bervolume.
- Piksel: lingkaran bergerigi.
