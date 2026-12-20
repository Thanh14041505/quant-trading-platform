import {execFileSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {mkdirSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import type {ReplaySession} from '../src/decision/policy-series';

export function writeReportFile(file:string,contents:string){
 const temp=file+'.'+randomUUID()+'.tmp';
 writeFileSync(temp,contents,{flag:'wx'});
 renameSync(temp,file);
}

export function openPolicyCheckpoint(root:string,keyParts:unknown){
 // Include current source, including local edits, so only the same evaluator
 // and input can reuse a day. A docs-only commit need not invalidate the cache.
 const paths=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z','--',
  'src','scripts','package.json','package-lock.json','tsconfig.json'],{encoding:'utf8'});
 const hash=createHash('sha256').update(JSON.stringify([1,process.version,keyParts]));
 for(const file of [...new Set(paths.split('\0').filter(Boolean))].sort()){
  hash.update('\0'+file+'\0');
  hash.update(readFileSync(file));
 }
 const id=hash.digest('hex');
 const dir=join(root,id);
 mkdirSync(dir,{recursive:true});
 const completed=new Map<string,ReplaySession>();
 for(const file of readdirSync(dir)){
  if(!/^\d{4}-\d{2}-\d{2}\.json$/.test(file))continue;
  const session=JSON.parse(readFileSync(join(dir,file),'utf8')) as ReplaySession;
  if(session.date!==file.slice(0,-5))throw Error('Checkpoint không khớp ngày: '+file);
  completed.set(session.date,session);
 }
 return {dir,completed,save:(session:ReplaySession)=>writeReportFile(join(dir,session.date+'.json'),JSON.stringify(session))};
}
