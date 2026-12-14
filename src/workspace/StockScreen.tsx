import {useMemo,type ComponentProps} from 'react';
import type {Analysis,Feed,Settings} from '../model';
import {settingsKey} from '../desk/settings-key';
import {StockStudy} from '../market-map/StockStudy';
import {DecisionTrace} from '../recommend/DecisionTrace';
import {StructureCase} from '../recommend/StructureSetups';
import type {StructureConfluenceRow} from '../recommend/structure-confluence';
import {buildRecommendations,scannerSignal} from '../recommend/engine';
import {ScanRelativeEvidence} from './ScanRelativeEvidence';
import type {ScanRelativeReport} from './scan-relative';

interface Props extends Pick<ComponentProps<typeof StockStudy>,'profile'|'profileError'|'sectorContext'|'jumpToChart'> {
  active:Analysis;
  feeds:Record<string,Feed>;
  settings:Settings;
  mode:'live'|'demo';
  requestedChartSetup?:StructureConfluenceRow;
  scanStrength:ScanRelativeReport;
}

export default function StockScreen({active,feeds,settings,mode,requestedChartSetup,scanStrength,
  profile,profileError,sectorContext,jumpToChart}:Props){
 // The T+ gates are per symbol. Use the same engine and price inputs as the recommendation table.
 const activeExecution=useMemo(()=>active&&active.analysisSettingsKey===settingsKey(settings)&&active.feed===feeds[active.row.symbol]?buildRecommendations([active],feeds,settings,undefined,mode)
  .tplusExecution.get(active.row.symbol):undefined,[active,feeds,settings,mode]);
 const chartSetup=requestedChartSetup??(activeExecution?.source==='STRUCTURE'?activeExecution.structure:undefined);
 return <>
  <DecisionTrace key={active.row.symbol} a={active} execution={activeExecution} settings={settings} mode={mode}/>
  <details className="panel scan-relative-chart"><summary>Sức mạnh so mẫu quét · 5, 10 và 20 phiên · {scanStrength.asOf ?? 'chưa có phiên đủ dữ liệu'}</summary><ScanRelativeEvidence row={scanStrength.rows[active.row.symbol]}/></details>
  {chartSetup&&<section className="panel session-plan" aria-label="Kịch bản cấu trúc đã chọn"><h3>Kịch bản cấu trúc đã chọn</h3><StructureCase row={chartSetup}/></section>}
  <StockStudy jumpToChart={jumpToChart} key={active.row.symbol} a={scannerSignal(active,activeExecution)} settings={settings} symbol={active.row.symbol}
      profile={profile} profileError={profileError} showResistance sectorContext={sectorContext}
      formationId={chartSetup?.formation.kind==='PATTERN'?chartSetup.formation.id:undefined}
      formationBreakoutAt={chartSetup?.formation.retest?.breakoutAt}
      structureLayer={chartSetup?.formation.kind==='CHANNEL'?'channel':chartSetup?.formation.kind==='BOX'
       ?chartSetup.formation.name==='Hộp Darvas'?'darvas':'wyckoff':undefined}
      supportZone={chartSetup?.evidence.zone?.kind}
      planTicketOverride={chartSetup?chartSetup.ticket:undefined}/>
 </>;
}
