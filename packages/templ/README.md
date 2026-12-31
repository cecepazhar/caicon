# @caicon/templ

Komponen [Templ](https://templ.guide) untuk CAIcon tema **garis** (Go 1.22+).
Satu berkas `.templ` dan satu fungsi Go per ikon, di subpaket tema `garis`, sehingga
linker Go membuang ikon yang tidak diimpor (tree-shaking nyata).

Tema Pro (neon, pensil, krayon, kertas, piksel, isometrik, boneka, dot-bulat, dot-kotak)
ada di repo privat `caicon-pro/packages/templ` dan tidak ikut modul ini.

## Pasang

```bash
go get github.com/cecepazhar/caicon/packages/templ
templ generate   # sekali di modul Anda bila komponen dipakai lewat file .templ
```

Repo ini adalah modul tersendiri (`packages/templ/go.mod`):

```bash
cd packages/templ
go run ./cmd/caicon-templ-gen -root ../.. -out garis   # icons/master + icons/meta -> garis/*.templ
templ generate                                          # garis/*.templ -> garis/*_templ.go
go test ./...
```

## Pakai

```go
import (
    caicon "github.com/cecepazhar/caicon/packages/templ"
    "github.com/cecepazhar/caicon/packages/templ/garis"
)

// Di handler Go:
comp := garis.Home(caicon.Props{Size: 32, Color: "#0ea5e9", Weight: "bold", Label: "Beranda"})
comp.Render(ctx, w)
```

Di file `.templ`:

```templ
@garis.Home(caicon.Props{Size: 32, Color: "#0ea5e9", Label: "Beranda"})
@garis.Bell(caicon.Props{Weight: "bold", Label: "Notifikasi"})
```

## Props (P3)

| Field | Bawaan | Keterangan |
|---|---|---|
| `Size int` | `24` | lebar & tinggi (px); `0` -> 24 |
| `Color string` | `currentColor` | warna stroke/isi; `""` -> currentColor |
| `Weight string` | `regular` | `thin` `light` `regular` `bold` `solid` `duotone` `sharp`; `""` -> regular |
| `StrokeWidth string` | — | menimpa tebal garis hasil `Weight` (mis. `"1.5"`) |
| `Label string` | — | nama aksesibel opsional (P4) |

Pemetaan `Weight` tema garis:

| Weight | Efek |
|---|---|
| `thin` | `stroke-width="0.9"` |
| `light` | `stroke-width="1.35"` |
| `regular` | `stroke-width="2"` |
| `bold` | `stroke-width="3"` |
| `sharp` | `stroke-width="2"`, `stroke-linecap="butt"`, `stroke-linejoin="miter"` |
| `solid` | `fill=<Color>`, `stroke="none"`, detail dilubangi lewat `<mask>` ber-id unik |
| `duotone` | stroke normal + bentuk `data-role="body"` diisi `var(--ca-accent, <Color>)` dengan `fill-opacity="0.25"` |

## Aksesibilitas (P4)

- Tanpa `Label`: `aria-hidden="true"` (ikon dekoratif), tanpa `role`, `<title>`, `aria-label`.
- Dengan `Label`: `aria-hidden` dilepas, diganti `role="img"`, `aria-label="<Label>"`,
  dan `<title><Label></title>`.

## Struktur

```
packages/templ/
  go.mod                 module github.com/cecepazhar/caicon/packages/templ
  props.go               package caicon: Props, Resolved, Resolve (P3/P4)
  props_test.go          uji aturan props
  treeshake_test.go      uji P2: binari cmd/demo tidak memuat ikon lain
  internal/gen/gen.go    generator master+meta -> .templ
  cmd/caicon-templ-gen/  CLI generator
  cmd/demo/              contoh: hanya garis.Home + garis.Bell
  garis/                 hasil generate: <nama>.templ, <nama>_templ.go, doc.go, names_test.go
```

## Tree-shaking (P2)

`cmd/demo` hanya mengimpor `garis.Home` dan `garis.Bell`. Bukti di `bukti/T031.txt`:
`go tool nm` hanya memuat simbol kedua ikon itu, binari hanya memuat string
`data-icon="home"` dan `data-icon="bell"`, dan tag bentuk 48 ikon lain tidak ada.

## Lisensi

MIT (sama dengan repo CAIcon).
