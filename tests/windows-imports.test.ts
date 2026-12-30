import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {dirname,extname,join,resolve} from 'node:path';
import {preProcessFile} from 'typescript';

test('Import phải ghi đuôi khi Windows có thể chọn nhầm module cùng tên',()=>{
 const root=resolve('src');
 const files=readdirSync(root,{recursive:true,encoding:'utf8'})
  .filter(file=>/\.(?:mjs|js|mts|ts|jsx|tsx|json)$/.test(file))
  .map(file=>join(root,file));
 const groups=new Map<string,string[]>();
 for(const file of files){
  const key=file.slice(0,-extname(file).length).toLowerCase();
  groups.set(key,[...groups.get(key)??[],file]);
 }
 // Vite thử .mjs trước .jsx. CI Linux thường không thấy lỗi khác hoa/thường.
 const errors:string[]=[];
 for(const file of files){
  const {importedFiles}=preProcessFile(readFileSync(file,'utf8'),true,true);
  for(const {fileName} of importedFiles){
   if(!fileName.startsWith('.'))continue;
   const key=resolve(dirname(file),fileName).toLowerCase();
   const matches=groups.get(key);
   if(matches&&matches.length>1)errors.push(file+' → '+fileName+' → '+matches.join(', '));
  }
 }
 assert.deepEqual(errors,[]);
});
