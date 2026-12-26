// Giải thích vì sao mã chưa mua được, lấy nguyên từ Scanner. Không tự đặt thêm điều kiện.
import {DECISIONS} from '../execution';
import type {Analysis} from '../model';

export function blockerOf(a:Analysis|undefined,final:boolean):string{
  if(!a)return 'Scanner chưa phân tích mã này.';
  // Cổng dữ liệu, thanh khoản được nêu trước; tối đa 2 ý cho dễ đọc.
  const gates=(a.scanGates??[]).slice(0,2).map(g=>g.detail);
  const reason=gates.length?gates.join('; '):a.reason;
  const label=a.decision==='BLOCKED'?'Đang vướng':DECISIONS[a.decision]??a.decision;
  return `${final?'':'Sơ bộ. '}${label}: ${reason}`;
}
