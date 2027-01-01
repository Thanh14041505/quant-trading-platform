import {studyPolicySeries} from '../decision/policy-series';
import {boardFor} from '../entry-pricing';
import {observe,attachPolicies} from './opportunities.mjs';

export function opportunityStudy(input,progress=()=>{},preview=()=>{},analyzing){
 const {feeds,scope,settings,membership,from,to,demo}=input;
 if(!scope.length)throw Error('Chưa chọn mã trong rổ.');
 if(!demo&&!input.quick&&scope.some(s=>feeds[s]?.priceBasis!=='ADJUSTED_OHLC'||/demo/i.test(feeds[s]?.source)))throw Error('Cần giá thật đã xác minh.');
 const observed=observe(input);
 if(demo||input.quick)return observed;
 preview(observed);
 const exchanges=Object.fromEntries(scope.map(s=>[s,boardFor(settings,s,to)]));
 const result=studyPolicySeries({comparison:'OPPORTUNITIES',archive:{feeds,scope,membership,exchanges},settings,
  range:{from,to,capital:settings.capital,economics:'ADJUSTED_RECONSTRUCTED'}},progress,undefined,analyzing);
 return attachPolicies(observed,result);
}
