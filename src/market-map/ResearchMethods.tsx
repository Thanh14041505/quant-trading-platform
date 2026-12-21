import {useId} from 'react';
import type {Playbook, WatchLevel} from '../execution';
import {closedFrameSeries} from '../hold/technical.mjs';
import {SCENARIOS} from '../market-context';
import {methodFitFromRanks, methodFitDifference, methodReadiness, rankByMethodFit, type MethodRank} from '../method-fit';
import {fmt, price, type Analysis} from '../model';
import {vnDateFromUnix} from '../quant/dates';
import {computeTf} from '../quant/ichimoku';
import type {Regime} from '../quant/types';
import {SMART_PRESETS} from '../smart-filters';
import type {profileMatch} from '../strategy-lab/profiles';
import {FAMILY_LABELS, playbookFamilies} from '../strategy-profile';

const ruleNames = new Map(SMART_PRESETS.map(preset => [preset.id, preset.name]));
const markets: Record<Regime,string> = {STRONG_BULL:'tăng mạnh',BULL:'tăng',SIDEWAYS:'đi ngang',BEAR:'giảm',STRONG_BEAR:'giảm mạnh',UNKNOWN:'thiếu dữ liệu'};

function researchPlans(a: Analysis) {
  return a.playbooks
    .filter(plan => plan.id !== 'BREAKOUT' || a.feed.candles.length > 20)
    .map(plan => a.methodVariants?.find(variant => variant.id === plan.id) ?? plan);
}

export function researchMethodFit(a?: Analysis) {
  return methodFitFromRanks(researchRanks(a));
}

function researchRanks(a?: Analysis): MethodRank[] {
  return a ? rankByMethodFit(researchPlans(a), {}, a.marketContext) : [];
}

function leadingPlans(ranked: MethodRank[]) {
  const first = ranked[0];
  return first ? ranked.filter(item => methodFitDifference(first, item) === null).map(item => item.plan) : [];
}

export function researchMethodLeaders(a?: Analysis): Playbook[] {
  return leadingPlans(researchRanks(a));
}

function validLevels(plan: Playbook) {
  return (plan.watchLevels ?? []).filter(level => Number.isFinite(level.value) && level.value > 0);
}

export function researchMethodLevels(a?: Analysis): WatchLevel[] {
  return [...new Map(researchMethodLeaders(a).flatMap(validLevels)
    .map(level => [`${level.frame}:${level.label}:${level.value}`, level])).values()];
}

function ObservedMethod({plan, provisional}: {plan: Playbook; provisional: boolean}) {
  const checks = plan.evidence.filter(check => check.role !== 'context');
  const passed = checks.filter(check => check.ok);
  const remaining = checks.filter(check => !check.ok);
  const levels = validLevels(plan);
  const ruleEvidence = plan.ruleId ? plan.thesis : undefined;
  const setupState = methodReadiness(plan);
  const higher = [...new Set(levels.map(level => level.frame).filter(frame => frame !== 'D'))];
  const usesProvisionalTrigger = provisional && !plan.ruleId;
  return <div className="research-method-read">
    <p className="research-method-meta">Kiểm tra trên D{higher.length > 0 && ` · tham chiếu ${higher.join('/')}`} · {playbookFamilies(plan).map(family => FAMILY_LABELS[family]).join(' · ')}</p>
    {ruleEvidence ? <p>{ruleEvidence}</p> : <p><strong>Bằng chứng trên đồ thị</strong> · {passed.map(check => check.label).join(' · ')}</p>}
    {levels.length > 0 && <p><strong>Mốc theo dõi</strong> · {levels.map(level => `${level.label} ${price(level.value)}`).join(' · ')} nghìn VNĐ</p>}
    {remaining.length > 0 && <p className="amber-text"><strong>{setupState === 'forming' ? 'Chờ hình thành setup' : 'Chờ xác nhận'}</strong> · {remaining.map(check => check.label).join(' · ')}</p>}
    {setupState === 'waiting' && !remaining.length && <p className="amber-text"><strong>Chờ kích hoạt</strong> · {plan.trigger}</p>}
    {setupState === 'confirmed' && (usesProvisionalTrigger ? <p className="amber-text">Điều kiện đang tạm đạt trong phiên. Kiểm tra lại khi nến D chốt.</p>
      : <p className="positive">Điều kiện kỹ thuật đã đạt{plan.signalSession ? ` · ${plan.signalSession}` : ''}</p>)}
    {!plan.ruleId && plan.trigger && (setupState === 'confirmed' || !!remaining.length) && <details>
      <summary>Điều kiện kiểm tra</summary>
      <p>{plan.trigger}</p>
    </details>}
  </div>;
}

