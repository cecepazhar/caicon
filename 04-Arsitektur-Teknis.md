# Arsitektur v2
```
caicon (publik)              caicon-pro (privat)
  icons/master  *.svg          generators/ (9 tema)
  icons/meta    *.json         overrides/<tema>/<nama>-<gaya>.svg
  packages/core|svelte|templ   packages/pro
  scripts/  dashboard/         site-pro-api/
  site/
```
## Alur
catalog -> master -> validate -> generate (worker paralel, cache per hash) -> optimize -> package -> manifest -> dashboard.

## Stack
Node 22 + TypeScript; SVGO; Svelte 5/SvelteKit statis; Go + Templ; API Pro kecil (Go + Echo); Dokploy.

## Skala 140.000 varian
- Keluaran `dist/<tema>/<gaya>/<nama>.svg`, tidak di-commit.
- Cache: hash(master + versi generator); hanya yang berubah dibuat ulang.
- Paket dipecah per tema agar ukuran unduhan wajar.
- Manifest dipecah per kategori.
- Efek acak memakai seed dari nama+gaya.

## Kontrak perintah
| Perintah | Hasil |
|---|---|
| `npm run validate` | `build/validate.json` = {"passed":[nama],"failed":{nama:[alasan]}} |
| `npm run build` | `dist/` |
| `npm run sheet -- --batch N` | `review/batch-N.png` |
| `npm run originality` | `build/originality.json` |
| `npm run dashboard` | `dashboard/index.html` |

## API Pro
`GET /v1/pro/download?theme=&style=&names=` : 401 tanpa login, 403 tanpa entitlement, 200 tautan bertanda tangan. `POST /v1/webhook/mayar` diteruskan lewat GCC, idempoten.
