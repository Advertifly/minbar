import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
export async function serve(){
  const server = createServer(async (req,res) => {
    const path = req.url === '/minbar/' ? 'index.html' : req.url.slice(8);
    if (!req.url.startsWith('/minbar/') || !/^(assets\/)?[a-z0-9-]+\.[a-z0-9]+$/.test(path)) return res.writeHead(404).end();
    try {
      const file=await readFile(new URL('../docs/'+path,import.meta.url));
      res.writeHead(200,{'content-type':types[extname(path)]}).end(file);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return {server,url:'http://127.0.0.1:'+server.address().port+'/minbar/'};
}