function ClosedMarketContext({a}: {a: Analysis}) {
  const c = a.marketContext;
  if (!c) return <p className="research-method-meta">Chưa có bối cảnh VNINDEX và xu hướng đa khung cùng phiên.</p>;
  const rs = [c.rs20 == null ? null : `RS20 ${fmt(c.rs20,2)}%`, c.rs60 == null ? null : `RS60 ${fmt(c.rs60,2)}%`].filter(Boolean).join(' · ');
  return <>
    <p><strong>{SCENARIOS[c.scenario]}</strong> · VNINDEX {markets[c.market]}{rs && ` · ${rs}`}</p>
    <p className="research-method-meta">Bối cảnh đã chốt {c.asOf ?? 'chưa rõ phiên'} · D {c.d.toLowerCase()} · W {c.w.toLowerCase()} · M {c.m.toLowerCase()}</p>
  </>;
}

function compareReason(leader: MethodRank, other: MethodRank) {
  switch (methodFitDifference(leader, other)) {
    case 'setup': return 'Còn thiếu điều kiện hình thành setup.';
    case 'lead': return `Bằng chứng dẫn dắt đạt ${fmt(100 * other.lead,0)}% trọng số, thấp hơn ${fmt(100 * leader.lead,0)}% của phương pháp chính.`;
    case 'context': return 'Bằng chứng dẫn dắt ngang nhau, bối cảnh đang ưu tiên phương pháp ở trên.';
    case 'confirm': return `Bằng chứng xác nhận đạt ${fmt(100 * other.confirm,0)}% trọng số, thấp hơn ${fmt(100 * leader.confirm,0)}% của phương pháp chính.`;
    default: return '';
  }
}

function OtherMethods({ranked}: {ranked: MethodRank[]}) {
  const first = ranked[0];
  if (!first) return null;
  const alternatives = ranked.filter(item => methodFitDifference(first, item) !== null).slice(0,3);
  if (!alternatives.length) return null;
  const describe = (item: MethodRank) => {
    const unmet = item.plan.evidence.find(e => e.role === 'lead' && !e.ok) ?? item.plan.evidence.find(e => e.role === 'confirm' && !e.ok);
    return <p key={item.plan.id}><strong>{item.plan.name}</strong> · {compareReason(first,item)} {unmet && `Còn chờ ${unmet.label}.`}</p>;
  };
  return <div className="research-method-confirm">
    <h4>{first.plan.candidate ? 'Vì sao phương pháp khác xếp sau' : 'Các setup cũng đang chờ'}</h4>
    {describe(alternatives[0])}
    {alternatives.length > 1 && <details><summary>Xem thêm phương pháp</summary>{alternatives.slice(1).map(describe)}</details>}
  </div>;
}

function WeeklyCloud({a}: {a: Analysis}) {
  const {bars} = closedFrameSeries(a.feed.candles, 'W', a.feed.fetchedAt);
  const last = bars.at(-1);
  if (!last) return null;
  const cloud = computeTf(bars, a.technical.config);
  if (cloud.cloudTop == null || cloud.cloudBot == null) return null;
  const position = cloud.aboveCloud ? 'trên' : cloud.belowCloud ? 'dưới' : 'trong';
  return <p><strong>Bối cảnh tuần</strong> · Nến W {vnDateFromUnix(last.time)} đóng {position} Kumo {price(cloud.cloudBot)}–{price(cloud.cloudTop)} nghìn VNĐ.</p>;
}

function Confirmations({a, leaders, fit}: {a: Analysis; leaders: Playbook[]; fit: NonNullable<ReturnType<typeof researchMethodFit>>}) {
  if (!fit.candidate) return null;
  const leadFamilies = new Set(leaders.flatMap(playbookFamilies));
  const maFlow = a.smartSnapshot?.reads.D.MA_FLOW;
  const maEvidence = !leadFamilies.has('MA') && maFlow?.ready && maFlow.trigger && maFlow.anchor != null ? maFlow : null;
  const another = researchPlans(a).find(plan => fit.supporting.includes(plan.name)
    && plan.evidence.every(check => check.role === 'context' || check.ok)
    && playbookFamilies(plan).every(family => !leadFamilies.has(family) && (!maEvidence || family !== 'MA')));
  const anotherEvidence = another?.ruleId ? another.thesis : another?.evidence.find(check => check.ok && check.role === 'confirm')?.label;
  if (!maEvidence && !another) return null;
  const flow = a.moneyFlow.reads.D20.cmf;
  return <div className="research-method-confirm">
    <h4>Đồng thuận bổ sung</h4>
    {maEvidence && <p><strong>MA-flow</strong> · Nến D đã chốt {maEvidence.knownAt} test và giữ MA tại {price(maEvidence.anchor)} nghìn VNĐ, MA50 tăng, CMF20 {flow != null && flow > 0 ? `+${fmt(flow, 2)}` : 'dương'}.</p>}
    {another && <p><strong>{another.name}</strong>{anotherEvidence ? ` · ${anotherEvidence}` : ''}</p>}
  </div>;
}

