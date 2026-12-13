import type {TechnicalContext} from './technical-context';

export function TechnicalEvidence({context:t,title='Hợp lưu kỹ thuật'}:{context:TechnicalContext;title?:string}){
  return <details className="technical-evidence">
    <summary>{title} · {t.label}</summary>
    <small>{t.maText} · {t.bbText}</small>
    <small>{t.cloudText}</small>
    {t.divergences.map(d=><small key={d}>{d} · cùng hai điểm xoay của mẫu</small>)}
    {t.opposite.map(d=><small className="negative" key={d}>{d} · ngược chiều mẫu</small>)}
  </details>;
}
