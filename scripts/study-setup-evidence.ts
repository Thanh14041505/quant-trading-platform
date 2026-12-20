import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {archivedCases,runSetupEvidence} from '../src/validation/setup-evidence';
import type {PolicySeriesReport,PolicyArchive} from '../src/decision/policy-series';
import {writeReportFile} from './study-policy-checkpoint';

const [replayPath,providerPath,out,asOf]=process.argv.slice(2);
if(!replayPath||!providerPath||!out)throw Error('Usage: npm run study:setup-evidence -- <policy-replay.json> <provider-export.json> <output.json> [asOf]');
const replay=JSON.parse(readFileSync(replayPath,'utf8')) as PolicySeriesReport&{manifest:{input?:{sha256?:string};codeSha?:string}};
const provider=readFileSync(providerPath);
const sha256=createHash('sha256').update(provider).digest('hex');
if(replay.manifest?.input?.sha256!==sha256)throw Error('SHA-256 export giá khác manifest replay. Dùng đúng file gốc của P1.');
const archive=JSON.parse(provider.toString('utf8')) as PolicyArchive;
const end=replay.manifest.calendar.at(-1);
if(!end||asOf&&!replay.manifest.calendar.includes(asOf))throw Error('Ngày khóa phải thuộc lịch VNINDEX đã lưu trong replay.');
const base=archivedCases(replay,archive);
const data=runSetupEvidence(base.cases,archive.feeds,replay.manifest.calendar,asOf??end,'ARCHIVE');
const manifest={codeSha:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
 dirty:!!execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim(),replaySha:replay.manifest.codeSha,
 providerSha256:sha256,replayId:replay.id,node:process.version,observedAt:replay.manifest.observedAt};
const includePortfolio=data.asOf===end;
writeReportFile(out,JSON.stringify({...data,manifest,missingConfirmations:base.missingConfirmations,
 portfolio:includePortfolio?base.portfolio:null},null,2)+'\n');
console.log('Wrote '+out+' · '+data.horizons.map(h=>h.horizon+' phiên: '+h.rows.length+' mẫu').join(' · '));
