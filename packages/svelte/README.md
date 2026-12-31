# @caicon/svelte

Ikon CAIcon tema **garis** untuk Svelte 5 (runes). Satu berkas per ikon, ekspor per ikon, tree-shakeable.

## Pakai

```svelte
<script>
  import { Home, Bell } from '@caicon/svelte';
</script>

<Home />
<Bell size={32} color="#0ea5e9" weight="bold" label="Notifikasi" />
```

Atau lewat jalur tema: `import { Home } from '@caicon/svelte/garis';`

## Props

| Prop | Bawaan | Keterangan |
|---|---|---|
| `size` | `24` | lebar & tinggi (px) |
| `color` | `currentColor` | warna stroke/isi |
| `weight` | `regular` | `thin` `light` `regular` `bold` `solid` `duotone` `sharp` |
| `strokeWidth` | — | override tebal garis (menang atas `weight`) |
| `label` | — | bila diisi: `role="img"`, `<title>`, `aria-label`; tanpa label `aria-hidden="true"` |

Atribut lain (mis. `class`, `style`) diteruskan ke `<svg>`.

## Bangun ulang

```bash
npm run build   # membaca icons/master/*.svg + icons/meta/*.json di root repo
npm test        # node --test (props, aksesibilitas, kompilasi 50 ikon)
```
