import type {Candle} from '../../src/quant/types';
/** Synthetic unit fixture only. Not observed market data or performance evidence. */
export function dryupFixture():Candle[]{
 const c=Array.from({length:340},(_,i)=>{const close=i<220?15000:10500+Math.sin((i-220)*Math.PI/10)*500;return {time:Date.parse('2024-01-01')/1000+i*86400,open:close-10,high:close+120,low:close-120,close,volume:1e6};});
 for(let i=291;i<=295;i++)c[i]={...c[i],open:10055,close:10060,low:9950,high:10120,volume:2e5};
 c[297]={...c[297],open:10040,close:10220,high:10300,low:10000,volume:1.3e6};
 return c;
}
