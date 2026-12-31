// Command demo adalah contoh P2: hanya mengimpor ikon Home dan Bell dari subpaket
// tema garis. Ikon lain di paket yang sama tidak ikut ke binari (linker membuang
// fungsi yang tidak direferensikan).
package main

import (
	"context"
	"fmt"
	"os"

	"github.com/a-h/templ"
	caicon "github.com/cecepazhar/caicon/packages/templ"
	"github.com/cecepazhar/caicon/packages/templ/garis"
)

func main() {
	ctx := context.Background()
	components := []templ.Component{
		garis.Home(caicon.Props{Size: 32, Color: "#0ea5e9", Label: "Beranda"}),
		garis.Bell(caicon.Props{Weight: "bold", Label: "Notifikasi"}),
	}
	for _, c := range components {
		if err := c.Render(ctx, os.Stdout); err != nil {
			fmt.Fprintln(os.Stderr, "demo:", err)
			os.Exit(1)
		}
		fmt.Fprintln(os.Stdout)
	}
}
