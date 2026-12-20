import type {Feed} from '../model';
import type {ForwardSignal} from '../signal-events/forward';
import {vnDateFromUnix as day} from '../quant/dates';
import {closedDaily} from '../money-flow/pack';
import {forwardCases,runSetupEvidence} from './setup-evidence';

export interface ForwardEvidenceRequest {
 records:ForwardSignal[];feeds:Record<string,Feed>;asOf:string;
}
self.onmessage=(event:MessageEvent<ForwardEvidenceRequest>)=>{
 try{
  const {records,feeds,asOf}=event.data;
  const index=feeds.VNINDEX;
  if(!index)throw Error('Cần VNINDEX đã chốt để đối chiếu cửa sổ.');
  const cases=forwardCases(records);
  const days=closedDaily(index.candles,index.fetchedAt).map(b=>day(b.time));
  self.postMessage({report:runSetupEvidence(cases,feeds,days,asOf,'FORWARD',records.length-cases.length)});
 }catch(error){self.postMessage({error:String(error instanceof Error?error.message:error)});}
};
