import { error } from '@sveltejs/kit';
import icons from '$lib/icons.json';

/** Prerender one static page for every icon that currently has a master. */
export const entries = () => icons.filter((icon) => icon.available).map((icon) => ({ name: icon.name }));

export function load({ params }) {
  // Hosting statis bisa menyajikan /ikon/home.html; router klien mengirim nama berkas apa adanya.
  const name = String(params.name || '').replace(/\.html?$/i, '');
  const icon = icons.find((item) => item.name === name);
  if (!icon || !icon.available) {
    error(404, `Ikon "${params.name}" belum tersedia di katalog publik.`);
  }
  return { icon };
}
