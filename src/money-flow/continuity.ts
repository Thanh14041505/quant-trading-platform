import {vnDateFromUnix} from '../quant/dates';
import type {ScanRelativePeriod, ScanRelativeReport} from '../workspace/scan-relative';
import {scanPeerComparison, type ScanPeerGroups} from '../workspace/scan-peer-groups';
import type {SectorContext} from '../workspace/sector-context';

interface FlowContinuityInput {
  symbol:string;
  asOf:number|null;
  scan:ScanRelativeReport;
  peerGroups:ScanPeerGroups;
  sectorContext:Pick<SectorContext,'wave'|'bySymbol'>;
}

/** Join evidence only when the Money Flow candle and the shared observations close on the same session. */
export function flowContinuity({symbol,asOf,scan,peerGroups,sectorContext}:FlowContinuityInput) {
  const day=asOf!==null && asOf>0 && asOf<8.64e12 ? vnDateFromUnix(asOf) : null;
  const sector=sectorContext.bySymbol[symbol];
  const industry=sector?.industry??null;
  const market=day && scan.asOf===day ? scan : undefined;
  const industryReport=industry && market ? peerGroups.reportFor(industry.id) : undefined;
  const sameDayWave=Boolean(day && sectorContext.wave.asOf===day);

  function read(period:ScanRelativePeriod) {
    const marketCoverage=market?.horizonCoverage[period];
    const industryCoverage=industryReport?.horizonCoverage[period];
    return {
      market:marketCoverage?.sessions.at(-1)===day ? scanPeerComparison(market,symbol,period) : null,
      industry:industryCoverage?.sessions.at(-1)===day ? scanPeerComparison(industryReport,symbol,period) : null,
      marketCoverage:marketCoverage?.sessions.at(-1)===day ? marketCoverage??null : null,
      industryCoverage:industryCoverage?.sessions.at(-1)===day ? industryCoverage??null : null,
    };
  }
  return {
    asOf:day, industry,
    industryWave:(sameDayWave && sector?.sector)||null,
    capWave:(sameDayWave && sector?.capWave)||null,
    horizons:{5:read(5),10:read(10),20:read(20)},
  };
}
