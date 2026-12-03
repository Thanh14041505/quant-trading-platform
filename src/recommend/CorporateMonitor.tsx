import {useEffect,useMemo,useState} from 'react';
import type {Feed} from '../model';
import {closedDaily} from '../money-flow/pack';
import {vnDateFromUnix} from '../quant/dates';
import {DisclosureEvidence} from './DisclosureEvidence';
import {loadDisclosures,supportedDisclosureSymbols} from './disclosure-data';
import type {DisclosureRead} from './disclosure-data';
import {classifyDisclosure,dedupeDisclosureEvents,disclosureReaction} from './disclosure-events';
import type {AttentionDisclosureItem,AttentionDisclosures} from './use-attention';
import type {AttentionEventSource} from '../desk/attention-study';

type Data=Record<string,DisclosureRead|null>;
type Industries=Record<string,{id:string;name:string}>;

export function useCorporateAttention({feeds,scope,industry,day,mode,apiKey}:{feeds:Record<string,Feed>;
  scope:readonly string[];industry:Industries;day:string|null;mode:'live'|'demo';apiKey:string}) {
  const [network,setNetwork]=useState<{key:string;data:Data;errors:Record<string,string>}|null>(null);
  useEffect(()=>{
    if(mode!=='live')return;
    const stop=new AbortController();
    const collect=async()=>{
      const data:Data={},errors:Record<string,string>={};
      await Promise.all(supportedDisclosureSymbols.map(async symbol=>{
        const signal=AbortSignal.any([stop.signal,AbortSignal.timeout(21_000)]);
        try{data[symbol]=await loadDisclosures(symbol,apiKey,signal);}
        catch(error){data[symbol]=null;errors[symbol]=error instanceof Error?error.message:String(error);}
      }));
      if(!stop.signal.aborted)setNetwork({key:apiKey,data,errors});
    };
    void collect();
    const timer=window.setInterval(collect,20*60_000);
    return ()=>{stop.abort();window.clearInterval(timer);};
  },[apiKey,mode]);
  const active=mode==='live'&&network?.key===apiKey?network:null;
  const sector=useMemo(()=>{
    const related:Record<string,string[]>={};
    for(const symbol of supportedDisclosureSymbols) {
      const membership=industry[symbol]?.id;
      related[symbol]=membership?scope.filter(code=>code!==symbol&&industry[code]?.id===membership):[];
    }
    return related;
  },[industry,scope]);
  const insights=useMemo<AttentionDisclosures>(()=>{
    const bySymbol=new Map<string,AttentionDisclosureItem>();
    if(!active||!day)return {ready:!!active,bySymbol};
    const bm=feeds.VNINDEX;
    const window=closedDaily(bm?.candles??[],bm?.fetchedAt).map(bar=>vnDateFromUnix(bar.time)).filter(session=>session<=day).slice(-15);
    const availableAt=Math.min(Date.now(),Date.parse(day+'T23:59:59+07:00'));
    for(const symbol of supportedDisclosureSymbols) {
      const packet=active.data[symbol];
      if(!packet)continue;
      const events=dedupeDisclosureEvents(packet.documents.map(classifyDisclosure))
        .filter(item=>item.knownAt!=null&&item.knownAt<=availableAt);
      const incidents=events.filter(event=>event.adverse);
      let resilientEvent:string|null=null,eventSource:AttentionEventSource|null=null,knownAt:number|null=null,adverse=false;
      for(const event of incidents) {
        const reaction=disclosureReaction(event,{feeds,sectorSymbols:sector[symbol],asOf:day,laterEvents:events});
        if(!window.includes(reaction.firstSession??''))continue;
        adverse=true;
        if(reaction.standing!=='CONFIRMED')continue;
        resilientEvent=event.eventId;
        knownAt=event.knownAt;
        eventSource={label:event.label,url:event.evidence.officialUrl,page:event.evidence.page??null,
          evidence:event.evidence.sentence,standingSession:reaction.standingSession};
        break;
      }
      bySymbol.set(symbol,{ids:events.map(event=>event.eventId),adverse,
        coverage:packet.status==='has-reviewed'&&packet.sources.some(source=>source.status==='index-read'),resilientEvent,knownAt,eventSource});
    }
    return {ready:true,bySymbol};
  },[active,day,feeds,sector]);
  return {insights,active,sector};
}

export function CorporateMonitor({monitor,feeds,day,mode}:{monitor:ReturnType<typeof useCorporateAttention>;
  feeds:Record<string,Feed>;day:string;mode:'live'|'demo'}) {
  const [symbol,setSymbol]=useState<string>('KLB');
  const current=monitor.active?.data[symbol]??null;
  const error=monitor.active?.errors[symbol];
  const resilient=[...monitor.insights.bySymbol.entries()].filter(([,entry])=>entry.resilientEvent);
  return <section className="session-plan-group" aria-label="Sự kiện doanh nghiệp và phản ứng giá">
    <div className="session-plan-section-title"><div><h3>Sự kiện doanh nghiệp và phản ứng giá</h3>
      <p>{resilient.length?resilient.map(([code])=>code).join(', ')+' · có bằng chứng đang đứng vững trong mẫu.'
      :'Chưa đủ căn cứ để kết luận mã nào đang đứng vững sau sự kiện bất lợi gần đây trong phạm vi theo dõi.'}</p></div>
      <label>Tra công bố <select value={symbol} onChange={event=>setSymbol(event.target.value)}>
        {supportedDisclosureSymbols.map(code=><option key={code}>{code}</option>)}
      </select></label>
    </div>
    <p className="session-plan-muted">Thử nghiệm trên danh mục chính thức đã nối. Chậm/trả nợ, vào/gỡ cảnh báo và đối chiếu các bước chuyển đổi. Xem đoạn văn bản và ngày hiệu lực bên dưới.</p>
    {error?<p role="status">Chưa đủ căn cứ · {error}.</p>:<DisclosureEvidence symbol={symbol} data={current} mode={mode} feeds={feeds} sectorSymbols={monitor.sector[symbol]} asOf={day}/>}
  </section>;
}
