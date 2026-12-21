export interface EvidenceContext {symbol:string;setup:string|null;source:string|null;revision:string;asOf:string}

export function evidenceHref(context:EvidenceContext){
 const {symbol,setup,source,revision,asOf}=context;
 const query=new URLSearchParams({symbol,revision,asOf});
 if(setup)query.set('setup',setup);
 if(source)query.set('source',source);
 return '#backtest?tab=study&'+query;
}

export function readEvidenceContext(hash:string):EvidenceContext|null{
 const query=new URLSearchParams(hash.slice(hash.indexOf('?')+1));
 if(!hash.startsWith('#strategy-lab?')&&!(hash.startsWith('#backtest?')&&query.get('tab')==='study'))return null;
 const symbol=query.get('symbol'),revision=query.get('revision'),asOf=query.get('asOf');
 const setup=query.get('setup'),source=query.get('source');
 if(!symbol||!/^[A-Z][A-Z0-9]{1,7}$/.test(symbol)||!revision||!/^[a-f0-9]{16}$/.test(revision)||
    !asOf||!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||!Number.isFinite(Date.parse(asOf))||
    new Date(asOf).toISOString().slice(0,10)!==asOf||setup&&setup.length>256||source&&!['SCANNER','STRUCTURE'].includes(source))return null;
 return {symbol,setup,source,revision,asOf};
}
