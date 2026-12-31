package garis

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/a-h/templ"
	caicon "github.com/cecepazhar/caicon/packages/templ"
)

func render(t *testing.T, c templ.Component) string {
	t.Helper()
	var buf bytes.Buffer
	if err := c.Render(context.Background(), &buf); err != nil {
		t.Fatalf("render: %v", err)
	}
	return buf.String()
}

// TestAllIconsCoverMasters memastikan setiap icons/master/*.svg punya komponen.
func TestAllIconsCoverMasters(t *testing.T) {
	masters, err := filepath.Glob(filepath.Join("..", "..", "..", "icons", "master", "*.svg"))
	if err != nil {
		t.Fatalf("glob master: %v", err)
	}
	if len(masters) == 0 {
		t.Fatal("tidak ada master ditemukan")
	}
	have := map[string]bool{}
	for _, ic := range allIcons {
		if ic.Name == "" || ic.Render == nil {
			t.Fatalf("entri allIcons tidak lengkap: %+v", ic)
		}
		if have[ic.Name] {
			t.Fatalf("nama ganda di allIcons: %s", ic.Name)
		}
		have[ic.Name] = true
	}
	if len(allIcons) != len(masters) {
		t.Fatalf("jumlah komponen %d, master %d", len(allIcons), len(masters))
	}
	for _, m := range masters {
		name := strings.TrimSuffix(filepath.Base(m), ".svg")
		if !have[name] {
			t.Errorf("master %s tidak punya komponen", name)
		}
		if _, err := os.Stat(name + ".templ"); err != nil {
			t.Errorf("berkas %s.templ tidak ada: %v", name, err)
		}
	}
}

// TestDefaultAriaHidden (P4): tanpa label, semua ikon aria-hidden="true" dan dekoratif.
func TestDefaultAriaHidden(t *testing.T) {
	for _, ic := range allIcons {
		out := render(t, ic.Render(caicon.Props{}))
		if !strings.Contains(out, `aria-hidden="true"`) {
			t.Errorf("%s: tidak ada aria-hidden=\"true\": %s", ic.Name, out)
		}
		for _, bad := range []string{`role="img"`, "<title", "aria-label"} {
			if strings.Contains(out, bad) {
				t.Errorf("%s: tanpa label tidak boleh ada %q: %s", ic.Name, bad, out)
			}
		}
		if !strings.Contains(out, `data-icon="`+ic.Name+`"`) {
			t.Errorf("%s: data-icon tidak cocok: %s", ic.Name, out)
		}
		if !strings.HasPrefix(out, "<svg ") || !strings.HasSuffix(out, "</svg>") {
			t.Errorf("%s: bukan satu elemen svg: %s", ic.Name, out)
		}
		for _, want := range []string{`width="24"`, `height="24"`, `stroke="currentColor"`, `stroke-width="2"`, `fill="none"`, `stroke-linecap="round"`, `stroke-linejoin="round"`} {
			if !strings.Contains(out, want) {
				t.Errorf("%s: bawaan tidak memuat %s: %s", ic.Name, want, out)
			}
		}
	}
}

// TestLabelAksesibel (P4): dengan label, role="img" + <title> + aria-label, tanpa aria-hidden.
func TestLabelAksesibel(t *testing.T) {
	for _, ic := range allIcons {
		label := "Ikon " + ic.Name
		out := render(t, ic.Render(caicon.Props{Label: label}))
		for _, want := range []string{
			`role="img"`,
			`aria-label="` + label + `"`,
			"<title>" + label + "</title>",
		} {
			if !strings.Contains(out, want) {
				t.Errorf("%s: label tidak menghasilkan %s: %s", ic.Name, want, out)
			}
		}
		if strings.Contains(out, "aria-hidden") {
			t.Errorf("%s: dengan label aria-hidden harus dilepas: %s", ic.Name, out)
		}
	}
}

