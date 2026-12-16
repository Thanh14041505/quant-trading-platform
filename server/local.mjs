import {macroHandler} from './macro.mjs';
import {localPort} from './local-port.mjs';
import {institutionalHandler} from './institutional.mjs';
import {attentionNewsHandler,startAttentionNews} from './attention-news.mjs';
import {corporateDisclosuresHandler} from './corporate-disclosures.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marketHandler } from './market.mjs';
process.env.MARKET_CACHE_DIR ||= fileURLToPath(new URL('../.cache/market',import.meta.url));
process.env.FINFO_CACHE_DIR ||= fileURLToPath(new URL('../.cache/finfo',import.meta.url));
process.env.ATTENTION_NEWS_CACHE_DIR ||= fileURLToPath(new URL('../.cache/attention-news',import.meta.url));
const {finfoHandler}=await import('./finfo.mjs');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const port=localPort(process.argv.slice(2),process.env.PORT);
const production=process.argv.includes('--production');
const vite=production?null:await (await import('vite')).createServer({root,server:{middlewareMode:true,host:'0.0.0.0'},appType:'spa'});
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.json':'application/json'};
const server=http.createServer(async(req,res)=>{
 try {
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname==='/api/institutional') return await institutionalHandler(req,res);
  if(pathname==='/api/attention-news') return await attentionNewsHandler(req,res);
  if(pathname==='/api/corporate-disclosures') return await corporateDisclosuresHandler(req,res);
  if(pathname==='/api/macro') return await macroHandler(req,res);
  if(pathname==='/api/finfo') return await finfoHandler(req,res);
  if(pathname==='/api/market') return await marketHandler(req,res);
  if(pathname.startsWith('/api/')) {res.statusCode=404;return res.end('Not found');}
  if(vite) return vite.middlewares(req,res);
  let relative=decodeURIComponent(pathname).replace(/^\/+/, '');
  if(!relative || !path.extname(relative)) relative='index.html';
  const file=path.resolve(root,'dist',relative);
  if(!file.startsWith(path.join(root,'dist')+path.sep)) {res.statusCode=403;return res.end();}
  try {const data=await readFile(file);res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(data);}catch{res.statusCode=404;res.end('Not found');}
 }catch{res.statusCode=500;res.end('Server error');}
});
server.on('error',async(error)=>{
 console.error(error.code==='EADDRINUSE'?`Cổng ${port} đang được sử dụng. Thử: npm run dev -- --port ${port+1}`:error.message);
 await vite?.close();process.exitCode=1;
});
server.listen(port,'0.0.0.0',()=>{
 const stopAttentionNews=startAttentionNews();
 server.once('close',stopAttentionNews);
 console.log(`T+ Lab: http://localhost:${port}`);
});
