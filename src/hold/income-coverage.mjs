import {metricValue,classifyForm} from './engine.mjs';
import {released} from './publication.mjs';

export function incomeCoverage(bundle,read,industry){
  const asOf=read.day;
  const f=bundle?.fiscalDetails;
  const financial=classifyForm(bundle,industry);
  const bank=financial==='BANK';
  const corporate=!bank&&!['SECURITIES','INSURANCE'].includes(financial);
  function value(key){
    if(f?.conflicts?.includes(key))return null;
    if(released(f,asOf)&&Date.parse(asOf)-Date.parse(f.date)<=200*864e5&&Number.isFinite(f.values?.[key]))
      return f.values[key];
    return metricValue(bundle,key,asOf);
  }
  const eps=value('eps');
  const payout=eps>0&&read.cash12>0?read.cash12/eps:null;
  const percent=n=>Number.isFinite(n)?(n*100).toFixed(1)+'%':'—';
  const debt=value('debtEquity'),flow=value('cfoTTM');
  const details=bank?'Nợ xấu '+percent(value('npl'))+' · Bao phủ '+percent(value('llr')):
    corporate?'CFO/DT TTM '+percent(flow)+' · Nợ vay/vốn chủ '+(debt==null?'—':debt.toFixed(2)+'×'):
    'ROE '+percent(value('roe'));
  const caution=payout>1||eps!=null&&eps<=0||corporate&&flow!=null&&flow<=0;
  const text='Tiền 12 tháng / EPS TTM ≈ '+percent(payout)+' · '+details+
    (caution?' · Kiểm tra nguồn chi trả.':'')+(read.special12>0?' · Có khoản đặc biệt.':'');
  return {text,corporate,payout,caution};
}

// Values from annual cash-flow statements in the same currency and scale.
export function cashCoverage(text,year){
  const rows=text.trim().split(/\r?\n/).map(line=>line.trim().split(/[,;\s]+/));
  const years=new Set();
  let free=0,paid=0;
  for(const row of rows){
    const [y,cfo,capex,cash]=row.map(Number);
    if(row.length!==4||row.some(x=>!x||!Number.isFinite(Number(x)))||!Number.isInteger(y)||
       y>=year||y<year-3||years.has(y)||capex<0||cash<0)return null;
    years.add(y);
    free+=cfo-capex;
    paid+=cash;
  }
  return years.size===3&&paid>0?free/paid:null;
}
