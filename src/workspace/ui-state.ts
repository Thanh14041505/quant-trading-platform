export const SCANNER_TABS=['summary','plans','list','confluence','signals','health','changes','activity','turns'] as const;
export function readUi<T>(key:string,fallback:T,valid:(value:unknown)=>value is T):T {
 try{const v=JSON.parse(localStorage.getItem('tplus.ui.'+key)??'null');return valid(v)?v:fallback;}catch{return fallback;}
}
export function writeUi(key:string,value:unknown){try{localStorage.setItem('tplus.ui.'+key,JSON.stringify(value));}catch{/* UI preferences must never stop a calculation. */}}
export const scannerTabFromHash=(hash:string)=>hash.startsWith('#scanner-')&&SCANNER_TABS.some(t=>t===hash.slice(9))?hash.slice(9):null;
export const savedScannerTab=()=>readUi('scannerTab','summary' as string,(v):v is string=>typeof v==='string'&&SCANNER_TABS.includes(v as typeof SCANNER_TABS[number]));
export const DESK_ATTENTION_HASH='#desk-attention';
export const screenFromHash=(hash:string,fallback='overview')=>hash==='#overview'||hash==='#opportunities'||hash.startsWith('#opportunities?')?'overview':hash==='#recommend'?'recommend':hash==='#structure'?'structure':hash==='#institutional'?'institutional':(hash==='#desk'||hash==='#desk-watch'||hash===DESK_ATTENTION_HASH)?'desk':(hash==='#strategy-lab'||hash.startsWith('#strategy-lab?'))?'backtest':hash==='#money-flow'?'flow':(hash==='#market-map'||hash.startsWith('#map-stock-'))?'map':hash==='#hold'?'hold':(hash==='#backtest'||hash.startsWith('#backtest?'))?'backtest':hash.startsWith('#stock-')||hash.startsWith('#scanner-')?'scanner':fallback;
export const savedScreen=()=>{const screen=readUi('screen','overview' as string,(v):v is string=>typeof v==='string'&&['overview','scanner','recommend','structure','institutional','desk','strategy','flow','map','hold','backtest'].includes(v));return screen==='strategy'?'backtest':screen;}
