import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';

// Use the complete static dependency graph. Splitting a large entry into eager
// imports must never make it appear cheaper. Ignore dynamic routes until opened.
export function startupAssets(manifest) {
  const visited=new Set(),files=new Set();
  function visit(key) {
    if(visited.has(key))return;
    visited.add(key);
    const chunk=manifest[key];
    if(!chunk?.file)throw Error('Missing Vite entry: '+key);
    files.add(chunk.file);
    for(const style of chunk.css??[])files.add(style);
    for(const dep of chunk.imports??[])visit(dep);
  }
  visit('index.html');
  return [...files];
}

export const limits={js:320000,css:38000};
export function measureBundle(manifest,read) {
  const totals={js:0,css:0};
  const assets=startupAssets(manifest).map(file=>{
    const bytes=read(file);
    const gzip=gzipSync(bytes).byteLength;
    totals[file.endsWith('.css')?'css':'js']+=gzip;
    return {file,bytes:bytes.byteLength,gzip};
  });
  if(!totals.js||!totals.css)throw Error('Missing entry JS or CSS');
  return {assets,totals,withinBudget:totals.js<=limits.js&&totals.css<=limits.css};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const dir=resolve('dist');
  const manifest=JSON.parse(readFileSync(join(dir,'.vite/manifest.json'),'utf8'));
  const result=measureBundle(manifest,file=>readFileSync(join(dir,file)));
  console.table(result.assets);
  console.log('Initial gzip bytes',result.totals,'limits',limits);
  if(!result.withinBudget){console.error('Initial bundle exceeds budget.');process.exitCode=1;}
}
