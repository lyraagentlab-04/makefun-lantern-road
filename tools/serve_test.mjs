import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, normalize } from 'node:path';
const root = new URL('./', import.meta.url).pathname;
const MIME = { '.html':'text/html', '.js':'text/javascript', '.json':'application/json', '.png':'image/png', '.css':'text/css' };
createServer((req,res)=>{
  let p = normalize(join(root, decodeURIComponent((req.url||'/').split('?')[0])));
  if (p.endsWith('/')) p += 'index.html';
  if (!p.startsWith(root) || !existsSync(p)) { res.writeHead(404); res.end('404'); return; }
  const ext = p.slice(p.lastIndexOf('.'));
  res.writeHead(200, {'content-type': MIME[ext] || 'application/octet-stream'});
  res.end(readFileSync(p));
}).listen(8090, '127.0.0.1', ()=>console.log('http://127.0.0.1:8090'));
