import type {PolicySeriesReport} from './policy-series';

export function policySeriesCsv(report:PolicySeriesReport){
 const clean=(value:unknown)=>'"'+String(value??'').replaceAll('"','""')+'"';
 const rows:unknown[][]=[['date','variant','symbol','id','raw','final','source','setup','issued','shares','entry','stop','tp1','tp2']];
 for(const session of report.sessions)for(const variant of session.variants)for(const r of variant.rows)
  rows.push([session.date,variant.name,r.symbol,r.decisionId,r.rawStatus,r.status,r.source,r.setup,r.issued,r.shares,r.entry,r.sl,r.tp1,r.finalTicket?.tp2]);
 return rows.map(row=>row.map(clean).join(',')).join('\n')+'\n';
}
