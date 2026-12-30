import {classifyForm, fundamentalScore, valuation} from '../hold/engine.mjs';
import {cyclical,livePolicy,sectorEvidence} from '../hold/sector-evidence.mjs';
import {isFundFresh} from '../hold/fresh.mjs';
import {vnDateFromUnix} from '../quant/dates';

/**
 * Cho P/E, P/B trễ tối đa 2 phiên so với giá. Định giá được tính TRỌN tại ngày của P/E, P/B (vday):
 * giá, multiple và phép kiểm giá/EPS cùng một ngày, không lấy giá mới chia cho số cũ.
 */
function atRatioDate(bundle, feed, day) {
  const vday = [bundle.ratios?.pe?.date, bundle.ratios?.pb?.date].filter(d => isFundFresh(d, day)).sort().at(-1);
  if (!vday || !bundle.quote) return bundle;
  if (bundle.quote.date === vday) return bundle;
  const close = feed?.candles?.find(c => vnDateFromUnix(c.time) === vday)?.close;
  return close > 0 ? {...bundle, quote: {...bundle.quote, date: vday, price: close}} : bundle;
}

// Pre-batch snapshots can establish generic quality for non-cyclicals only.
function legacyQuality(fund,val,policy){
  const financial=['bank','broker','insurance'].includes(policy.id);
  return [
    ...(val.eps<=0?['EPS không dương']:[]),
    ...(val.bvps<=0?['BVPS không dương']:[]),
    ...(fund.roe<.15?['ROE dưới 15%']:[]),
    ...(fund.roa<(financial?.01:.05)?[`ROA dưới ${financial?1:5}%`]:[]),
  ];
}

// Chỉ so trong cùng ngành; mỗi mã định giá tại ngày P/E, P/B của nó (peer phải cùng ngày đó).
export function holdEvidence(companies, membership, feeds, day, missing = {}, applied = {}) {
  /** @type {Record<string, import("./engine").HoldEvidence>} */
  const result = {};
  const groups = new Map();
  const rows = Object.values(companies).map(b => atRatioDate(b, feeds[b.symbol], day)).filter(b => {
    if (isFundFresh(b.quote?.date, day)) return true;
    missing[b.symbol] = 'Giá Finfo '+(b.quote?.date || 'thiếu')+' · cần phiên '+(day||'đã quét');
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
    const vday = bundle.quote.date;
    const close = vday === day ? feed?.candles.at(-1)?.close : feed?.candles.find(c => vnDateFromUnix(c.time) === vday)?.close;
    if (feed?.sessionDate !== day || !(bundle.quote.price > 0) || !(Math.abs(close / bundle.quote.price - 1) <= .03)) {
      missing[symbol] = 'Giá Finfo và giá quét khác ngày hoặc lệch quá 3%'; continue;
    }
    const form = classifyForm(bundle, industry);
    const policy = livePolicy(symbol, industry?.name, form);
    if (!policy) { missing[symbol] = 'Chưa xác định thước đo định giá theo ngành'; continue; }
    const val = valuation(bundle, groups.get(industry?.id + ':' + form) || [], vday);
    const fund = fundamentalScore(bundle, val, form, vday);
    const metric = policy.metric, historical = val.stats[metric];
    applied[symbol] = metric;
    const hist = [historical[5], historical[3]].find(x => x.ready && x.median > 0);
    const useP25=cyclical(policy)&&hist?.p25>0;
    const reference = useP25?hist.p25:hist?.median ?? val[metric === 'pe' ? 'peerPE' : 'peerPB'];
    const date=bundle.ratios?.[metric]?.date;
    const denominator=val[metric==='pe'?'eps':'bvps'];
    const limited=denominator==null&&val[metric]>0&&date===vday;
    if (!val[metric+'Check']?.ready&&!limited) {
      missing[symbol] = date && date !== vday ? metric.toUpperCase()+' ngày '+date+' · giá ngày '+vday : val[metric+'Check'].reason;
      continue;
    }
    if (!(reference > 0)) { missing[symbol]='Thiếu trung vị lịch sử 3–5 năm hoặc ít nhất 3 mã so sánh'; continue; }
    const evidence=sectorEvidence(policy,{bundle,val,fund},vday,hist?.percentile);
    const legacy=!bundle.fiscalDetails&&!bundle.fiscalPeriods&&!bundle.partial&&!cyclical(policy)&&!limited;
    if(legacy&&![fund.roe,fund.roa,val.eps,val.bvps].every(Number.isFinite)){
      missing[symbol]='Thiếu báo cáo còn hiệu lực · đồng bộ lại cơ bản';continue;
    }
    const qualityFailures=legacy?legacyQuality(fund,val,policy):evidence.failures;
    if(limited)qualityFailures.push('Chỉ theo dõi multiple · thiếu EPS hoặc BVPS để kiểm tra giá');
    result[symbol] = {
      quality: qualityFailures.length === 0, qualityFailures,
      sectorName:industry?.name??policy.name,cycle:evidence.cycle?.label,
      qualityText:legacy?'ROE và ROA từ bản lưu cũ':evidence.basis,
      receivedAt: bundle.fetchedAt, ratio: val[metric] / reference, metric, multiple: val[metric], reference,
      valueCeiling: limited?null:reference * denominator,
      basis: hist ? (useP25?'P25 ':'trung vị ')+hist.years+' năm' : 'trung vị '+val.peerN[metric]+' mã cùng ngành',
      roe: fund.roe, roa: fund.roa, day, ratioDate: vday,
      balance:{bank:policy.id==='bank',debtEquity:evidence.inputs.debtEquity??null,
        npl:evidence.inputs.npl??null,llr:evidence.inputs.llr??null},
    };
  }
  return result;
}
