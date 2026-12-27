#!/usr/bin/env bash
set -euo pipefail
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
export PORT
STATIC_SOURCE="$PROJECT_DIR/public"
STATIC_BUILD="$PROJECT_DIR/dist"
WEB_META_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"

/usr/bin/time -p test -f "$STATIC_SOURCE/index.html"
/usr/bin/time -p mkdir -p "$STATIC_BUILD"
/usr/bin/time -p cp -a "$STATIC_SOURCE/." "$STATIC_BUILD/"
/usr/bin/time -p node - "$STATIC_BUILD/game.js" <<'NODE'
const fs = require('node:fs');
const file = process.argv[2];
const source = fs.readFileSync(file, 'utf8');
const broken = "document.getElementById('play').onclick=()=>{started=true;document.getElementById('start').style.display='none';toast('WELCOME TO VICE RUN')};";
const fixed = "document.getElementById('play').onclick=()=>{started=true;document.getElementById('start').style.display='none';toast('WELCOME TO VICE RUN');requestAnimationFrame(update)};";
if (source.includes(fixed)) process.exit(0);
if (!source.includes(broken)) throw new Error('Cannot apply the game-loop startup build fix: expected code was not found.');
fs.writeFileSync(file, source.replace(broken, fixed));
NODE
/usr/bin/time -p mkdir -p "$WEB_META_DIR"
/usr/bin/time -p node -e 'const fs=require("node:fs"); const path=require("node:path"); const project=path.resolve(process.argv[1]); const directory=path.resolve(process.argv[2]); fs.writeFileSync(process.argv[3], JSON.stringify({project,directory})+"\n")' "$PROJECT_DIR" "$STATIC_BUILD" "$WEB_META_DIR/deployment-output.json"

/usr/bin/time -p node - "$STATIC_BUILD" <<'NODE'
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.argv[2]);
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};
const server = http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { res.writeHead(400).end('Bad request'); return; }
  let file = path.resolve(root, '.' + pathname);
  if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end('Forbidden'); return; }
  try {
    if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    const data = fs.readFileSync(file);
    res.writeHead(200, {'Content-Type':types[path.extname(file)] || 'application/octet-stream','Cache-Control':'no-cache'});
    res.end(data);
  } catch { res.writeHead(404).end('Not found'); }
});
server.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log(`Serving ${root} on port ${process.env.PORT || 3000}`));
NODE
