export const sizingKey='finlens.sizing-confirmation.v1';
type Inputs={capital:number;risk:number};
export function confirmedSizing(s:Inputs,text:string|null){
 try{
  const v=text&&JSON.parse(text);
  return !!v&&Number.isFinite(s.capital)&&s.capital>0&&Number.isFinite(s.risk)&&s.risk>0&&
   v.capital===s.capital&&v.risk===s.risk;
 }catch{return false;}
}
export function sizingConfirmed(s:Inputs){
 try{return confirmedSizing(s,localStorage.getItem(sizingKey));}catch{return false;}
}
