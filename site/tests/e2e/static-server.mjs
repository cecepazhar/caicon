// Server statis kecil untuk snapshot build (mendukung clean URL ala hosting statis).
// Pemakaian: node tests/e2e/static-server.mjs <dir> <port>
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const dir = path.resolve(process.argv[2] || 'build');
const port = Number(process.argv[3] || 4319);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json'
};
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.svg', '.json', '.txt', '.webmanifest']);
const gzCache = new Map();

function send(res, status, body, type = 'text/plain; charset=utf-8', ext = '') {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(body);
}

function sendFile(req, res, file) {
  const ext = path.extname(file).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const accept = String(req.headers['accept-encoding'] || '');
  let body = fs.readFileSync(file);
  const headers = { 'content-type': type, 'cache-control': 'no-store', vary: 'Accept-Encoding' };
  if (COMPRESSIBLE.has(ext) && body.length > 1024 && /\bgzip\b/.test(accept)) {
    const key = `${file}:${fs.statSync(file).mtimeMs}:${body.length}`;
    let gz = gzCache.get(key);
    if (!gz) {
      gz = zlib.gzipSync(body, { level: 6 });
      gzCache.set(key, gz);
    }
    headers['content-encoding'] = 'gzip';
    body = gz;
  }
  res.writeHead(200, headers);
  res.end(body);
}

const server = http.createServer((req, res) => {
  let p;
  try {
    p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    return send(res, 400, 'bad request');
  }
  if (p.includes('\0')) return send(res, 400, 'bad request');
  const rel = p.replace(/^\/+/, '');
  const abs = path.resolve(dir, rel);
  if (abs !== dir && !abs.startsWith(dir + path.sep)) return send(res, 403, 'forbidden');

  const candidates = [];
  if (p.endsWith('/')) candidates.push(path.join(abs, 'index.html'));
  else {
    candidates.push(abs);
    candidates.push(abs + '.html');
    candidates.push(path.join(abs, 'index.html'));
  }
  for (const c of candidates) {
    try {
      const st = fs.statSync(c);
      if (st.isFile()) return sendFile(req, res, c);
    } catch {
      /* lanjut */
    }
  }
  // 404: pakai 404.html bila ada (seperti adapter-static)
  try {
    const body = fs.readFileSync(path.join(dir, '404.html'));
    return send(res, 404, body, MIME['.html']);
  } catch {
    return send(res, 404, 'not found');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`STATIC_SERVER dir=${dir} url=http://127.0.0.1:${port}/`);
});
