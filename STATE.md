# CAIcon — STATE

Source of truth: this file + `TASKS.md` + `bukti/`. Resume by reading those three.

## Environment (verified 2026-12-31)
- Repos: `C:/Product/caicon` (branch `dev`, **publik** sejak 2026-12-31), `C:/Product/caicon-pro` (privat).
- Tools: git 2.56.1, node 26.13.0, npm 11.20.0, go 1.27.4, templ v0.3.1118, gh cecepazhar, pnpm 10.34.
- Dashboard live: `node dashboard/dashboard.mjs --serve` -> http://127.0.0.1:4747.
- Sub-agent: Hermes delegate_task (maks 20 paralel). Semua 2.450 master digambar 54 sub-agent dalam 4 gelombang.

## Status akhir (41/45 task berbukti)
- **2.450 master** (49 batch x 50), validate 2.450/2.450, originality 0 identik (10 suspect kotak/panel generik, ditinjau), audit-consistency 0 duplikat, 0 kuota terlampaui, 24 kategori.
- **171.500 varian** penuh (2.450 x 10 tema x 7 gaya) terverifikasi di dist (717 MB, tidak di-commit). Build publik default = garis/regular + garis/solid = 4.900 berkas.
- Katalog dikunci: `catalog/LOCK.json` (sha256 names.json, 2.450 nama, 49 batch).
- Paket: @caicon/svelte 2.450 komponen (5/5 tes), @caicon/templ 2.450 komponen garis (`go test -count=1` lulus), CAUI memakai @caicon/svelte (CaIcon, 7/7 tes CAUI).
- Situs SvelteKit: 2.450 halaman detail + katalog, tes situs lulus (build-aware), e2e 7/8 -> W4 diperbaiki.
- Pro: API Go+Echo 401/403/200 + signed link + webhook idempoten (tes stub); T040 BLOCKED (kunci sandbox).
- Tema diperbaiki: isometrik (kualitas 2->6), piksel (6->8.5, grid 24 seragam), boneka (4->6.5, mata kecil).
- Deploy: Dockerfile, docker-compose.example.yml, DEPLOY.md, backup.sh, nginx example (docker build BLOCKED: docker tidak ada di host).
- Lisensi: LICENSE MIT, docs/LISENSI-PRO.md (draf), docs/HARGA.md. Audit publik 5/5 bersih.

## Tersisa (semua butuh Cecep)
- T040 Pembayaran Mayar sandbox: BLOCKED, kunci `MAYAR_WEBHOOK_SECRET`, `GCC_API_KEY`, `GCC_BASE_URL` tidak ada di env.
- T043 Deploy: artefak siap, eksekusi oleh Cecep (Dokploy).
- T044 Pembayaran live 1 transaksi.
- T045 GERBANG 6: persetujuan rilis.

## Catatan operasional
- Sebelum commit/publik: `node scripts/audit-public.mjs --clean-dist` -> `node scripts/build.mjs --force` -> `cd site && npm run build`.
- Build lengkap 10 tema: `node scripts/build.mjs --theme garis,neon,pensil,krayon,kertas,piksel,isometrik,boneka,dot-bulat,dot-kotak --style thin,light,regular,bold,solid,duotone,sharp` (jangan lupa `--style`, kalau tidak hanya regular+solid).
- Setelah mengubah packages/svelte: `npm run build` di packages/svelte lalu `pnpm install --prefer-offline` di C:/Product/caui (salinan file: dep).
- Setelah mengubah master: `node scripts/meta-from-catalog.mjs`.
