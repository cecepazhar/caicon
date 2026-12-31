// Browser-only export helpers (PNG raster + file download). Not imported by Node tests.
import { svgForPng } from './transform.js';

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadText(text, filename, mime = 'image/svg+xml;charset=utf-8') {
  downloadBlob(new Blob([text], { type: mime }), filename);
}

/** Rasterize an SVG string to a PNG blob at exactly `size` x `size` px via Image + canvas. */
export async function svgToPngBlob(svgText, size) {
  const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'sync';
    await new Promise((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Gagal memuat SVG untuk PNG'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D tidak tersedia');
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);
    const out = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!out) throw new Error('Canvas tidak menghasilkan PNG');
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** PNG export at the chosen size; uses the same transform as the preview and SVG download. */
export async function exportPngBlob(rawSvg, settings, size) {
  const svgText = svgForPng(rawSvg, settings, size);
  return svgToPngBlob(svgText, size);
}
