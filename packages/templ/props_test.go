package caicon

import (
	"strings"
	"testing"
)

func TestResolveDefaults(t *testing.T) {
	r := Resolve(Props{})
	if r.Size != 24 || r.SizeText != "24" {
		t.Fatalf("Size = %d/%q, mau 24", r.Size, r.SizeText)
	}
	if r.Fill != "none" || r.Stroke != "currentColor" {
		t.Fatalf("Fill/Stroke = %q/%q, mau none/currentColor", r.Fill, r.Stroke)
	}
	if r.StrokeWidth != "2" || r.Linecap != "round" || r.Linejoin != "round" {
		t.Fatalf("stroke = %q %q %q, mau 2 round round", r.StrokeWidth, r.Linecap, r.Linejoin)
	}
	if !r.Hidden || r.Label != "" {
		t.Fatalf("Hidden/Label = %v/%q, mau true/\"\"", r.Hidden, r.Label)
	}
	if r.Solid || r.Duotone {
		t.Fatalf("Solid/Duotone = %v/%v, mau false", r.Solid, r.Duotone)
	}
}

func TestWeightWidth(t *testing.T) {
	want := map[string]string{"thin": "0.9", "light": "1.35", "regular": "2", "bold": "3", "solid": "2", "duotone": "2", "sharp": "2", "": "2", "entah": "2"}
	for weight, w := range want {
		r := Resolve(Props{Weight: weight})
		if r.Solid {
			if r.StrokeWidth != "" {
				t.Errorf("weight %q: solid tidak boleh punya stroke-width, dapat %q", weight, r.StrokeWidth)
			}
			continue
		}
		if r.StrokeWidth != w {
			t.Errorf("weight %q: stroke-width = %q, mau %q", weight, r.StrokeWidth, w)
		}
	}
}

func TestSharpCapJoin(t *testing.T) {
	r := Resolve(Props{Weight: "sharp"})
	if r.Linecap != "butt" || r.Linejoin != "miter" {
		t.Fatalf("sharp = %q/%q, mau butt/miter", r.Linecap, r.Linejoin)
	}
	for _, w := range []string{"thin", "light", "regular", "bold", "duotone"} {
		r := Resolve(Props{Weight: w})
		if r.Linecap != "round" || r.Linejoin != "round" {
			t.Errorf("weight %q: %q/%q, mau round/round", w, r.Linecap, r.Linejoin)
		}
	}
}

func TestStrokeWidthOverride(t *testing.T) {
	r := Resolve(Props{Weight: "bold", StrokeWidth: "1.5"})
	if r.StrokeWidth != "1.5" {
		t.Fatalf("StrokeWidth override = %q, mau 1.5", r.StrokeWidth)
	}
	if r2 := Resolve(Props{Weight: "thin", StrokeWidth: "4"}); r2.StrokeWidth != "4" {
		t.Fatalf("StrokeWidth override thin = %q, mau 4", r2.StrokeWidth)
	}
}

func TestResolveSizeColor(t *testing.T) {
	r := Resolve(Props{Size: 48, Color: "#0ea5e9"})
	if r.Size != 48 || r.SizeText != "48" {
		t.Fatalf("Size = %d/%q", r.Size, r.SizeText)
	}
	if r.Stroke != "#0ea5e9" || r.Fill != "none" {
		t.Fatalf("Stroke/Fill = %q/%q", r.Stroke, r.Fill)
	}
	if r := Resolve(Props{Size: -5}); r.Size != 24 {
		t.Fatalf("Size negatif harus jadi 24, dapat %d", r.Size)
	}
}

func TestLabel(t *testing.T) {
	r := Resolve(Props{Label: "Beranda"})
	if r.Hidden || r.Label != "Beranda" {
		t.Fatalf("Hidden/Label = %v/%q, mau false/Beranda", r.Hidden, r.Label)
	}
}

func TestSolid(t *testing.T) {
	a := Resolve(Props{Weight: "solid", Color: "#f97316"})
	b := Resolve(Props{Weight: "solid"})
	if !a.Solid || a.Fill != "#f97316" || a.Stroke != "none" {
		t.Fatalf("solid = Solid:%v Fill:%q Stroke:%q", a.Solid, a.Fill, a.Stroke)
	}
	if a.StrokeWidth != "" {
		t.Fatalf("solid tidak boleh punya stroke-width, dapat %q", a.StrokeWidth)
	}
	if a.MaskID == "" {
		t.Fatalf("solid wajib punya mask id; r=%+v", a)
	}
	if !strings.HasPrefix(a.MaskID, "ca-solid-mask-") || a.MaskURL != "url(#"+a.MaskID+")" {
		t.Fatalf("mask = %q / %q", a.MaskID, a.MaskURL)
	}
	if a.MaskID == b.MaskID {
		t.Fatalf("mask id harus unik per instance, dapat sama: %q", a.MaskID)
	}
}

func TestDuotone(t *testing.T) {
	r := Resolve(Props{Weight: "duotone", Color: "#22c55e"})
	if !r.Duotone || r.Solid {
		t.Fatalf("duotone = %v solid=%v", r.Duotone, r.Solid)
	}
	if r.BodyFill != "var(--ca-accent, #22c55e)" || r.BodyOpacity != "0.25" {
		t.Fatalf("BodyFill/BodyOpacity = %q/%q", r.BodyFill, r.BodyOpacity)
	}
	if r.Stroke != "#22c55e" || r.Fill != "none" {
		t.Fatalf("Stroke/Fill = %q/%q", r.Stroke, r.Fill)
	}
}
