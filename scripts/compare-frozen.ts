// Dữ liệu đầu vào tách khỏi các sổ thật. Chi phí biểu diễn theo tỷ lệ, không phải phần trăm.
import {readFileSync} from 'node:fs';
import {compareExit,compareHeld,type OpeningLot,type FrozenLot,type ExitBar} from '../src/validation/frozen-replay';
const samples=JSON.parse(readFileSync(process.argv[2],'utf8')) as {lot:FrozenLot;bars:ExitBar[]}[];
if(!samples.length||new Set(samples.map(x=>x.lot.id)).size!==samples.length)throw Error('Thiếu hoặc trùng mã lô');
const study=process.argv[3]?JSON.parse(readFileSync(process.argv[3],'utf8')):null;
console.log(JSON.stringify(samples.map(s=>study?
 compareHeld(s.lot as OpeningLot,s.bars,study.dates,study.trace):compareExit(s.lot,s.bars)),null,2));
