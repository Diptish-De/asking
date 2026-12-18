// Local dev server with live reload. No dependencies: run `npm run dev`.
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const START_PORT = Number(process.env.PORT) || 5173;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};
const RELOAD_SNIPPET = "<script>new EventSource('/__livereload').onmessage = () => location.reload();</script>";
const clients = new Set();

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');

  if (url.pathname === '/__livereload') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    res.write('retry: 1000\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  let rel;
  try {
    rel = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400);
    return res.end('Bad request');
  }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(ROOT, rel);
  const hidden = path.relative(ROOT, file).split(path.sep).some(part => part.startsWith('.'));
  if (!file.startsWith(ROOT + path.sep) || hidden) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(file, (err, buf) => {
    if (err) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    const ext = path.extname(file).toLowerCase();
    const body = ext === '.html' ? buf.toString('utf8').replace('</body>', `${RELOAD_SNIPPET}\n</body>`) : buf;
    res.writeHead(200, { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  });
});

function listen(port) {
  server.once('error', err => {
    if (err.code === 'EADDRINUSE' && port < START_PORT + 20) return listen(port + 1);
    throw err;
  });
  server.listen(port, () => {
    const base = `http://localhost:${port}`;
    console.log(`\n  asking · dev server\n`);
    console.log(`  Make a link:    ${base}/make.html`);
    console.log(`  Invite (demo):  ${base}/\n`);
    console.log('  Live reload is on. Press Ctrl+C to stop.\n');
  });
}

let timer;
fs.watch(ROOT, { recursive: true }, (_event, name) => {
  if (!name || !/\.(html|css|js)$/.test(name)) return;
  if (name.split(/[\\/]/).some(part => part.startsWith('.') || part === 'node_modules')) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    console.log(`  ↻ ${name}`);
    for (const res of clients) res.write('data: reload\n\n');
  }, 80);
});

listen(START_PORT);
