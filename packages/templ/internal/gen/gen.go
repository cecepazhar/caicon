// Package gen adalah generator paket Templ CAIcon tema garis.
//
// Sumber: icons/master/<nama>.svg (geometri) + icons/meta/<nama>.json (kategori).
// Keluaran: <out>/<nama>.templ (satu komponen per ikon), <out>/doc.go, dan
// <out>/names_test.go (daftar nama untuk uji). Setelah itu jalankan `templ generate`
// di root modul untuk membentuk <nama>_templ.go.
package gen

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"unicode"
)

// Config mengatur lokasi generator.
type Config struct {
	// Root adalah akar repo (berisi icons/master dan icons/meta).
	Root string
	// Out adalah direktori subpaket tema, mis. packages/templ/garis.
	Out string
	// Pkg adalah nama paket Go di direktori Out.
	Pkg string
}

// Summary merangkum hasil generate.
type Summary struct {
	Theme string   `json:"theme"`
	Icons int      `json:"icons"`
	Out   string   `json:"out"`
	Names []string `json:"names"`
}

type shape struct {
	tag   string
	role  string
	attrs [][2]string
}

type icon struct {
	name     string
	comp     string
	category string
	shapes   []shape
}

var shapeRe = regexp.MustCompile(`<(path|circle|rect|line|ellipse)\b([^>]*?)/?>`)
var attrRe = regexp.MustCompile(`([a-zA-Z_][\w:-]*)="([^"]*)"`)

// Generate membaca master + meta dan menulis berkas .templ ke cfg.Out.
func Generate(cfg Config) (Summary, error) {
	if cfg.Root == "" {
		return Summary{}, fmt.Errorf("root kosong")
	}
	if cfg.Out == "" {
		return Summary{}, fmt.Errorf("out kosong")
	}
	if cfg.Pkg == "" {
		cfg.Pkg = "garis"
	}
	masterDir := filepath.Join(cfg.Root, "icons", "master")
	metaDir := filepath.Join(cfg.Root, "icons", "meta")

	svgs, err := listByExt(masterDir, ".svg")
	if err != nil {
		return Summary{}, err
	}
	metas, err := listByExt(metaDir, ".json")
	if err != nil {
		return Summary{}, err
	}
	metaSet := map[string]bool{}
	for _, m := range metas {
		metaSet[m] = true
	}
	for _, n := range svgs {
		if !metaSet[n] {
			return Summary{}, fmt.Errorf("master tanpa meta: %s", n)
		}
	}
	svgSet := map[string]bool{}
	for _, n := range svgs {
		svgSet[n] = true
	}
	for _, n := range metas {
		if !svgSet[n] {
			return Summary{}, fmt.Errorf("meta tanpa master: %s", n)
		}
	}
	if len(svgs) == 0 {
		return Summary{}, fmt.Errorf("tidak ada master di %s", masterDir)
	}

	icons := make([]icon, 0, len(svgs))
	for _, name := range svgs {
		metaBytes, err := os.ReadFile(filepath.Join(metaDir, name+".json"))
		if err != nil {
			return Summary{}, err
		}
		var meta struct {
			Name     string `json:"name"`
			Category string `json:"category"`
		}
		if err := json.Unmarshal(metaBytes, &meta); err != nil {
			return Summary{}, fmt.Errorf("%s: meta tidak valid: %w", name, err)
		}
		if meta.Name != name {
			return Summary{}, fmt.Errorf("%s: meta.name tidak cocok (%s)", name, meta.Name)
		}
		if meta.Category == "" {
			return Summary{}, fmt.Errorf("%s: meta.category kosong", name)
		}
		svgBytes, err := os.ReadFile(filepath.Join(masterDir, name+".svg"))
		if err != nil {
			return Summary{}, err
		}
		shapes, err := parseShapes(string(svgBytes))
		if err != nil {
			return Summary{}, fmt.Errorf("%s: %w", name, err)
		}
		icons = append(icons, icon{
			name:     name,
			comp:     exportedName(name),
			category: meta.Category,
			shapes:   shapes,
		})
	}

	if err := os.MkdirAll(cfg.Out, 0o755); err != nil {
		return Summary{}, err
	}

	// Hapus .templ/_templ.go usang yang tidak lagi punya master.
	keep := map[string]bool{}
	comps := make([]string, 0, len(icons))
	for _, ic := range icons {
		keep[ic.name+".templ"] = true
		keep[ic.name+"_templ.go"] = true
		comps = append(comps, ic.comp)
	}
	entries, err := os.ReadDir(cfg.Out)
	if err != nil {
		return Summary{}, err
	}
	for _, e := range entries {
		n := e.Name()
		if (strings.HasSuffix(n, ".templ") || strings.HasSuffix(n, "_templ.go")) && !keep[n] {
			if err := os.Remove(filepath.Join(cfg.Out, n)); err != nil {
				return Summary{}, err
			}
		}
	}

	for _, ic := range icons {
		src := renderTempl(cfg.Pkg, ic)
		dst := filepath.Join(cfg.Out, ic.name+".templ")
		if err := os.WriteFile(dst, []byte(src), 0o644); err != nil {
			return Summary{}, err
		}
	}

	if err := os.WriteFile(filepath.Join(cfg.Out, "doc.go"), []byte(renderDoc(cfg.Pkg, icons)), 0o644); err != nil {
		return Summary{}, err
	}
	if err := os.WriteFile(filepath.Join(cfg.Out, "names_test.go"), []byte(renderNamesTest(cfg.Pkg, icons)), 0o644); err != nil {
		return Summary{}, err
	}

	return Summary{Theme: cfg.Pkg, Icons: len(icons), Out: filepath.ToSlash(cfg.Out), Names: comps}, nil
}