// TestPropsP3 memeriksa props size, color, weight, strokeWidth pada Home.
func TestPropsP3(t *testing.T) {
	cases := []struct {
		name  string
		props caicon.Props
		want  []string
		avoid []string
	}{
		{"default", caicon.Props{}, []string{`width="24"`, `height="24"`, `stroke="currentColor"`, `stroke-width="2"`, `stroke-linecap="round"`, `stroke-linejoin="round"`}, nil},
		{"size", caicon.Props{Size: 32}, []string{`width="32"`, `height="32"`}, []string{`width="24"`}},
		{"color", caicon.Props{Color: "#0ea5e9"}, []string{`stroke="#0ea5e9"`, `fill="none"`}, nil},
		{"thin", caicon.Props{Weight: "thin"}, []string{`stroke-width="0.9"`}, nil},
		{"light", caicon.Props{Weight: "light"}, []string{`stroke-width="1.35"`}, nil},
		{"regular", caicon.Props{Weight: "regular"}, []string{`stroke-width="2"`}, nil},
		{"bold", caicon.Props{Weight: "bold"}, []string{`stroke-width="3"`}, nil},
		{"sharp", caicon.Props{Weight: "sharp"}, []string{`stroke-width="2"`, `stroke-linecap="butt"`, `stroke-linejoin="miter"`}, []string{`stroke-linecap="round"`}},
		{"strokeWidth menang atas weight", caicon.Props{Weight: "bold", StrokeWidth: "1.5"}, []string{`stroke-width="1.5"`}, []string{`stroke-width="3"`}},
		{"solid", caicon.Props{Weight: "solid", Color: "#0ea5e9"}, []string{`fill="#0ea5e9"`, `stroke="none"`, `<mask id="ca-solid-mask-`, `<g mask="url(#ca-solid-mask-`, `data-role="body"`, `data-role="detail"`}, nil},
		{"duotone", caicon.Props{Weight: "duotone", Color: "#0ea5e9"}, []string{`fill="var(--ca-accent, #0ea5e9)"`, `fill-opacity="0.25"`, `stroke="#0ea5e9"`, `stroke-width="2"`}, nil},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			out := render(t, Home(tc.props))
			for _, w := range tc.want {
				if !strings.Contains(out, w) {
					t.Errorf("tidak memuat %q: %s", w, out)
				}
			}
			for _, a := range tc.avoid {
				if strings.Contains(out, a) {
					t.Errorf("tidak boleh memuat %q: %s", a, out)
				}
			}
		})
	}
}

// TestSolidMaskUnik: dua ikon solid dalam satu halaman punya id mask berbeda.
func TestSolidMaskUnik(t *testing.T) {
	a := render(t, Home(caicon.Props{Weight: "solid"}))
	b := render(t, Home(caicon.Props{Weight: "solid"}))
	idOf := func(s string) string {
		const p = `<mask id="`
		i := strings.Index(s, p)
		if i < 0 {
			t.Fatalf("tidak ada mask id: %s", s)
		}
		rest := s[i+len(p):]
		return rest[:strings.Index(rest, `"`)]
	}
	idA, idB := idOf(a), idOf(b)
	if idA == idB {
		t.Fatalf("mask id harus unik, dapat sama: %s", idA)
	}
	if !strings.Contains(a, `mask="url(#`+idA+`)"`) || !strings.Contains(a, `id="`+idA+`"`) {
		t.Fatalf("mask id %s tidak terpakai konsisten: %s", idA, a)
	}
}

// TestSolidRootTanpaStroke: root solid memakai fill, bukan stroke; stroke hanya di grup detail mask.
func TestSolidRootTanpaStroke(t *testing.T) {
	out := render(t, Home(caicon.Props{Weight: "solid"}))
	end := strings.Index(out, ">")
	if end < 0 {
		t.Fatalf("output tidak punya tag: %s", out)
	}
	root := out[:end+1]
	for _, bad := range []string{"stroke-width", "stroke-linecap", "stroke-linejoin"} {
		if strings.Contains(root, bad) {
			t.Errorf("root solid tidak boleh punya %s: %s", bad, root)
		}
	}
	if !strings.Contains(out, `<g fill="#000000" stroke="#000000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`) {
		t.Errorf("grup detail mask solid harus punya stroke sendiri: %s", out)
	}
}

// TestLabelEscape: label pengguna di-escape di atribut dan <title>.
func TestLabelEscape(t *testing.T) {
	out := render(t, Home(caicon.Props{Label: `Rumah "A" <B>`}))
	if strings.Contains(out, "<B>") {
		t.Fatalf("label tidak di-escape: %s", out)
	}
	if !strings.Contains(out, `aria-label="Rumah &#34;A&#34; &lt;B&gt;"`) {
		t.Fatalf("aria-label ter-escape tidak sesuai: %s", out)
	}
	if !strings.Contains(out, "<title>Rumah &#34;A&#34; &lt;B&gt;</title>") {
		t.Fatalf("title ter-escape tidak sesuai: %s", out)
	}
}

// TestStrukturSvg: output Home default memuat bentuk body + detail dari master.
func TestStrukturSvg(t *testing.T) {
	out := render(t, Home(caicon.Props{}))
	for _, want := range []string{
		`xmlns="http://www.w3.org/2000/svg"`,
		`viewBox="0 0 24 24"`,
		`data-icon="home"`,
		`<path data-role="body" d="M3.5 11 L12 3.5 L20.5 11 H18 V20.5 H6 V11 Z">`,
		`<path data-role="detail" d="M10 20.5 V14.5 H14 V20.5">`,
	} {
		if !strings.Contains(out, want) {
			t.Errorf("tidak memuat %q: %s", want, out)
		}
	}
	if strings.Contains(out, "data-eye") {
		t.Errorf("data-eye tidak boleh ikut render: %s", out)
	}
}
