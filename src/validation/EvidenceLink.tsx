import type {DecisionRecord} from '../decision/record';
import {evidenceHref} from './evidence-context';

export function EvidenceLink({row,asOf}:{row?:DecisionRecord;asOf?:string|null}){
 if(!row||!asOf)return null;
 const selected=row.candidates.find(c=>c.id===row.selectedId);
 return <a className="button ghost" href={evidenceHref({symbol:row.symbol,setup:selected?.setupId??null,
  source:selected?.source??null,revision:row.runId,asOf})}>Bằng chứng setup {row.symbol}</a>;
}
