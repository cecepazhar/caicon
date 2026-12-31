# CAIcon — STATE

Source of truth: this file + `TASKS.md` + `bukti/`. Resume by reading those three.

## Environment (verified 2026-12-31)
- Repos: `C:/Product/caicon` (branch `dev`, masih privat), `C:/Product/caicon-pro` (privat).
- Tools: git 2.56.1, node 26.13.0, npm 11.20.0, go 1.27.4, templ v0.3.1118, gh cecepazhar.
- Dashboard live: `node dashboard/dashboard.mjs --serve` -> http://127.0.0.1:4747.
- Sub-agent: Hermes delegate_task saja (maks 20 paralel). Tidak ada OpenClaw di host ini.

## Status akhir sesi 2026-12-31 (31 dari 45 task berbukti, 0 tanpa bukti)
Verified: T001, T003-T019, T029, T030, T031, T032, T033, T034, T035, T036, T037, T038, T039, T041, T042.
- Master 50 (batch 1 pilot), validate 50/50, originality 0 identik/mirip vs 2.540 Lucide.
- 10 tema x 7 gaya: 350 varian/ikon bila caicon-pro terpasang (3.500 untuk pilot). Build publik default hanya garis/regular + garis/solid (100 berkas).
- Katalog 2.450 nama, 24 kategori sesuai kuota, 49 batch.
- Paket: @caicon/svelte (Svelte 5, props, aksesibel, tree-shaking terbukti), @caicon/templ (Go+Templ, go test lulus).
- Situs SvelteKit static: katalog virtual, cari ID/EN, filter URL, detail 70 slot, panel pengaturan, salin kode, unduh SVG/PNG/zip. e2e 7/8 -> W4 (.html) sudah diperbaiki (lihat bukti/T037.txt). Perf: 63 sel dirender dari 2.450, LCP ~1,4 dtk pada 4G.
- Pro: API Go+Echo 401/403/200, signed link kedaluwarsa, webhook idempoten (tes stub). Audit publik 5/5 PASS.
- Lisensi: LICENSE MIT (Free), docs/LISENSI-PRO.md (DRAF), docs/HARGA.md.
- Override manual: caicon-pro/overrides/<tema>/<nama>-<gaya>.svg didukung build (T029).

## BLOCKED / menunggu keputusan Cecep
- T002: repo `caicon` masih PRIVAT — butuh izin eksplisit untuk publik.
- T020 GERBANG 1: penilaian 10 tema pilot 50 (approvals.json belum ada, 1 dari 5 batch belum disetujui).
- T021-T028: batch 2-40 (skala 250/500/1000/2000) menunggu GERBANG 1 dan seterusnya.
- T040: pembayaran Mayar sandbox — kunci MAYAR_WEBHOOK_SECRET / GCC_API_KEY tidak ada di env.
- T043 deploy (Cecep deploy sendiri), T044 pembayaran live, T045 GERBANG 6.

## Catatan operasional
- Sebelum build situs untuk publik: `node scripts/audit-public.mjs --clean-dist` lalu `node scripts/build.mjs` lalu `cd site && npm run build`.
- Tes situs bersifat build-aware: build publik = 2 varian per ikon, build penuh (caicon-pro) = 70.

## Pertanyaan untuk Cecep (status/questions.json)
1. Q1: repo `caicon` publikkan sekarang atau tunggu rilis 2.000 ikon? Rekomendasi: tunggu.
2. Q2 (GERBANG 1): setujui 10 tema pilot 50? Rekomendasi: setujui 7 tema; perbaiki isometrik, piksel, boneka dulu.
3. Q3: kunci sandbox Mayar/GCC untuk T040 — sediakan di env, atau tunda.
