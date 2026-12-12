import {useEffect,useRef,useState,type ComponentProps,type ReactNode} from 'react';
import {ArrowDown} from 'lucide-react';
import {Chart} from '../Chart';
import {AccumulationPanel} from '../AccumulationPanel';
import {ResistanceWorkspace} from '../ResistanceWorkspace';
import {ResearchMethods, researchMethodLeaders, researchMethodLevels} from './ResearchMethods';
import {readTicket, ResearchTicket} from './ResearchTicket';
import {SymbolSectorWave} from '../recommend/SectorWaveRead';
import {VsaContextPanel} from '../strategy-lab/VsaContextPanel';
import {WyckoffPhasePanel} from '../strategy-lab/WyckoffPhasePanel';
import type {SectorContext} from '../workspace/sector-context';

type TicketProps = ComponentProps<typeof ResearchTicket>;
type MethodsProps = ComponentProps<typeof ResearchMethods>;
type ChartEvidence = Pick<ComponentProps<typeof Chart>, 'resistance' | 'resistanceWindow'>;

interface Props extends Pick<TicketProps, 'a' | 'settings' | 'symbol' | 'loading' | 'missing'>,
  Pick<MethodsProps, 'profile' | 'profileError'> {
  jumpToChart?:boolean;
  chartEmpty?: ReactNode;
  showResistance?: boolean;
  replay?: boolean;
  sectorContext?: SectorContext;
  sectorAsOf?:string;
  formationId?: string;
  formationBreakoutAt?: string;
  structureLayer?: ComponentProps<typeof Chart>['structureLayer'];
  supportZone?: ComponentProps<typeof Chart>['supportZone'];
  planTicketOverride?: ComponentProps<typeof Chart>['planTicket'];
}

export function StockStudy({
  jumpToChart, a, settings, symbol, loading, missing, profile, profileError, chartEmpty, showResistance, replay, sectorContext, sectorAsOf,
  formationId, formationBreakoutAt, structureLayer, supportZone, planTicketOverride,
}: Props) {
  const ticketRef = useRef<HTMLElement>(null);
  const chartRef=useRef<HTMLDivElement>(null);
  const [phaseOnChart,setPhaseOnChart]=useState(false);
  useEffect(()=>{
    if(jumpToChart)chartRef.current?.scrollIntoView({block:'start'});
  },[jumpToChart,symbol]);
  const execution = readTicket(a);
  const fitPlans = researchMethodLeaders(a).filter(plan => plan.candidate);
  const showTicket = () => {
    ticketRef.current?.focus({preventScroll:true});
    ticketRef.current?.scrollIntoView({block:'start'});
  };
  const showPhase=()=>{
    setPhaseOnChart(!phaseOnChart);
    if(!phaseOnChart)chartRef.current?.scrollIntoView({block:'start'});
  };

  const overview = (evidence?: ChartEvidence) => <>
    {a
      ? <div className="stock-study-chart" ref={chartRef}><Chart a={a} {...evidence} methodLevels={researchMethodLevels(a)} formationId={formationId} formationBreakoutAt={formationBreakoutAt} structureLayer={structureLayer} supportZone={supportZone}
        phaseOnChart={phaseOnChart} onPhaseLayerChange={setPhaseOnChart}
        planTicket={planTicketOverride === undefined ? execution.ticket : planTicketOverride}/></div>
      : chartEmpty}
    <ResearchTicket a={a} settings={settings} symbol={symbol} sectionRef={ticketRef}
      loading={loading} missing={missing} fitPlans={fitPlans} basisLabel={replay ? 'Mốc mô phỏng Replay' : undefined}/>
    {a&&<VsaContextPanel a={a}/>}
    {a&&<WyckoffPhasePanel read={a.wyckoffPhase} symbol={a.row.symbol} onChart={showPhase} chartShown={phaseOnChart}/>}
    <ResearchMethods a={a} profile={profile} profileError={profileError} loading={loading} missing={missing}/>
    {a&&<AccumulationPanel a={a}/>}
  </>;

  return <div className="stock-study">
    <div className="map-research-actions">
      {a && <p>
        <span>Giá D1 phiên {a.feed.sessionDate}{a.priceBasis?.provisional ? ' · tạm tính' : ''}</span>
        <strong className={`badge ${execution.tone}`}>{a.action}</strong>
        {execution.overCap && <b className="amber-text">Vượt giá mua tối đa</b>}
      </p>}
      <button type="button" className="button primary" onClick={showTicket} aria-controls="map-research-ticket">
        Xem kế hoạch <ArrowDown size={16}/>
      </button>
    </div>
    <SymbolSectorWave context={sectorContext} symbol={symbol} asOf={sectorAsOf??a?.feed.sessionDate} detail/>
    {a && showResistance ? <ResistanceWorkspace a={a} renderOverview={overview}/> : overview()}
  </div>;
}
