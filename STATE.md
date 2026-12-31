# CAIcon — STATE

Source of truth: this file + `TASKS.md` + `bukti/`. Resume by reading those three.

## Environment (verified 2026-12-31)
- Repos: `C:/Product/caicon` (branch `dev`, publik nanti), `C:/Product/caicon-pro` (privat, branch `main`).
- Tools: git 2.56.1, node 26.13.0, npm 11.20.0, go 1.27.4, templ v0.3.1118, gh (cecepazhar).
- Dashboard live: `node dashboard/dashboard.mjs --serve` -> http://127.0.0.1:4747.
- Telegram helper: scratch/tg.sh (token di Hermes dev .env, tidak di repo).
- Sub-agent: Hermes delegate_task saja (maks 20 paralel). Tidak ada OpenClaw.
- Deviasi: satu checkout, kepemilikan file per agen, orchestrator commit per gelombang (DECISIONS.md D-010).

## Verified (bukti/<ID>.txt ada; 24 task)
- Fondasi: T001, T003, T004, T005, T006, T007, T008, T009, T010, T011
- Pilot 50 + 10 tema x 7 gaya = 3.500 varian: T012, T013, T014, T015, T016, T017, T018, T019
- Paket: T030 (Svelte), T031 (Templ), T032 (tree-shaking Svelte)
- Situs: T033 (katalog, cari, filter, detail awal, build static 56 halaman)
- Pro: T038 (API + signed link), T039 (entitlement via stub GCC)
- QA: QA-1 (fondasi, PASS), QA-2 (hardening validator + gerbang build)

## BLOCKED
- T040 Pembayaran Mayar sandbox: kunci sandbox MAYAR_WEBHOOK_SECRET / GCC_API_KEY tidak ada di environment.
- T020 GERBANG 1: menunggu keputusan Cecep (10 tema pilot 50).
- T021+ (batch 2-40), T022, T024, T026, T028: menunggu GERBANG 1/2 (maks 5 batch belum disetujui, sekarang 1).
- T043 deploy, T044 live payment, T045 GERBANG 6: butuh persetujuan eksplisit Cecep.

## Running (gelombang 4)
- T034-T036 situs (detail 70 varian, panel pengaturan, salin/ekspor/zip)
- T037 e2e + performa
- T041 audit kebocoran aset Pro, T042 lisensi + harga
- T029 override manual
- QA-3 audit gelombang 2

## Pertanyaan untuk Cecep (status/questions.json)
1. Q1: repo `caicon` masih privat - publikkan sekarang atau tunggu rilis 2.000 ikon? Rekomendasi: tunggu.
2. Q2 (GERBANG 1): setujui 10 tema pilot 50 (lihat review/batch-1.png + caicon-pro/review/*.png), atau perbaiki tema tertentu (isometrik/boneka/piksel paling berisiko)?
