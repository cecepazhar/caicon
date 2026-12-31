# CAIcon — DECISIONS (reversible technical decisions taken by the orchestrator)

## 2026-12-31

- **D-001 Repos created private first.** `cecepazhar/caicon` and `cecepazhar/caicon-pro` both created private via
  `gh repo create --private`. Making `caicon` public is a visual/release gate reserved for Cecep (queued as question Q1).
  T002 stays open on the "public" half only.
- **D-002 Notes vault not pulled.** `git fetch origin` in `C:/Notes/notes` shows 0 commits behind origin/main; local is
  ahead 8 commits with 136 uncommitted changes. Pulling would risk Cecep's working tree, so docs were read from the local
  vault (identical to origin) and copied into `CODE/docs` at T002.
- **D-003 Master root attributes.** Required explicitly: `xmlns`, `viewBox="0 0 24 24"`, `fill="none"`,
  `stroke="currentColor"`, `stroke-width="2"`, `stroke-linecap="round"`, `stroke-linejoin="round"`, `data-eye="x,y"`.
  03-Spesifikasi sketches a shorter root; we keep the same visual result but make round caps/joins explicit so
  generators never depend on SVG defaults.
- **D-004 "Minimal 2 px jarak antar garis" is not machine-checked.** Measuring geometric clearance between arbitrary
  Bézier paths is out of scope for a validator; it stays on the manual QA checklist in 03. Logged so the gate is explicit.
- **D-005 Public build surface.** `caicon` ships masters + meta + core + garis generator + svelte/templ packages (free).
  The 9 non-garis generators, overrides, pro packages and the Pro API live in `caicon-pro`. `npm run build` in `caicon`
  builds free themes (`garis/regular`, `garis/solid`) by default; passing `--theme`/`--style` for a Pro variant requires
  the private generators directory to be present, otherwise the script exits with a clear message.
- **D-006 Pilot-50 categories.** Assigned per 12-Katalog-2000.md quotas: navigation (home, menu, search, close, more),
  arrows (arrow-left/right/up/down, chevron-down), actions (plus, minus, edit, trash, save, copy, download, upload,
  share, refresh, filter, sort, print, link), status-security (check, info, warning, error, help, lock, unlock, eye),
  account-people (user, users, login, logout), communication (bell, mail, chat, phone), files-folders (file, folder,
  image), time-calendar (calendar, clock), data-chart (chart), business-commerce (cart, receipt), finance (wallet),
  shapes-symbols (settings).
- **D-007 Batch numbering.** Batch 1 = the 50 pilot icons of 07-Daftar-Ikon.csv. Batches 2..49 = sequential chunks of 50
  from the approved catalog order (T009).
- **D-008 `status/`, `review/`, `build/`, `dist/`, `node_modules/` are git-ignored** (per 13-Prompt live-status section: status/).
- **D-009 Script runtime.** Node ESM only, zero build step; PNG rendering by `@resvg/resvg-js`; tests by `node --test`.
