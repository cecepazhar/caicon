import { error } from '@sveltejs/kit';
import icons from '$lib/icons.json';

/** Prerender one static page for every icon that currently has a master. */
export const entries = () => icons.filter((icon) => icon.available).map((icon) => ({ name: icon.name }));

export function load({ params }) {
  const icon = icons.find((item) => item.name === params.name);
  if (!icon || !icon.available) {
    error(404, `Ikon "${params.name}" belum tersedia di katalog publik.`);
  }
  return { icon };
}
