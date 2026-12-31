# Rencana Uji v2
Selesai = ada perintah dan output tersimpan di `bukti/<ID>.txt`. Ringkasan agent tidak dihitung.

| Uji | Lulus bila |
|---|---|
| validate | 0 gagal; aturan 03 ditegakkan; contoh SVG rusak ditolak |
| determinisme | dua build, hash sama |
| kelengkapan | jumlah berkas dist = ikon x 70 |
| beda gaya | 7 gaya per tema tidak identik (beda piksel di atas ambang) |
| kemiripan | 0 path identik dengan lucide-static; yang mirip ditinjau manusia |
| paket | proyek contoh Svelte dan Templ build |
| situs | uji e2e W1-W7; ukur waktu muat |
| Pro | tanpa hak 401/403; aset Pro 0 di build publik; webhook ganda tidak menggandakan hak |
| visual | Cecep menyetujui lembar tiap batch (`approvals.json`) |