func listByExt(dir, ext string) ([]string, error) {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil, fmt.Errorf("direktori tidak ditemukan: %s: %w", dir, err)
	}
	var names []string
	for _, e := range entries {
		if !e.IsDir() && strings.HasSuffix(e.Name(), ext) {
			names = append(names, strings.TrimSuffix(e.Name(), ext))
		}
	}
	sort.Strings(names)
	return names, nil
}

// exportedName mengubah "arrow-down" menjadi "ArrowDown".
func exportedName(name string) string {
	var b strings.Builder
	for _, part := range strings.Split(name, "-") {
		if part == "" {
			continue
		}
		rs := []rune(part)
		rs[0] = unicode.ToUpper(rs[0])
		b.WriteString(string(rs))
	}
	return b.String()
}

func parseShapes(svg string) ([]shape, error) {
	if !strings.HasPrefix(strings.TrimSpace(svg), "<svg") {
		return nil, fmt.Errorf("root bukan <svg>")
	}
	matches := shapeRe.FindAllStringSubmatch(svg, -1)
	if len(matches) == 0 {
		return nil, fmt.Errorf("tidak ada elemen bentuk")
	}
	var shapes []shape
	hasBody := false
	for _, m := range matches {
		sh := shape{tag: m[1]}
		for _, a := range attrRe.FindAllStringSubmatch(m[2], -1) {
			key, val := a[1], a[2]
			if key == "data-eye" {
				continue // metadata internal, tidak ikut render
			}
			if key == "data-role" {
				sh.role = val
			}
			if key == "fill" && val == "none" {
				continue // fill child diabaikan (lihat CONTRACTS.md)
			}
			sh.attrs = append(sh.attrs, [2]string{key, val})
		}
		if sh.role == "body" {
			hasBody = true
		}
		shapes = append(shapes, sh)
	}
	if !hasBody {
		return nil, fmt.Errorf("tidak ada data-role=\"body\"")
	}
	return shapes, nil
}

func renderTempl(pkg string, ic icon) string {
	var bodies, details []shape
	for _, s := range ic.shapes {
		if s.role == "detail" {
			details = append(details, s)
		} else {
			bodies = append(bodies, s)
		}
	}
	fillShapes := bodies
	if len(fillShapes) == 0 {
		fillShapes = ic.shapes
	}

	var b strings.Builder
	b.WriteString("// Code generated by packages/templ/cmd/caicon-templ-gen from icons/master/" + ic.name + ".svg (kategori: " + ic.category + "). DO NOT EDIT.\n\n")
	b.WriteString("package " + pkg + "\n\n")
	b.WriteString("import caicon \"github.com/cecepazhar/caicon/packages/templ\"\n\n")
	b.WriteString("// " + ic.comp + " merender ikon CAIcon \"" + ic.name + "\" (kategori: " + ic.category + "), tema garis.\n")
	b.WriteString("// Bawaan: Size 24, Color currentColor, Weight regular, aria-hidden=\"true\".\n")
	b.WriteString("templ " + ic.comp + "(props caicon.Props) {\n")
	b.WriteString("\t{{ r := caicon.Resolve(props) }}\n")
	b.WriteString("\t<svg\n")
	b.WriteString("\t\txmlns=\"http://www.w3.org/2000/svg\"\n")
	b.WriteString("\t\tviewBox=\"0 0 24 24\"\n")
	b.WriteString("\t\tdata-icon=\"" + ic.name + "\"\n")
	b.WriteString("\t\twidth={ r.SizeText }\n")
	b.WriteString("\t\theight={ r.SizeText }\n")
	b.WriteString("\t\tfill={ r.Fill }\n")
	b.WriteString("\t\tstroke={ r.Stroke }\n")
	b.WriteString("\t\tif r.StrokeWidth != \"\" {\n")
	b.WriteString("\t\t\tstroke-width={ r.StrokeWidth }\n")
	b.WriteString("\t\t\tstroke-linecap={ r.Linecap }\n")
	b.WriteString("\t\t\tstroke-linejoin={ r.Linejoin }\n")
	b.WriteString("\t\t}\n")
	b.WriteString("\t\tif r.Label != \"\" {\n")
	b.WriteString("\t\t\trole=\"img\"\n")
	b.WriteString("\t\t\taria-label={ r.Label }\n")
	b.WriteString("\t\t}\n")
	b.WriteString("\t\tif r.Hidden {\n")
	b.WriteString("\t\t\taria-hidden=\"true\"\n")
	b.WriteString("\t\t}\n")
	b.WriteString("\t>\n")
	b.WriteString("\t\tif r.Label != \"\" {\n")
	b.WriteString("\t\t\t<title>{ r.Label }</title>\n")
	b.WriteString("\t\t}\n")
	b.WriteString("\t\tif r.Solid {\n")
	b.WriteString("\t\t\t<defs>\n")
	b.WriteString("\t\t\t\t<mask id={ r.MaskID } maskUnits=\"userSpaceOnUse\" x=\"0\" y=\"0\" width=\"24\" height=\"24\">\n")
	b.WriteString("\t\t\t\t\t<g fill=\"#ffffff\" stroke=\"none\">\n")
	for _, s := range fillShapes {
		b.WriteString("\t\t\t\t\t\t" + tagOpen(s, "") + "\n")
	}
	b.WriteString("\t\t\t\t\t</g>\n")
	if len(details) > 0 {
		b.WriteString("\t\t\t\t\t<g fill=\"#000000\" stroke=\"#000000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n")
		for _, s := range details {
			b.WriteString("\t\t\t\t\t\t" + tagOpen(s, "") + "\n")
		}
		b.WriteString("\t\t\t\t\t</g>\n")
	}
	b.WriteString("\t\t\t\t</mask>\n")
	b.WriteString("\t\t\t</defs>\n")
	b.WriteString("\t\t\t<g mask={ r.MaskURL }>\n")
	for _, s := range fillShapes {
		b.WriteString("\t\t\t\t" + tagOpen(s, "") + "\n")
	}
	b.WriteString("\t\t\t</g>\n")
	b.WriteString("\t\t} else {\n")
	for _, s := range ic.shapes {
		if s.role == "detail" {
			b.WriteString("\t\t\t" + tagOpen(s, "") + "\n")
			continue
		}
		b.WriteString("\t\t\t" + tagOpen(s, " if r.Duotone { fill={ r.BodyFill } fill-opacity={ r.BodyOpacity } }") + "\n")
	}
	b.WriteString("\t\t}\n")
	b.WriteString("\t</svg>\n")
	b.WriteString("}\n")
	return b.String()
}

