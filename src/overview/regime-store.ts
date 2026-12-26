// Giữ kết quả backtest gần nhất để thẻ mã đọc được, không phải chạy lại.
import {useSyncExternalStore} from 'react';
import type {Quote} from './market';
import type {regimeReport} from './regime-lab';

type Saved={quotes:Quote[];report:ReturnType<typeof regimeReport>}|null;
let saved:Saved=null;
const listeners=new Set<()=>void>();
export function saveRegime(next:Saved){saved=next;listeners.forEach(f=>f());}
export const useRegime=()=>useSyncExternalStore(f=>{listeners.add(f);return ()=>{listeners.delete(f);};},()=>saved,()=>saved);
