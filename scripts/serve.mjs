import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
import { spawn } from 'node:child_process';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
if (!existsSync(resolve(root, 'index.html'))) {
  console.error('Chybi pripravena hra. Spustte nejprve npm run build.');
  process.exit(1);
}
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((request, response) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
  catch { response.writeHead(400); response.end(); return; }
  const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(resolve(root) + sep) || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404); response.end('Nenalezeno'); return;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') { response.writeHead(405); response.end(); return; }
  response.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
  if (request.method === 'HEAD') response.end(); else createReadStream(file).on('error', () => response.destroy()).pipe(response);
});
let port = 4173;
server.on('error', error => {
  if (error.code === 'EADDRINUSE' && port < 4183) { port++; server.listen(port, '0.0.0.0'); }
  else { console.error('Server se nepodarilo spustit:', error.message); process.exit(1); }
});
server.listen(port, '0.0.0.0', () => {
  const url = `http://localhost:${port}`;
  console.log(`\nOSTROV PRDUCH\n\nHra na tomto pocitaci: ${url}`);
  for (const addresses of Object.values(networkInterfaces())) for (const address of addresses || []) {
    if (address.family === 'IPv4' && !address.internal) console.log(`Mobil na stejne Wi-Fi: http://${address.address}:${port}`);
  }
  console.log('\nToto okno nechte otevrene. Hru ukoncite zavrenim okna nebo Ctrl+C.\n');
  if (process.argv.includes('--open')) {
    const command = process.platform === 'win32' ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
    spawn(command[0], command[1], { detached: true, stdio: 'ignore', windowsHide: true }).on('error', () => console.log(`Otevrete v prohlizeci ${url}`)).unref();
  }
});
