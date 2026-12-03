import {classifyForm, fundamentalScore, valuation} from '../hold/engine.mjs';
import {resolveSector} from '../cycle/sector.mjs';

// Only compare companies on a common price date and within a known industry.
export function holdEvidence(companies, membership, feeds, day, missing = {}, applied = {}) {
  /** @type {Record<string, import("./engine").HoldEvidence>} */
  const result = {};
  const groups = new Map();
  const rows = Object.values(companies).filter(b => {
    if (b.quote?.date === day && day) return true;
    missing[b.symbol] = 'Giá Finfo '+(b.quote?.date || 'thiếu')+' · cần phiên '+day;
    return false;
  });
  for (const bundle of rows) {
    const industry = membership[bundle.symbol];
    if (!industry) continue;
    const key = industry.id + ':' + classifyForm(bundle, industry);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(bundle);
  }
  for (const bundle of rows) {
    const {symbol} = bundle, industry = membership[symbol], feed = feeds[symbol];
    if (feed?.sessionDate !== day || !(bundle.quote.price > 0) ||
        !(Math.abs(feed.candles.at(-1)?.close / bundle.quote.price - 1) <= .03)) { missing[symbol] = 'Giá Finfo và giá quét khác ngày hoặc lệch quá 3%'; continue; }
    const form = classifyForm(bundle, industry);
    const policy = resolveSector(symbol, industry?.name, form);
    if (!policy) { missing[symbol] = 'Chưa xác định thước đo định giá theo ngành'; continue; }
    const val = valuation(bundle, groups.get(industry?.id + ':' + form) || [], day);
    const fund = fundamentalScore(bundle, val, form, day);
    const metric = policy.metric, historical = val.stats[metric];
    applied[symbol] = metric;
    const hist = [historical[5], historical[3]].find(x => x.ready && x.median > 0);
    const reference = hist?.median ?? val[metric === 'pe' ? 'peerPE' : 'peerPB'];
    if (!val[metric+'Check']?.ready) {
      const asOf = bundle.ratios?.[metric]?.date;
      missing[symbol] = asOf && asOf !== day ? metric.toUpperCase()+' ngày '+asOf+' · giá ngày '+day : val[metric+'Check'].reason;
      continue;
    }
    if (!(reference > 0)) { missing[symbol]='Thiếu median lịch sử 3–5 năm hoặc ít nhất 3 mã so sánh'; continue; }
    if (![fund.roe,fund.roa,val.eps,val.bvps].every(Number.isFinite)) {
      missing[symbol]='Thiếu ROE, ROA, EPS hoặc BVPS còn hiệu lực'; continue;
    }
    const financial = ['bank','broker','insurance'].includes(policy.id);
    const qualityFailures = [
      ...(val.eps <= 0 ? ['EPS không dương'] : []),
      ...(val.bvps <= 0 ? ['BVPS không dương'] : []),
      ...(fund.roe < .15 ? ['ROE dưới 15%'] : []),
      ...(fund.roa < (financial ? .01 : .05) ? [`ROA dưới ${financial ? 1 : 5}%`] : []),
    ];
    result[symbol] = {
      quality: qualityFailures.length === 0, qualityFailures,
      receivedAt: bundle.fetchedAt, ratio: val[metric] / reference, metric, multiple: val[metric], reference,
      valueCeiling: reference * val[metric === 'pe' ? 'eps' : 'bvps'],
      basis: hist ? 'median '+hist.years+' năm' : 'median '+val.peerN[metric]+' mã cùng ngành',
      roe: fund.roe, roa: fund.roa, day,
    };
  }
  return result;
}