interface Props {
  a?: Analysis;
  profile?: { match?: ReturnType<typeof profileMatch>; cut?: string };
  profileError?: string;
  loading?: boolean;
  missing?: string;
}

export function ResearchMethods({a, profile, profileError, loading, missing}: Props) {
  const titleId = useId();
  const historyId = useId();
  const ranked = researchRanks(a);
  const fit = methodFitFromRanks(ranked);
  const leaders = leadingPlans(ranked);
  const row = a ? profile?.match?.row : undefined;
  return <div className="research-methods">
    <section className="panel research-method" aria-labelledby={titleId}>
      <h2 id={titleId}>Phương pháp theo đồ thị</h2>
      {a ? <>
        <p className="research-method-meta">Phiên đồ thị {a.feed.sessionDate} · {a.moneyFlow.excludedIntraday ? 'nến D chưa chốt' : 'nến D đã chốt'}</p>
        <ClosedMarketContext a={a} />
        {fit ? <>
          <h3>{fit.candidate ? fit.tied.length ? 'Đồng hạng theo checklist' : fit.name : 'Chưa có phương pháp đủ rõ'}</h3>
          {!fit.candidate && <p className="muted">Các phương pháp gần nhất còn thiếu điều kiện hình thành setup{fit.tied.length ? ' và đang đồng hạng' : ''}.</p>}
          {leaders.length > 1 ? leaders.map((plan,index) => <details key={plan.id} open={index === 0}>
            <summary><strong>{plan.name}</strong></summary>
            <ObservedMethod plan={plan} provisional={a.moneyFlow.excludedIntraday} />
          </details>) : leaders.map(plan => <div key={plan.id}>
            {!fit.candidate && <h4>{plan.name}</h4>}
            <ObservedMethod plan={plan} provisional={a.moneyFlow.excludedIntraday} />
          </div>)}
          {leaders.some(plan => playbookFamilies(plan).includes('ICHIMOKU')) && <WeeklyCloud a={a} />}
          <Confirmations a={a} leaders={leaders} fit={fit} />
          <OtherMethods ranked={ranked} />
        </> : <p>Chưa đủ bằng chứng về xu hướng, vùng giá và nến xác nhận để xếp phương pháp.</p>}
      </> : <p role={loading ? 'status' : undefined}>{loading ? 'Đang đọc cấu trúc giá…' : missing || 'Cần dữ liệu giá để đánh giá phương pháp.'}</p>}
    </section>
    <section className="panel research-history" aria-labelledby={historyId}>
      <h2 id={historyId}>Bằng chứng lịch sử trên mã</h2>
      {row ? <>
        <h3>{ruleNames.get(row.id) ?? row.id} · {row.frame}</h3>
        <p className="research-method-meta">Rule đứng đầu kỳ chọn · {row.id}</p>
        <p><strong>{row.evidence}</strong></p>
        <dl className="research-history-stats">
          <div><dt>Lệnh ngoài mẫu</dt><dd>{row.trades}</dd></div>
          <div><dt>Lợi nhuận ròng</dt><dd className={row.net < 0 ? 'negative' : row.net > 0 ? 'positive' : undefined}>{fmt(row.net, 2)}%</dd></div>
          {Number.isFinite(row.dd) && <div><dt>Sụt giảm tối đa</dt><dd>{fmt(row.dd, 2)}%</dd></div>}
        </dl>
        <p className="research-method-meta">Ngoài mẫu từ {row.firstTest} đến {profile?.cut ?? 'ngày chốt hồ sơ'}.</p>
        <p className="research-method-meta">{profile?.match?.note && `${profile.match.note} · `}Mốc đối chứng chưa được lưu trong hồ sơ này.</p>
      </> : <p role={loading ? 'status' : undefined}>
        {loading ? 'Đang đối chiếu hồ sơ…' : profileError || (a ? profile?.match?.note || 'Chưa có hồ sơ đúng cấu hình.' : 'Cần dữ liệu giá để đối chiếu hồ sơ của mã.')}
      </p>}
      {a && !row && <p className="research-method-meta">Xem hồ sơ trong Backtest Lab → Ma trận → Hồ sơ chiến thuật từng mã.</p>}
    </section>
  </div>;
}
