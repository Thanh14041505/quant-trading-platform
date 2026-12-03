import {fmt} from '../model';
import {SMART_PRESETS} from '../smart-filters';
import type {ReplayRuleProfile} from './rule-profile';

export function RuleProfile({profile:p}:{profile:ReplayRuleProfile}){
  const r=p.row,name=r&&SMART_PRESETS.find(rule=>rule.id===r.id)?.name;
  return <section className="panel">
    <h3>Hồ sơ chiến thuật Replay · {p.symbol}</h3>
    <p>{p.trials} tổ hợp · dữ liệu nghiên cứu {p.first} → {p.cut} · đối chiếu trigger phiên {p.date}.</p>
    {r&&<><h4>{name} · khung {r.frame}</h4>
      <p>Kỳ chọn có {r.trainTrades} lệnh, lãi bình quân {fmt(r.trainMean,2)}% mỗi lệnh.
      Kỳ kiểm tra từ {r.firstTest} có {r.trades} lệnh, lợi nhuận ròng {fmt(r.net,2)}%, drawdown {fmt(r.dd,2)}%.</p>
      <p>Bằng chứng lịch sử · {r.evidence}</p></>}
    <p className={p.alert?'positive':undefined}>{p.alert?'Đúng rule có bằng chứng lịch sử':p.note}</p>
  </section>;
}
