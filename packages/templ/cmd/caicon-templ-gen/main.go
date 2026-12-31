// Command caicon-templ-gen menghasilkan komponen Templ CAIcon tema garis dari
// icons/master/*.svg + icons/meta/*.json.
//
// Jalankan dari root modul packages/templ:
//
//	go run ./cmd/caicon-templ-gen -root ../.. -out garis
//	templ generate
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"

	"github.com/cecepazhar/caicon/packages/templ/internal/gen"
)

func main() {
	root := flag.String("root", "", "akar repo CAIcon (berisi icons/master dan icons/meta); default: cari ke atas dari direktori kerja")
	out := flag.String("out", "", "direktori keluaran subpaket tema; default: <modul>/garis")
	pkg := flag.String("pkg", "garis", "nama paket Go di direktori keluaran")
	flag.Parse()

	r := *root
	if r == "" {
		wd, err := os.Getwd()
		if err != nil {
			fail(err)
		}
		found, err := findRoot(wd)
		if err != nil {
			fail(err)
		}
		r = found
	}
	absRoot, err := filepath.Abs(r)
	if err != nil {
		fail(err)
	}
	o := *out
	if o == "" {
		o = filepath.Join(absRoot, "packages", "templ", *pkg)
	}
	if !filepath.IsAbs(o) {
		o, err = filepath.Abs(o)
		if err != nil {
			fail(err)
		}
	}

	sum, err := gen.Generate(gen.Config{Root: absRoot, Out: o, Pkg: *pkg})
	if err != nil {
		fail(err)
	}
	rel := o
	if relToRoot, err := filepath.Rel(absRoot, o); err == nil {
		rel = relToRoot
	}
	compact := struct {
		Theme string `json:"theme"`
		Icons int    `json:"icons"`
		Out   string `json:"out"`
		Root  string `json:"root"`
	}{Theme: sum.Theme, Icons: sum.Icons, Out: filepath.ToSlash(rel), Root: filepath.ToSlash(absRoot)}
	b, _ := json.Marshal(compact)
	fmt.Println(string(b))
}

func fail(err error) {
	fmt.Fprintln(os.Stderr, "caicon-templ-gen:", err)
	os.Exit(1)
}

func findRoot(start string) (string, error) {
	dir := start
	for {
		if st, err := os.Stat(filepath.Join(dir, "icons", "master")); err == nil && st.IsDir() {
			return dir, nil
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return "", fmt.Errorf("tidak menemukan icons/master dari %s; pakai -root", start)
		}
		dir = parent
	}
}