// tagOpen menulis elemen bentuk templ; extra adalah atribut kondisional tambahan.
func tagOpen(s shape, extra string) string {
	var b strings.Builder
	b.WriteString("<" + s.tag)
	for _, a := range s.attrs {
		b.WriteString(" " + a[0] + "=\"" + a[1] + "\"")
	}
	b.WriteString(extra)
	b.WriteString("></" + s.tag + ">")
	return b.String()
}

func renderDoc(pkg string, icons []icon) string {
	var b strings.Builder
	b.WriteString("// Code generated by packages/templ/cmd/caicon-templ-gen. DO NOT EDIT.\n\n")
	b.WriteString("// Package " + pkg + " berisi komponen Templ CAIcon tema garis.\n")
	b.WriteString("//\n")
	b.WriteString("// Satu berkas .templ per ikon dan satu fungsi per ikon, sehingga linker Go\n")
	b.WriteString("// membuang ikon yang tidak diimpor (tree-shaking nyata).\n")
	b.WriteString("// Pakai:\n")
	b.WriteString("//\n")
	b.WriteString("//\t@garis.Home(caicon.Props{Size: 32, Color: \"#0ea5e9\", Label: \"Beranda\"})\n")
	b.WriteString("//\n")
	b.WriteString("// Ikon dalam paket ini: " + fmt.Sprint(len(icons)) + ".\n")
	b.WriteString("package " + pkg + "\n")
	return b.String()
}

func renderNamesTest(pkg string, icons []icon) string {
	var b strings.Builder
	b.WriteString("// Code generated by packages/templ/cmd/caicon-templ-gen. DO NOT EDIT.\n\n")
	b.WriteString("package " + pkg + "\n\n")
	b.WriteString("import (\n	\"github.com/a-h/templ\"\n\n	caicon \"github.com/cecepazhar/caicon/packages/templ\"\n)\n\n")
	b.WriteString("// allIcons adalah daftar komponen tema garis (hanya untuk uji, tidak ikut binari).\n")
	b.WriteString("var allIcons = []struct {\n	Name   string\n	Render func(caicon.Props) templ.Component\n}{\n")
	for _, ic := range icons {
		// Nama asli (kebab-case) dipakai apa adanya: kebab(PascalCase) salah untuk nama berdigit (grid-2, printer-3d).
		b.WriteString("	{Name: \"" + ic.name + "\", Render: " + ic.comp + "},\n")
	}
	b.WriteString("}\n")
	return b.String()
}

func kebab(camel string) string {
	var b strings.Builder
	for i, r := range camel {
		if unicode.IsUpper(r) {
			if i > 0 {
				b.WriteString("-")
			}
			b.WriteRune(unicode.ToLower(r))
			continue
		}
		b.WriteRune(r)
	}
	return b.String()
}
