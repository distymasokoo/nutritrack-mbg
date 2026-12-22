// Vercel Function: menjalankan seluruh backend Express (server/) di bawah /api/*.
// vercel.json me-rewrite /api/<path> ke /api?p=<path>, lalu URL aslinya dipulihkan di sini.
import { createApp } from '../server/src/app.js';

const app = createApp();

export default function handler(req, res) {
  const url = new URL(req.url, 'http://x');
  const p = url.searchParams.get('p');
  if (p !== null) {
    url.searchParams.delete('p');
    const qs = url.searchParams.toString();
    req.url = `/api/${p}${qs ? `?${qs}` : ''}`;
  }
  return app(req, res);
}
