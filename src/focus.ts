import type {ResearchPolicy} from './decision/research-policy';
import {liquidity20,liquidityFloor} from './liquidity';
import {allLeading,profileLabel,playbookIsLead,playbookFamilies,familyIsLead,SMART_FAMILIES} from './strategy-profile';
import type {Analysis,Feed,Settings} from './model';
import {netRewardRisk,ticketEntry,decide} from './execution';
import type {BuyGate} from './execution';
import {detectRegime} from './quant/regime';
import {vnDateFromUnix} from './quant/dates';

export interface FocusTerm {label:string;points:number;max:number;ready:boolean;reason:string}
export interface FocusRead {symbol:string;strengthScore?:number|null;score:number;coverage:number;terms:FocusTerm[];eligible:boolean;exclusions:string[];gateDetails:BuyGate[];buy:'READY'|'PROBE'|'WAIT'|'NO_NEW';buyText:string;held:'REDUCE'|'PROTECT'|'HOLD'|'REVIEW';heldText:string;trigger:string;avgValue:number;rs20:number|null;rank:number|null}
const day=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'});
const days=(d:string,asOf:string)=>(Date.parse(asOf+'T12:00:00Z')-Date.parse(d+'T12:00:00Z'))/86400000;
export function focusRead(a:Analysis,benchmark:Feed|undefined,s:Settings,asOf=day(),marketRegime=a.row.regime,clock=a.feed.fetchedAt,experiment?:ResearchPolicy):FocusRead {
 const c=a.feed.candles,last=c.at(-1),b=a.technical.bands.D,price=a.row.price,primary=a.playbooks.find(p=>p.id===a.primaryId),t=a.ticket;
 const validSession=!!last&&vnDateFromUnix(last.time)===a.feed.sessionDate&&a.feed.sessionDate===benchmark?.sessionDate&&days(a.feed.sessionDate,asOf)>=0&&days(a.feed.sessionDate,asOf)<=3;
 const avgValue=liquidity20(a.feed,c,clock).avgValue20??0,minValue=liquidityFloor('entry',s.minValue*1e6);
 const window=(benchmark?.candles||[]).slice(-21),stocks=new Map(c.slice(-40).map(x=>[vnDateFromUnix(x.time),x.close]));
 const common=window.length===21&&window.every(x=>stocks.has(vnDateFromUnix(x.time))),first=window[0],end=window.at(-1);
 const base=first?stocks.get(vnDateFromUnix(first.time)):null,index=end?.close,indexBase=first?.close;
 const rs20=common&&last&&base&&index&&indexBase?(last.close/base/(index/indexBase)-1)*100:null;
 // Compare only the latest confirmed event per oscillator. Older opposite
 // events are not independent votes and cannot override a newer event.
 const divs=new Map<string,Analysis['research']['frames']['D']['divergences'][number]>();
 for(const d of a.research.frames.D.divergences){if(!last||d.confirmationTime>last.time)continue;const old=divs.get(d.indicator);if(!old||d.confirmedAt>old.confirmedAt||d.confirmedAt===old.confirmedAt&&d.kind.startsWith('bear'))divs.set(d.indicator,d);}
 const bull=[...divs.values()].some(d=>d.kind.startsWith('bull')),bearContext=[...divs.values()].some(d=>d.kind.startsWith('bear')&&price<=d.bPrice*1.005);
 // Giữ veto theo từng chỉ báo của b439079 đến khi có đối chứng ngoài mẫu.
 const bear=s.alphaDivUnified===true?!!a.bearVeto:bearContext&&((a.cmf??0)<0||b.maLoss);
 const setupPoints=b.maBase&&b.squeeze?25:a.technical.dgTest.length?20:a.row.smc?.bias==='BULL'&&a.row.smc.retestOk?20:b.squeeze||primary?.candidate&&(['BREAKOUT','TREND_CONTINUATION','PULLBACK','MA_RETEST','ICHI_RETEST'].includes(primary.id)||primary.id.startsWith('RULE_TRIGGER:'))?15:0;
 // TREND_CONTINUATION (CONT-1) cũng là nền breakout; thiếu nó thì Focus loại cả lệnh engine đã cho mua.
 const setupReason=b.maBase&&b.squeeze?'MA9 bám nền + BB D nén':a.technical.dgTest.length?`Test DG ${a.technical.dgTest.join('/')}, W/M có thể đang hình thành`:a.row.smc?.bias==='BULL'&&a.row.smc.retestOk?'SMC tăng và retest giữ cấu trúc':b.squeeze?'BB D nén, còn thiếu nền MA':primary?.candidate&&(['BREAKOUT','TREND_CONTINUATION','PULLBACK','MA_RETEST','ICHI_RETEST'].includes(primary.id)||primary.id.startsWith('RULE_TRIGGER:'))?'Playbook breakout/pullback đã nhận diện, dù BB có thể vừa bung':'Chưa có nền / retest nổi bật';
 const custom=!allLeading(s),leadRead=Object.entries(a.smartSnapshot?.reads.D??{}).filter(([id,r])=>r.ready&&r.buy&&familyIsLead(SMART_FAMILIES[id as keyof typeof SMART_FAMILIES]??[],s)),leadSetup=!!primary?.candidate||leadRead.length>0;
 const leadPoints=primary?.candidate?primary.score:leadRead.some(([,r])=>r.trigger)?90:leadRead.length?60:0,referencePlan=a.playbooks.filter(p=>p.candidate&&!playbookIsLead(p,s));
 const confirmed=['BUY_NOW','PROBE'].includes(a.decision),preparing=['WAIT_PRICE','WAIT_BREAKOUT','WAIT_CONFIRMATION'].includes(a.decision);
 const terms:FocusTerm[]=custom?[
  {label:'Thiết lập chủ đạo',points:Math.round(leadPoints*.4),max:40,ready:true,reason:profileLabel(s)+': '+(primary?.name??(leadRead.length?'điều kiện chuẩn bị/kích hoạt, chưa có ticket':'chưa có setup'))},
  {label:'Thiết lập tham khảo',points:Math.round(Math.max(0,...referencePlan.map(p=>p.score))*.1),max:10,ready:true,reason:'Lấy checklist cao nhất của các plan tham khảo có ứng viên; không cộng trùng số plan.'},
  {label:'Sức mạnh giá chung',points:a.strength?.score!=null?Math.round(a.strength.score*.2):0,max:20,ready:a.strength?.score!=null,reason:'20% điểm STRENGTH-1, giữ nguyên thang sức mạnh chung.'},
  {label:'Mức sẵn sàng thực thi',points:confirmed?20:preparing?10:0,max:20,ready:true,reason:confirmed?'Có ticket đủ điều kiện':preparing?'Còn chờ giá/xác nhận':'Chưa có ticket thực thi'},
  {label:'CMF tham khảo',points:a.cmf!=null&&a.cmf>=0?5:0,max:5,ready:a.cmf!=null,reason:'CMF không âm là bối cảnh, không định danh bên mua.'},
  {label:'RS20 tham khảo',points:rs20!=null&&rs20>0?5:0,max:5,ready:rs20!=null,reason:'RS20 dương so VNINDEX, không thay trigger chủ đạo.'},
 ]:[
  {label:'MA9/MA20',points:b.ma9!=null&&b.ma20!=null&&price>=b.ma20&&b.ma9>=b.ma20?20:0,max:20,ready:b.ma9!=null&&b.ma20!=null,reason:'Giá trên MA20 và MA9 ≥ MA20'},
  {label:'Nền BB / retest DG–SMC',points:setupPoints,max:25,ready:b.percentile!=null||setupPoints>0,reason:setupReason+'; chọn mức cao nhất, không cộng trùng'},
  {label:'CMF xác nhận cầu',points:a.cmf!=null&&a.cmf>=0?15:0,max:15,ready:a.cmf!=null,reason:'CMF20 ≥0; proxy giá–volume, không phải tiền tổ chức'},
  {label:'Phân kỳ xác nhận',points:bull&&!bearContext?10:0,max:10,ready:c.length>=40,reason:bear?'Phân kỳ âm chưa vô hiệu kèm dòng tiền âm / mất MA9: chặn mua mới':bearContext?'Phân kỳ âm còn hiệu lực là cảnh báo; chưa cộng điểm dương':bull?'Có phân kỳ dương D, chưa có âm xung đột':'Chưa có phân kỳ dương gần nhất'},
  {label:'Mức sẵn sàng thực thi',points:confirmed?20:preparing?10:0,max:20,ready:true,reason:confirmed?'Engine T+ xác nhận':preparing?'Có setup, còn chờ giá / kích hoạt':'Chưa có lệnh mua hợp lệ'},
  {label:'RS20 so VNINDEX',points:rs20!=null&&rs20>0?10:0,max:10,ready:rs20!=null,reason:'Lợi suất tương đối 20 phiên cùng ngày; >0 mới nhận điểm'},
 ];
 const score=terms.reduce((sum,x)=>sum+x.points,0),coverage=terms.filter(x=>x.ready).reduce((sum,x)=>sum+x.max,0);
 const exclusions:string[]=[],gateDetails:BuyGate[]=[];
 const exclude=(id:BuyGate['id'],detail:string,ruleId?:string,actual?:number,threshold?:number,unit?:string)=>{exclusions.push(detail);gateDetails.push({id,detail,ruleId,actual,threshold,unit});};
 const badData=!Number.isFinite(price)||price<=0||!Number.isFinite(avgValue)||last?.close!==price||a.row.status!=='OK'||!validSession||!a.hasBenchmark||marketRegime==='UNKNOWN';
 const dataText='Dữ liệu / thanh khoản gốc / benchmark chưa hợp lệ hoặc quá cũ.';
 if(badData)exclude('data',dataText);
 else if(a.decision==='BLOCKED')exclusions.push(dataText);
 if(rs20==null)exclude('data','Thiếu21 phiên chung để xác minh RS20; không nội suy.');
 if(!last||last.volume<=0)exclude('data','Phiên mới nhất không có khối lượng: chưa xét mua mới.');
 if(avgValue<minValue)exclude('liquidity',`GTGD20 dưới ${Math.round(minValue/1e9)} tỷ/ngày cho bộ ưu tiên.`,'FOCUS_LIQUIDITY',avgValue,minValue,'VND');
 if(!custom&&b.maLoss)exclude('veto','Hai phiên đóng dưới MA9: ưu tiên quản trị vị thế.');
 if(!custom&&bear)exclude('veto',s.alphaDivUnified!==true?'Phân kỳ âm D chưa vô hiệu kèm dòng tiền âm / mất MA9.':'Phân kỳ âm Composite còn hiệu lực kèm dòng tiền âm / mất MA9.');
 if(!custom&&a.technical.dgBroken.includes('D'))exclude('veto','DG ngày vừa gãy quá dung sai.');
 if(a.decision==='EXTENDED')exclude('plan','Kế hoạch đã chạy quá vùng mua: không mua đuổi.');
 const lowScore=score<60&&!experiment?.ignoreFocusScore;
 if(coverage<80||lowScore||(custom?!leadSetup:setupPoints<15)){
  exclusions.push('Chưa đủ điểm / độ phủ / nền để vào danh sách tập trung.');
  const gaps=[...(coverage<80?[`độ phủ ${coverage}/100, cần ≥80`]:[]),...(lowScore?[`điểm ${score}/100, cần ≥60`]:[]),...(custom?!leadSetup?['thiếu setup họ chủ đạo']:[]:setupPoints<15?[`điểm nền ${setupPoints}, cần ≥15`]:[])];
  gateDetails.push({id:'focus',ruleId:'FOCUS_REQUIREMENTS',detail:`Focus: ${gaps.join(' · ')}.`});
 }
 const permittedProbe=!!(experiment?.strongBearLeader??s.alphaExposure)&&s.allowCountertrend&&a.decision==='PROBE'&&primary?.countertrend;
 const freeze=!experiment?.ignoreMarketGates&&marketRegime==='STRONG_BEAR'&&!experiment?.ignoreMarketFreeze;
 const weak=(!experiment?.ignoreMarketGates&&marketRegime==='BEAR')||freeze;
 if(weak&&!permittedProbe)gateDetails.push({id:'policy',ruleId:marketRegime==='STRONG_BEAR'?'MARKET_FREEZE':'WEAK_MARKET_PROBE_ONLY',detail:marketRegime==='STRONG_BEAR'?'Focus tạm dừng mua mới khi VNINDEX giảm mạnh.':'Focus chỉ xét thăm dò khi VNINDEX yếu.'});
 const early=primary?.probeKind==='EARLY_SUPPORT'&&!!s.allowEarlyProbe&&(experiment?.ignoreMarketGates||marketRegime!=='BEAR'&&marketRegime!=='STRONG_BEAR')&&decide(primary,price,s).probeKind==='EARLY_SUPPORT';
 const requiredRR=t?.pricing?t.pricing.rules.rr:early?Math.max(1,Math.min(s.minRR,s.probeMinRR ?? 1)):s.minRR;
 const economicRoom=!!t&&(t.maxProfitBuyPrice==null||price<=t.maxProfitBuyPrice);
 const zone=ticketEntry(t);
 const executable=economicRoom&&!!t&&!!zone&&t.tp1>price&&price>=zone.low&&price<=zone.high&&t.shares>=100&&primary?.candidate&&(primary.triggerOk||early)&&(t.pricing?t.netRRNow??0:netRewardRisk(price,t.sl,t.tp1,s))>=requiredRR&&!primary?.blockers.length;
 let buy:FocusRead['buy']='WAIT',buyText='Chỉ theo dõi; chờ nến kích hoạt và ticket long/R:R hợp lệ, chưa mua theo điểm shortlist.';
 if(exclusions.length||freeze&&!permittedProbe){buy='NO_NEW';buyText=!experiment?.ignoreMarketGates&&marketRegime==='STRONG_BEAR'?'Tạm dừng mua mới theo bộ ưu tiên; chờ thị trường ổn định.':exclusions[0];}
 else if(a.decision==='PROBE'&&(early||s.allowCountertrend)&&executable){buy='PROBE';buyText=early?`Thăm dò tại hỗ trợ với 50% ngân sách rủi ro; R:R ròng tối thiểu ${requiredRR}. Chưa mua đầy đủ, chỉ gia tăng sau xác nhận và tính lại ticket.`:'Có thể xem xét thăm dò hồi / đảo chiều theo ticket hiện có; giữ mức ngân sách rủi ro giảm, không tự tăng vốn.';}
 else if(a.decision==='BUY_NOW'&&!weak&&executable){buy='READY';buyText='Có thể xem xét mở mua khi giá thực còn trong vùng và dưới giá mua tối đa; kiểm tra lại giá / khối lượng / khả năng bán T+.';}
 else if(weak){buyText='Thị trường yếu: chờ; chỉ xét thăm dò nếu engine cấp PROBE, đã bật thăm dò và ticket còn hợp lệ.';}
 else if(a.decision==='WAIT_PRICE'&&t&&zone)buyText=`Chờ pullback về ${Math.round(zone.low).toLocaleString('vi-VN')}–${Math.round(Math.min(t.high,t.maxBuyPrice)).toLocaleString('vi-VN')} đ rồi xác nhận giữ vùng; không mua đuổi.`;
 else if(a.decision==='LOW_REWARD')buyText='Biên lợi nhuận đến cản chính quá mỏng: chờ điểm vào tốt hơn hoặc vượt cản rồi retest; không mua chỉ vì R:R đẹp hoặc nới SL/TP.';
 else if(a.decision==='LOW_RR')buyText='R:R chưa đủ: chờ giá vào tốt hơn hoặc setup mới; không nâng TP để đạt điểm.';
 let held:FocusRead['held']='REVIEW',heldText='Kiểm tra hỗ trợ và SL gốc của lệnh đã mua; chưa đủ cơ sở khuyến nghị giữ nguyên hoặc gia tăng.';
 if(!validSession||a.row.status!=='OK'){heldText='Kiểm tra lại dữ liệu và thanh khoản trước khi quyết định; không dùng snapshot lỗi để ra lệnh.';}
 else if((!custom||primary&&playbookFamilies(primary).includes('MA'))&&b.maLoss||(!custom||primary&&playbookFamilies(primary).includes('SMC'))&&a.row.smc?.held==='CUT'||(!custom||primary&&playbookFamilies(primary).includes('DIVERGENCE'))&&bear&&(a.cmf??0)<0){held='REDUCE';heldText='Ưu tiên xem xét giảm rủi ro phần T+ khi cổ phiếu đã được phép bán; đối chiếu SL gốc. Không bình quân xuống hoặc mở short.';}
 else if(bearContext||b.maLoss||a.row.smc?.held==='CUT'||a.technical.strongResistance||weak){held='PROTECT';heldText=custom?'Bảo vệ lãi/vốn: có cảnh báo trái chiều; đối chiếu hỗ trợ của setup chủ đạo và SL gốc, chưa gia tăng chỉ vì điểm shortlist.':'Bảo vệ lãi/vốn: cân nhắc chốt từng phần tại cản nếu yếu, bám MA9 và SL đã lập; chưa gia tăng chỉ vì shortlist có điểm cao.';}
 else if(b.ma20!=null&&price>=b.ma20&&(a.cmf??-1)>=0){held='HOLD';heldText=custom?'Có thể theo dõi giữ khi setup chủ đạo và SL gốc còn hiệu lực; cảnh báo MA ngắn là tham khảo nếu MA không chủ đạo. Chưa tự động gia tăng.':'Có thể theo dõi giữ khi còn giữ hỗ trợ và SL gốc; giảm nếu hai phiên mất MA9 hoặc xuất hiện tín hiệu thoát. Chưa tự động gia tăng.';}
 return {symbol:a.row.symbol,strengthScore:a.strength?.score??null,score,coverage,terms,eligible:!exclusions.length,exclusions,gateDetails,buy,buyText,held,heldText,trigger:primary?.trigger||'Chờ breakout/retest có xác nhận; chưa có playbook kích hoạt.',avgValue,rs20,rank:null};
}
export function buildFocusReport(analyses:Analysis[],benchmark:Feed|undefined,s:Settings,{limit=10,asOf=day(),clock=Date.now(),experiment=undefined as ResearchPolicy|undefined}={}){
 const regime=benchmark&&days(benchmark.sessionDate,asOf)>=0&&days(benchmark.sessionDate,asOf)<=3?detectRegime(benchmark.candles).regime:'UNKNOWN',reads=analyses.map(a=>focusRead(a,benchmark,s,asOf,regime,clock,experiment));
 const shortlist=focusShortlist(reads,s,limit);
 const holdingReview=reads.filter(r=>['REDUCE','PROTECT'].includes(r.held)).sort((a,b)=>(a.held==='REDUCE'?0:1)-(b.held==='REDUCE'?0:1)||a.score-b.score||a.symbol.localeCompare(b.symbol));
 const marketText=regime==='UNKNOWN'?'Chưa có VNINDEX đủ dữ liệu: chưa mở mua theo bộ ưu tiên.':regime==='STRONG_BEAR'?'Thị trường giảm mạnh: ưu tiên giữ tiền và quản trị vị thế; shortlist chỉ để theo dõi.':regime==='BEAR'?'Thị trường yếu: hạn chế mở mới; chỉ xét PROBE đã được engine cho phép.':regime==='SIDEWAYS'?'Thị trường đi ngang: chọn lọc nền/retest, tránh mua đuổi; chỉ mở mới khi trigger và R:R đều đạt.':'Thị trường thuận hơn: có thể xem xét mua mới có chọn lọc khi ticket còn hiệu lực, vẫn tuân thủ ngân sách rủi ro.';
 return {reads,shortlist,holdingReview,regime,marketText,ready:shortlist.filter(r=>r.buy==='READY').length,probe:shortlist.filter(r=>r.buy==='PROBE').length,minValue:liquidityFloor('entry',s.minValue*1e6)};
}

export function focusShortlist(reads:FocusRead[],s:Settings,limit=10){
 const priority={READY:3,PROBE:2,WAIT:1,NO_NEW:0};
 const shortlist=reads.filter(r=>r.eligible).sort((a,b)=>priority[b.buy]-priority[a.buy]||(allLeading(s)?(b.strengthScore??-1)-(a.strengthScore??-1):b.score-a.score)||b.score-a.score||(b.strengthScore??-1)-(a.strengthScore??-1)||(b.rs20??-Infinity)-(a.rs20??-Infinity)||b.avgValue-a.avgValue||a.symbol.localeCompare(b.symbol)).slice(0,Math.max(1,Math.min(20,limit))).map((r,i)=>({...r,rank:i+1}));
 return shortlist;
}
