// Package caicon berisi props dan aturan render bersama untuk komponen Templ CAIcon.
//
// Paket ini sengaja kecil (tanpa dependensi berat) supaya binari yang mengimpor
// subpaket tema tidak ikut membawa kode generator.
//
// Tema garis publik ada di subpaket github.com/cecepazhar/caicon/packages/templ/garis.
// Tema Pro tinggal di repo privat caicon-pro/packages/templ (tidak di sini).
package caicon

import (
	"strconv"
	"sync/atomic"
)

// Props adalah props P3 yang dipakai semua komponen ikon CAIcon.
//
// Nilai nol berarti bawaan: Size 24, Color currentColor, Weight regular,
// StrokeWidth mengikuti Weight, Label kosong (ikon dekoratif, aria-hidden).
type Props struct {
	// Size adalah lebar dan tinggi ikon dalam px. 0 -> 24.
	Size int
	// Color adalah warna stroke/isi (CSS color). "" -> currentColor.
	Color string
	// Weight salah satu: thin, light, regular, bold, solid, duotone, sharp. "" -> regular.
	Weight string
	// StrokeWidth menimpa tebal garis hasil Weight bila diisi (mis. "1.5").
	StrokeWidth string
	// Label adalah nama aksesibel opsional. Bila diisi: role="img", <title>, aria-label,
	// dan aria-hidden dilepas. Bila kosong: aria-hidden="true".
	Label string
}

// Resolved adalah Props yang sudah dinormalkan menjadi nilai atribut SVG siap pakai.
type Resolved struct {
	Size        int
	SizeText    string
	Label       string
	Fill        string
	Stroke      string
	StrokeWidth string
	Linecap     string
	Linejoin    string
	// Hidden true -> aria-hidden="true" (bila Label kosong).
	Hidden  bool
	Solid   bool
	Duotone bool
	// BodyFill/BodyOpacity dipakai bentuk data-role="body" pada weight duotone.
	BodyFill    string
	BodyOpacity string
	// MaskID/MaskURL dipakai weight solid untuk melubangi detail.
	MaskID  string
	MaskURL string
}

// WeightWidth memetakan weight ke tebal garis (piksel) tema garis.
func WeightWidth(weight string) string {
	switch weight {
	case "thin":
		return "0.9"
	case "light":
		return "1.35"
	case "bold":
		return "3"
	default: // regular, solid, duotone, sharp, tak dikenal
		return "2"
	}
}

// maskSeq memberi id mask unik per instance agar beberapa ikon solid dalam satu
// dokumen tidak saling menimpa.
var maskSeq atomic.Uint64

// Resolve menormalkan Props menjadi atribut render.
func Resolve(p Props) Resolved {
	size := p.Size
	if size <= 0 {
		size = 24
	}
	color := p.Color
	if color == "" {
		color = "currentColor"
	}
	weight := p.Weight
	if weight == "" {
		weight = "regular"
	}
	label := p.Label

	r := Resolved{
		Size:        size,
		SizeText:    strconv.Itoa(size),
		Label:       label,
		Hidden:      label == "",
		BodyFill:    "none",
		BodyOpacity: "0.25",
	}

	switch weight {
	case "solid":
		r.Solid = true
		r.Fill = color
		r.Stroke = "none"
		id := "ca-solid-mask-" + strconv.FormatUint(maskSeq.Add(1), 10)
		r.MaskID = id
		r.MaskURL = "url(#" + id + ")"
	default:
		r.Fill = "none"
		r.Stroke = color
		r.StrokeWidth = WeightWidth(weight)
		if weight == "sharp" {
			r.Linecap, r.Linejoin = "butt", "miter"
		} else {
			r.Linecap, r.Linejoin = "round", "round"
		}
		if p.StrokeWidth != "" {
			r.StrokeWidth = p.StrokeWidth
		}
		if weight == "duotone" {
			r.Duotone = true
			r.BodyFill = "var(--ca-accent, " + color + ")"
		}
	}
	return r
}
