// Optional local product viewer. The catalog also works by opening index.html.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';

const root = new URL('./',import.meta.url);
const supplier = 'https://avto-lampa.ru';
const catalog = JSON.parse((await readFile(new URL('data/catalog.js',root),'utf8')).trim().slice('const CATALOG = '.length,-1));
const allowed = new Set();
for (const [b,brand] of Object.entries(catalog)) {
  for (const [m,model] of Object.entries(brand.models)) {
    for (const gen of model.gens) {
      for (const [place,tech] of Object.entries(gen.places)) {
        for (const id of tech) if (typeof id==='number') allowed.add('/cars/'+[b,m,gen.id,place,id].join('/')+'.html');
      }
    }
  }
}

const cache = new Map();
let busy = false;
let pauseUntil = 0;
const clean = s => s.replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
export function parseProducts(html) {
  const items = new Map();
  let variant = '';
  for (const [tag] of html.matchAll(/<h4\b[^>]*>[\s\S]*?<\/h4>|<img\b[^>]*>/gi)) {
    if (tag.startsWith('<h4')) {
      variant = clean(tag.replace(/<[^>]*>/g,''));
      continue;
    }
    const src = tag.match(/\bsrc="(\/images\/collection\/product\/[\w./-]+)"/)?.[1];
    const title = tag.match(/\balt="([^"]+)"/)?.[1];
    if (src && title && !src.includes('..')) items.set(src,{src,title:clean(title),variant});
  }
  return [...items.values()];
}
async function products(path) {
  if (cache.has(path)) return cache.get(path);
  if (busy || Date.now()<pauseUntil) return null;
  busy = true;
  try {
    const response = await fetch(supplier+path,{signal:AbortSignal.timeout(10000),redirect:'error'});
    if (!response.ok) {
      if ([403,429].includes(response.status)) pauseUntil = Date.now()+60000;
      return null;
    }
    const html = await response.text();
    if (/Robot Cheker|g-recaptcha/i.test(html)) {
      pauseUntil = Date.now()+60000;
      return null;
    }
    const result = parseProducts(html);
    if (result.length) {
      if (cache.size>=150) cache.delete(cache.keys().next().value);
      cache.set(path,result);
    }
    return result;
  } finally {busy=false;}
}

const types = {html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',jpg:'image/jpeg',png:'image/png',ttf:'font/ttf'};
const port = 4173;
const host = '127.0.0.1:'+port;
const server = createServer(async(req,res)=>{
  function reply(status,type,body) {res.writeHead(status,{'Content-Type':type,'X-Content-Type-Options':'nosniff'});res.end(body);}
  if (req.method!=='GET'||req.headers.host!==host) return reply(403,'text/plain','Forbidden');
  const path = req.url.split('?')[0];
  if (path.startsWith('/images/collection/product/')) {
    // Only serve photos from product lists already loaded by this server.
    if (![...cache.values()].some(list=>list.some(item=>item.src===path))) {
      return reply(404,'text/plain','Not found');
    }
    try {
      const photo=await fetch(supplier+path,{redirect:'error',signal:AbortSignal.timeout(10000)});
      const mime=photo.headers.get('content-type')?.split(';')[0];
      if (!photo.ok || !['image/jpeg','image/webp','image/png','image/gif'].includes(mime)) {
        return reply(404,'text/plain','Not found');
      }
      const data=Buffer.from(await photo.arrayBuffer());
      res.setHeader('Cache-Control','private, max-age=86400');
      return reply(200,mime,data);
    } catch {return reply(502,'text/plain','Image unavailable');}
  }
  if (path.startsWith('/products/')) {
    const key = path.slice('/products'.length);
    if (!allowed.has(key) || req.headers['sec-fetch-site']!=='same-origin') return reply(403,'text/plain','Forbidden');
    const data = await products(key).catch(()=>null);
    return reply(data?200:503,'application/json',JSON.stringify(data));
  }
  const file=path==='/'?'/index.html':path;
  if (!/^\/(index\.html|style\.css|script\.js|data\/(catalog|bulbs|places)\.js|assets\/(?:[a-z]+\/)?[\w-]+\.(?:png|jpg|ttf))$/.test(file))
    return reply(404,'text/plain','Not found');
  try {reply(200,types[file.split('.').pop()],await readFile(new URL(file.slice(1),root)));}
  catch {reply(404,'text/plain','Not found');}
});
if (process.argv[1]===fileURLToPath(import.meta.url)) {
  const url='http://'+host+'/';
  function openCatalog() {
    console.log(url);
    if (process.platform==='win32' && process.argv.includes('--open')) {
      execFile('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true},err=>{
        if (err) console.error(err.message);
      });
    }
  }
  server.on('error',async e=>{
    if (e.code==='EADDRINUSE' && process.argv.includes('--open')) {
      const current=await fetch(url,{signal:AbortSignal.timeout(2000),redirect:'error'})
        .then(r=>r.text()).catch(()=>'');
      if (current.includes('<title>Подбор ламп</title>')) return openCatalog();
    }
    console.error(e.message);
    process.exitCode=1;
  });
  server.listen(port,'127.0.0.1',openCatalog);
}
