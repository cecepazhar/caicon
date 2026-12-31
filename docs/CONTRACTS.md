# CAIcon Contracts (source of truth for scripts)

All scripts are Node ESM (Node >= 22), run from repo root `C:/Product/caicon`.
No external network at build time except npm install.

## Master SVG — `icons/master/<name>.svg`

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" data-eye="12,11">
  <path data-role="body" d="M3 11 12 3l9 8h-2v10H5V11z"/>
  <path data-role="detail" d="M9.5 21v-6h5v6"/>
</svg>
```

Rules enforced by `npm run validate` (see 03-Spesifikasi-Desain.md):
- root is `<svg>`, `viewBox="0 0 24 24"`, `fill="none"`, `stroke="currentColor"`, `stroke-width="2"`,
  `stroke-linecap="round"`, `stroke-linejoin="round"`, `data-eye="x,y"` (two numbers, 2..22).
- allowed elements: `path`, `circle`, `rect`, `line`, `ellipse`, `title`. No `g`, no `defs`, no gradients,
  no `text`, `script`, `image`, `use`, `mask`, `clipPath`, `filter`, `style`.
- forbidden attributes anywhere: `transform`, `style`, `id`, `class`, `fill` (child elements), `stroke` (child elements),
  `stroke-width` (child elements), `opacity`, `filter`.
- `fill="none"` allowed on children (ignored). `fill-rule`/`clip-rule` allowed.
- at least 1 element, at most 12 shape elements (`path|circle|rect|line|ellipse`).
- at least one shape with `data-role="body"`; `data-role` may be `body` or `detail` only.
- all coordinates inside safe area [2,22] (x and y).
- coordinate precision: any number in geometry attributes has <= 3 decimals; straight-line coordinates
  (M/L/H/V/T endpoints, circle cx/cy/r, rect x/y/width/height, line x1/y1/x2/y2, ellipse) must be multiples of 0.5;
  curve control points and arc radii may use up to 3 decimals.
- no other root attributes except: xmlns, viewBox, fill, stroke, stroke-width, stroke-linecap, stroke-linejoin, data-eye, width, height, class.

Approximation note (logged in DECISIONS.md): the "minimal 2 px spacing between lines" rule is checked manually in QA
(see 03 checklist), not by the validator.

## Metadata — `icons/meta/<name>.json`

```json
{"name":"home","category":"navigation","keywords":{"id":["rumah","beranda"],"en":["house","main"]},"aliases":[],"batch":1}
```

- `name` === file base name, kebab-case `^[a-z0-9]+(-[a-z0-9]+)*$`.
- `category` ∈ the 24 categories of 12-Katalog-2000.md.
- `keywords.id` and `keywords.en`: each >= 2 unique non-empty strings.
- `aliases`: array of strings (may be empty).
- `batch`: positive integer.
- every master has a meta file and every meta has a master (validate fails on orphans of either kind).

## Command contracts (04-Arsitektur-Teknis.md)

| Command | Output | Notes |
|---|---|---|
| `npm run validate` | `build/validate.json` = `{"passed":[name],"failed":{name:[reason]}}` | exit 1 if any failed |
| `npm run build` | `dist/<theme>/<style>/<name>.svg` | `--theme <t> --style <s> --names a,b` filters; default: all icons found, free themes only unless pro generators present |
| `npm run sheet -- --batch N` | `review/batch-N.png` | masters of batch `N` in a labelled grid; `--themes` adds `review/batch-N-themes.png` |
| `npm run originality` | `build/originality.json` = `{"checked":N,"identical":[...],"suspect":[...]}` | reads `lucide-static` from node_modules; never writes lucide paths to the repo |
| `npm run dashboard` | `dashboard/index.html` (+ stdout summary line) | reads `status/*.json`, `bukti/`, `icons/`, `dist/`, `review/` |
| `npm test` | `node --test tests/` | Node built-in test runner |

## Themes and styles

themes: `garis neon pensil krayon kertas piksel isometrik boneka dot-bulat dot-kotak`
styles: `thin light regular bold solid duotone sharp`

Free theme in the public build: `garis` with `regular` and `solid` only. All other themes/styles are Pro and their
generators live in the private repo `C:/Product/caicon-pro` (see `docs/PRO.md`).

## Override

Variant generator output that fails QA can be replaced by `caicon-pro/overrides/<theme>/<name>-<style>.svg`
(resolved from `CAICON_PRO_DIR`, default `../caicon-pro`). When present it is copied verbatim to
`dist/<theme>/<style>/<name>.svg` (stderr: `override dipakai: <path>`) and must be non-empty with `<svg` and
`viewBox="0 0 24 24"`; otherwise that variant fails. The cache key hashes the override content, so edits rebuild.
Overrides stay in `caicon-pro`; the public build only reads them into git-ignored `dist/`.
