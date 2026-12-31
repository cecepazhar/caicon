package caicon_test

import (
	"bytes"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"unicode"
)

// TestTreeShakingP2 membuktikan binari cmd/demo (hanya mengimpor Home dan Bell dari
// subpaket garis) tidak memuat ikon lain: tidak ada string data-icon ikon lain di
// binari dan tidak ada simbol fungsi komponen lain.
func TestTreeShakingP2(t *testing.T) {
	if testing.Short() {
		t.Skip("butuh go build; lewati di -short")
	}
	goBin, err := exec.LookPath("go")
	if err != nil {
		t.Fatalf("go tidak ditemukan: %v", err)
	}
	bin := filepath.Join(t.TempDir(), "demo")
	if runtime.GOOS == "windows" {
		bin += ".exe"
	}
	build := exec.Command(goBin, "build", "-o", bin, "./cmd/demo")
	if out, err := build.CombinedOutput(); err != nil {
		t.Fatalf("go build ./cmd/demo: %v\n%s", err, out)
	}
	data, err := os.ReadFile(bin)
	if err != nil {
		t.Fatalf("baca binari: %v", err)
	}
	for _, want := range []string{`data-icon="home"`, `data-icon="bell"`} {
		if !bytes.Contains(data, []byte(want)) {
			t.Errorf("binari harus memuat %s", want)
		}
	}

	masters, err := filepath.Glob(filepath.Join("..", "..", "icons", "master", "*.svg"))
	if err != nil || len(masters) == 0 {
		t.Fatalf("daftar master tidak terbaca: %v (%d)", err, len(masters))
	}
	nmOut, err := exec.Command(goBin, "tool", "nm", bin).Output()
	if err != nil {
		t.Fatalf("go tool nm: %v", err)
	}
	symbols := string(nmOut)
	// Simbol paket garis hanya yang direferensikan.
	for _, sym := range []string{"garis.Home", "garis.Bell"} {
		if !strings.Contains(symbols, sym) {
			t.Errorf("simbol %s tidak ada di binari", sym)
		}
	}

	used := map[string]bool{"home": true, "bell": true}
	checked := 0
	for _, m := range masters {
		name := strings.TrimSuffix(filepath.Base(m), ".svg")
		if used[name] {
			continue
		}
		checked++
		if bytes.Contains(data, []byte(`data-icon="`+name+`"`)) {
			t.Errorf("ikon %s ikut termuat di binari padahal tidak diimpor", name)
		}
		comp := pascal(name)
		if strings.Contains(symbols, "garis."+comp) {
			t.Errorf("simbol garis.%s ikut termuat di binari padahal tidak diimpor", comp)
		}
	}
	if checked == 0 {
		t.Fatal("tidak ada ikon lain untuk diperiksa")
	}
	t.Logf("diperiksa %d ikon lain: tidak ada data-icon maupun simbolnya di binari", checked)
}

func pascal(name string) string {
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
