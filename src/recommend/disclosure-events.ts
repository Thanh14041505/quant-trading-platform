import { isIsoDay } from '../hold/catalog.mjs';
import type { Feed } from '../model';
import { closedDaily } from '../money-flow/pack';
import { vnDateFromUnix } from '../quant/dates';
import type { Candle } from '../quant/types';

export type DisclosureKind =
  | 'PAYMENT_OVERDUE' | 'PAYMENT_PARTIAL' | 'PAYMENT_SETTLED'
  | 'WARNING_ON' | 'WARNING_OFF' | 'CONVERSION_AUTHORIZED' | 'CONVERSION_COMPLETED'
  | 'CAPITAL_REGISTRATION' | 'CONTRACT_TERM' | 'NEGATED' | 'RECAP' | 'CORRECTION' | 'UNVERIFIED';

export interface DisclosureEvidence {
  issuer: string;
  issuerName?: string | null;
  role?: 'ISSUER' | 'SUBSIDIARY' | 'MENTION';
  instrumentId?: string | null;
  instrumentBinding?: {sentence:string;page:number | null};
  issuerBinding?: {sentence:string;page:number | null};
  eventRef?: string | null;
  eventRefEvidence?: string | null;
  evidenceDate: string;
  sentence: string;
  officialUrl: string;
  page?: number | null;
  section?: string | null;
  effectiveSentence?: string | null;
  source: 'EXCHANGE' | 'ISSUER';
  /** The collector verified the verbatim evidence is present in the official source. */
  verified: boolean;
  publishedAt?: number | null;
  publicationDate?: string | null;
  collectedAt: number;
  debtVnd?: number | null;
  sharesAdded?: number | null;
  debtAmountSentence?: string | null;
  sharesAmountSentence?: string | null;
  paymentAmount?: {value:number;currency:'VND'|'USD';sentence:string} | null;
  paymentRemaining?: {value:number;currency:'VND'|'USD';sentence:string} | null;
  priorKind?: DisclosureKind | null;
}

export interface DisclosureEvent {
  kind: DisclosureKind;
  issuer: string;
  instrumentId: string | null;
  evidenceDate: string;
  label: string;
  reason: string;
  adverse: boolean;
  eventId: string;
  groupId: string;
  knownAt: number | null;
  publishedAt: number | null;
  publicationDate: string | null;
  collectedAt: number | null;
  evidence: DisclosureEvidence;
  amount: {value:number;currency:'VND'|'USD'} | null;
  remainingAmount: {value:number;currency:'VND'|'USD'} | null;
  debtVnd: number | null;
  sharesAdded: number | null;
  proposedDebtVnd: number | null;
  proposedSharesAdded: number | null;
  effectiveDate: string | null;
  restriction: 'SUSPENDED' | 'RESTRICTED' | null;
  conflicts?: DisclosureEvidence[];
}

const labels: Record<DisclosureKind,string> = {
  PAYMENT_OVERDUE:'Chậm thanh toán đã xác nhận',
  PAYMENT_PARTIAL:'Đã thanh toán một phần',
  PAYMENT_SETTLED:'Đã tất toán nghĩa vụ',
  WARNING_ON:'Đưa vào diện cảnh báo',
  WARNING_OFF:'Gỡ cảnh báo',
  CONVERSION_AUTHORIZED:'Thông qua phương án chuyển đổi',
  CONVERSION_COMPLETED:'Có kết quả chuyển đổi',
  CAPITAL_REGISTRATION:'Cập nhật bước đăng ký vốn điều lệ',
  CONTRACT_TERM:'Điều khoản hoặc tình huống giả định',
  NEGATED:'Văn bản phủ định xảy ra sự kiện',
  RECAP:'Nhắc lại hoặc giải trình thông tin trước',
  CORRECTION:'Đính chính hoặc thay thế công bố',
  UNVERIFIED:'Chưa đủ căn cứ',
};

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
  .replace(/đ/g,'d').replace(/\s+/g,' ').trim();
const token = (text: string) => fold(text).replace(/[^a-z0-9]+/g,' ').trim();
const hasToken = (text: string, value: string) => {
  const key = token(value);
  return !!key && (' ' + token(text) + ' ').includes(' ' + key + ' ');
};
const dayOf = (time: number) => Number.isFinite(time) && time > 0 && time < 8.64e12 - 25_200 ? vnDateFromUnix(time) : '';
const timeOrNull = (millis: number | null | undefined) => millis != null && !!dayOf(millis/1000) ? millis : null;
const conditional = /\b(?:neu|gia su|gia dinh|truong hop|voi gia dinh|du kien|co the se)\b/;
const correction = /\b(?:dinh chinh|cai chinh|huy bo (?:quyet dinh|cong bo)|thay the (?:cong bo|thong bao)|khong chinh xac)\b/;
const recap = /\b(?:nhac lai|da cong bo|thong bao truoc do|giai trinh ve viec|tiep noi thong tin|theo cong bo ngay|theo thong bao ngay)\b/;
const noIncident = /\b(?:khong (?:phat sinh|co) (?:viec |tinh trang )?(?:cham|no qua han)|khong cham|chua cham|khong thuoc dien canh bao|khong bi canh bao)\b/;
const partial = /\b(?:da (?:thuc hien )?(?:thanh toan|chi tra|tra) (?:duoc )?mot phan|thanh toan mot phan va con lai)\b/;
const settled = /\b(?:da tat toan|da (?:hoan tat )?(?:thanh toan|chi tra|tra) (?:day du|toan bo|het)|da hoan thanh nghia vu thanh toan)\b/;
const signedWarning = /\b(?:quyet dinh|dieu 1|da duoc|bi dua|da dua|ke tu ngay|da nhan)\b/;
const warningOn = /\b(?:dua|chuyen)\b.{0,145}\bvao dien (?:bi )?canh bao\b/;
const warningOff = /\b(?:(?:dua|chuyen)\b.{0,145}\bra khoi dien (?:bi )?canh bao|go (?:bo )?(?:dien )?canh bao)\b/;

function officialLink(value:string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && url.hostname.includes('.');
  } catch { return false; }
}

function instrumentEvidence(input:DisclosureEvidence, instrument:string | null) {
  if (!instrument) return false;
  const codes = new Set(input.sentence.match(/\b[A-Z]{2,8}[0-9][A-Z0-9]{3,}\b/g) ?? []);
  if ([...codes].some(code => code !== instrument)) return false;
  if (hasToken(input.sentence,instrument)) return true;
  return /\btrai phieu\b/.test(fold(input.sentence)) && !!input.instrumentBinding
    && hasToken(input.instrumentBinding.sentence,instrument) && /\btrai phieu\b/.test(fold(input.instrumentBinding.sentence));
}

function explicitIssuer(input:DisclosureEvidence) {
  return [input.sentence,input.instrumentBinding?.sentence ?? '',input.issuerBinding?.sentence ?? ''].some(text =>
    hasToken(text,input.issuer) || (input.issuerName != null && hasToken(text,input.issuerName)));
}

function occurrence(text:string,exchange:boolean):DisclosureKind {
  // Negative/conditional statements take precedence over positive keywords in their scope.
  if (correction.test(text)) return 'CORRECTION';
  if (noIncident.test(text) || /\b(?:so luong|khoi luong) trai phieu da chuyen doi\b.{0,65}\b0 trai phieu\b/.test(text)) return 'NEGATED';
  if (conditional.test(text)) return 'CONTRACT_TERM';
  if (partial.test(text)) return 'PAYMENT_PARTIAL';
  if (settled.test(text)) return 'PAYMENT_SETTLED';
  if (recap.test(text) || /\bda khac phuc (?:viec |tinh trang )?cham\b/.test(text)) return 'RECAP';
  if (warningOff.test(text) && warningOn.test(text)) return 'UNVERIFIED';
  if ((signedWarning.test(text) || exchange) && warningOff.test(text)) return 'WARNING_OFF';
  if ((signedWarning.test(text) || exchange) && warningOn.test(text)) return 'WARNING_ON';
  if (/\bthong qua\b.{0,85}\bdang ky tang von dieu le\b/.test(text)
      || /\b(?:da nop|da duoc cap|da nhan)\b.{0,100}\b(?:dang ky|chung nhan)\b.{0,100}\bvon dieu le\b/.test(text)) {
    return 'CAPITAL_REGISTRATION';
  }
  if (/\b(?:da hoan thanh|da phat hanh)\b.{0,140}\bco phieu\b.{0,100}\bchuyen doi\b.{0,90}\btrai phieu\b/.test(text)
      || /\b(?:tong )?(?:khoi luong|so luong) trai phieu da chuyen doi\b/.test(text)) {
    return 'CONVERSION_COMPLETED';
  }
  if (/\b(?:thong qua|phe duyet|quyet dinh)\b.{0,90}\bphat hanh co phieu\b.{0,100}\bchuyen doi\b.{0,90}\btrai phieu\b/.test(text)) {
    return 'CONVERSION_AUTHORIZED';
  }
  const missedPayment = /\b(?:da den han|den han.{0,60}nhung|qua han|den ngay thanh toan)\b.{0,110}\b(?:van )?chua (?:duoc )?(?:thanh toan|chi tra|tra lai|tra goc)\b/.test(text)
    || /\b(?:chua the|khong the)\b.{0,100}\b(?:kip thoi thanh toan|thanh toan dung han)\b/.test(text)
    || /\b(?:cong bo|thong bao|ghi nhan|xac nhan|phat sinh|da)\b.{0,100}\bcham (?:thanh toan|tra)\b/.test(text);
  return missedPayment ? 'PAYMENT_OVERDUE' : 'UNVERIFIED';
}

function evidenceAmount(value:number | null | undefined,quote:string,role:RegExp):number | null {
  if (value == null || !Number.isSafeInteger(value) || value <= 0 || !role.test(fold(quote))) return null;
  const figures = quote.match(/\d{1,3}(?:[., \u00a0]\d{3})+(?!\d)|\d+(?:[.,]\d+)?/g) ?? [];
  return figures.some(figure => {
    const grouped = /^\d{1,3}(?:[., \u00a0]\d{3})+$/.test(figure);
    return Number(grouped ? figure.replace(/[.,\s]/g,'') : figure.replace(',','.')) === value;
  }) ? value : null;
}

function reportedEffectiveDate(sentence:string) {
  const match = fold(sentence).match(/\b(?:ke tu ngay|hieu luc tu(?: ngay)?)\s+(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/);
  if (!match) return null;
  const iso = [match[3],match[2].padStart(2,'0'),match[1].padStart(2,'0')].join('-');
  return isIsoDay(iso) ? iso : null;
}

export function classifyDisclosure(input:DisclosureEvidence):DisclosureEvent {
  const {issuer,evidenceDate,sentence,officialUrl} = input;
  const instrumentId = input.instrumentId?.trim().toUpperCase() || null;
  const text = fold(sentence);
  const publishedAt = timeOrNull(input.publishedAt);
  const publicationDate = publishedAt != null ? dayOf(publishedAt / 1000) : isIsoDay(input.publicationDate) ? input.publicationDate! : null;
  const collectedAt = timeOrNull(input.collectedAt);
  const knownAt = collectedAt == null ? null : Math.max(collectedAt,publishedAt ?? 0);
  const linkedRef = input.eventRef?.trim();
  const hasReference = !!linkedRef && [sentence,input.eventRefEvidence ?? '',input.instrumentBinding?.sentence ?? '']
    .some(quote => hasToken(quote,linkedRef));
  const groupId = JSON.stringify([issuer,hasReference ? 'ref' : instrumentId,hasReference ? token(linkedRef!) : evidenceDate]);
  let kind = occurrence(text,input.source === 'EXCHANGE');
  let reason = 'Câu công bố nêu việc đã xảy ra với chủ thể và nghĩa vụ đã đối chiếu.';
  const fail = (why:string) => { kind = 'UNVERIFIED'; reason = why; };
  if (!input.verified || !officialLink(officialUrl) || !['ISSUER','EXCHANGE'].includes(input.source) || !text) {
    fail('Thiếu câu bằng chứng đã đối chiếu trên nguồn công bố chính thức.');
  } else if (!/^[A-Z][A-Z0-9]{2,7}$/.test(issuer) || input.role === 'SUBSIDIARY' || input.role === 'MENTION') {
    fail('Chủ thể chưa được xác nhận là tổ chức phát hành của mã đang xét.');
  } else if (!isIsoDay(evidenceDate) || knownAt == null || (publicationDate != null && evidenceDate > publicationDate)
      || (publishedAt != null && input.publicationDate != null && input.publicationDate !== publicationDate)) {
    fail('Ngày sự kiện, thời điểm công bố hoặc ngày thu thập cần được đối chiếu.');
  } else {
    const payment = kind === 'PAYMENT_OVERDUE' || kind === 'PAYMENT_PARTIAL' || kind === 'PAYMENT_SETTLED';
    const warning = kind === 'WARNING_ON' || kind === 'WARNING_OFF';
    const conversion = kind === 'CONVERSION_AUTHORIZED' || kind === 'CONVERSION_COMPLETED' || kind === 'CAPITAL_REGISTRATION';
    const linkedInstrument = instrumentEvidence(input,instrumentId);
    const issuerMatches = explicitIssuer(input) || (linkedInstrument && !!instrumentId?.startsWith(issuer) && input.source === 'ISSUER');
    if (payment && (!linkedInstrument || !issuerMatches)) {
      fail('Không khóa được chính xác mã trái phiếu và tổ chức chịu nghĩa vụ từ bằng chứng.');
    } else if (warning && (!explicitIssuer(input)
      || !(' ' + token(sentence) + ' ').includes(' co phieu ' + token(issuer) + ' ')
         && !(' ' + token(sentence) + ' ').includes(' ma chung khoan ' + token(issuer) + ' ')
      || !/\b(?:co phieu|chung khoan|ma)\b/.test(text) || (instrumentId != null && instrumentId !== issuer)
      || (input.source !== 'EXCHANGE' && !/\bda nhan (?:duoc )?quyet dinh\b/.test(text)))) {
      fail('Chưa xác nhận quyết định của sở hoặc mã chứng khoán chịu tác động.');
    } else if (conversion && (!issuerMatches || (!linkedInstrument && !hasReference))) {
      fail('Chưa xác minh chủ thể và trái phiếu hoặc văn bản liên kết của đợt chuyển đổi.');
    } else if (kind === 'CONTRACT_TERM') reason = 'Câu nguồn đặt điều kiện hoặc giả định, chưa xác nhận sự kiện đã xảy ra.';
    else if (kind === 'NEGATED') reason = 'Chính câu công bố phủ định việc xảy ra sự kiện bất lợi.';
    else if (kind === 'RECAP') reason = 'Câu nguồn nhắc lại hoặc giải trình, chưa xác nhận một sự kiện bất lợi mới.';
    else if (kind === 'CORRECTION') reason = 'Giữ bản đính chính trong lịch sử công bố, không ghi như sự kiện bất lợi mới.';
    else if (kind === 'UNVERIFIED') reason = 'Câu nguồn chưa đủ rõ về việc đã xảy ra và loại sự kiện.';
  }
  const actual = kind === 'CONVERSION_COMPLETED';
  const proposed = kind === 'CONVERSION_AUTHORIZED';
  const debt = actual || proposed ? evidenceAmount(input.debtVnd,input.debtAmountSentence ?? sentence,
    /\b(?:gia tri|menh gia|nghia vu no)\b.{0,75}\b(?:chuyen doi|duoc chuyen doi)\b|\bchuyen doi\b.{0,60}\b(?:gia tri|menh gia|nghia vu no)\b/) : null;
  const shares = actual || proposed ? evidenceAmount(input.sharesAdded,input.sharesAmountSentence ?? sentence,
    /\b(?:so (?:luong )?co phieu|co phan)\b.{0,60}\bphat hanh\b|\bphat hanh\b.{0,60}\b(?:co phieu|co phan)\b/) : null;
  const payment = kind === 'PAYMENT_OVERDUE' || kind === 'PAYMENT_PARTIAL' || kind === 'PAYMENT_SETTLED';
  const paymentClaim = input.paymentAmount;
  const paymentValue = payment && paymentClaim && evidenceAmount(paymentClaim.value,paymentClaim.sentence,
    /\b(?:tien lai|tien goc|so tien)\b.{0,65}\b(?:thanh toan|chi tra|chua tra|con lai)\b|\b(?:thanh toan|chi tra)\b.{0,65}\b(?:tien lai|tien goc|so tien)\b/);
  const remainingClaim = input.paymentRemaining;
  const remainingValue = kind === 'PAYMENT_PARTIAL' && remainingClaim && evidenceAmount(
    remainingClaim.value,remainingClaim.sentence,/\b(?:con lai chua thanh toan|con phai thanh toan|so tien con no|so du chua tra)\b/,
  );
  const effectiveDate = kind === 'WARNING_ON' || kind === 'WARNING_OFF'
    ? reportedEffectiveDate(input.effectiveSentence ?? sentence) : null;
  const restriction = kind === 'WARNING_ON'
    ? (/\b(?:dinh chi|tam ngung) giao dich\b/.test(text) ? 'SUSPENDED' : /\bhan che giao dich\b/.test(text) ? 'RESTRICTED' : null)
    : null;
  return {
    kind,issuer,instrumentId,evidenceDate,label:labels[kind],reason,
    adverse:kind === 'PAYMENT_OVERDUE' || kind === 'WARNING_ON',
    eventId:JSON.stringify([groupId,kind,evidenceDate]),groupId,knownAt,publishedAt,publicationDate,collectedAt,evidence:input,
    amount:paymentValue && paymentClaim ? {value:paymentValue,currency:paymentClaim.currency} : null,
    remainingAmount:remainingValue && remainingClaim ? {value:remainingValue,currency:remainingClaim.currency} : null,
    debtVnd:actual ? debt : null,sharesAdded:actual ? shares : null,
    proposedDebtVnd:proposed ? debt : null,proposedSharesAdded:proposed ? shares : null,effectiveDate,restriction,
  };
}

/** Keep the earliest recorded copy of each occurrence, preserving later stages of the same episode. */
export function dedupeDisclosureEvents(events: readonly DisclosureEvent[]): DisclosureEvent[] {
  const byId = new Map<string,DisclosureEvent>();
  for (const event of events) {
    const key = event.kind === 'UNVERIFIED' || event.kind === 'CONTRACT_TERM'
      ? JSON.stringify([event.eventId,event.evidence.officialUrl,event.evidence.page]) : event.eventId;
    const previous = byId.get(key);
    if (!previous || (event.knownAt ?? Infinity) < (previous.knownAt ?? Infinity)) byId.set(key,event);
  }
  const unique = [...byId.values()];
  return unique.map(event => {
    if (!event.adverse) return event;
    const conflicting = unique.find(other => other.groupId === event.groupId && other.evidenceDate === event.evidenceDate
      && (other.kind === 'NEGATED' || other.kind === 'CORRECTION'
        || (event.kind === 'WARNING_ON' && other.kind === 'WARNING_OFF' && other.effectiveDate === event.effectiveDate)));
    return conflicting ? {...event,kind:'UNVERIFIED',adverse:false,label:labels.UNVERIFIED,
      reason:'Có bản đính chính hoặc câu phủ định cùng sự kiện. Cần đọc lại nguồn đối chiếu.',
      conflicts:[event.evidence,conflicting.evidence]} : event;
  });
}

type ReactionStatus = 'NOT_ADVERSE' | 'NO_PUBLICATION_TIME' | 'NO_CALENDAR'
  | 'WAITING_REACTION' | 'MISSING_STOCK' | 'MISSING_PEERS' | 'READY';
type Standing = 'NOT_APPLICABLE' | 'WAITING' | 'MISSING_DATA' | 'NOT_CONFIRMED' | 'CONFIRMED' | 'BROKEN' | 'BLOCKED';

export interface DisclosureReaction {
  status: ReactionStatus;
  firstSession: string | null;
  asOf: string | null;
  reactionSessions: string[];
  peers: number;
  peerSymbols: string[];
  priorExcessPp: number | null;
  excessPp: number | null;
  stockReturnPct: number | null;
  sectorReturnPct: number | null;
  initialLow: number | null;
  lowSession: string | null;
  standing: Standing;
  standingSession: string | null;
  breakSession: string | null;
  effectiveDate: string | null;
  reason: string;
  availability: 'PUBLIC_HISTORY' | 'OBSERVED';
  priceCaveat: string | null;
}

export interface DisclosureReactionInput {
  feeds: Partial<Record<string,Feed>>;
  sectorSymbols: readonly string[];
  asOf?: string | null;
  laterEvents?: readonly DisclosureEvent[];
  /** What was published historically, or what this app could actually know at collection. */
  availability?: 'PUBLIC_HISTORY' | 'OBSERVED';
}

type PriceMap = ReadonlyMap<string,Candle>;
type Peer = {symbol:string;prices:PriceMap};
const MIN_SECTOR_PEERS = 2;
const REACTION_SESSIONS = 3;
const STANDING_SESSIONS = 2;
const epsilon = 1e-9;

function quoteCalendar(feed:Feed | undefined,asOf?:string | null): Map<string,Candle> | null {
  if (!feed || !Array.isArray(feed.candles) || /DEMO/i.test(feed.source)
      || (feed.frequency && !/^(?:D1?|1D)$/i.test(feed.frequency))) return null;
  const captured = dayOf(feed.fetchedAt / 1000);
  if (!captured || dayOf(feed.candles.at(-1)?.time ?? 0) > captured) return null;
  const result = new Map<string,Candle>();
  let previous = '';
  for (const bar of closedDaily(feed.candles,feed.fetchedAt)) {
    const day = dayOf(bar.time);
    if (!day || day <= previous) return null;
    if (asOf && day > asOf) break;
    previous = day;
    result.set(day,bar);
  }
  return result;
}

function validity(bar:Candle | undefined): bar is Candle {
  return !!bar && [bar.open,bar.close,bar.low,bar.high,bar.volume].every(Number.isFinite)
    && bar.low > 0 && bar.low <= Math.min(bar.open,bar.close) && bar.high >= Math.max(bar.open,bar.close)
    && bar.volume > 0;
}

function marketRelease(event:DisclosureEvent,availability:DisclosureReaction['availability']) {
  if (availability === 'OBSERVED' && event.knownAt != null) {
    const day = dayOf(event.knownAt / 1000);
    return {day,strict:event.knownAt >= Date.parse(day + 'T14:45:00+07:00'),instant:event.knownAt};
  }
  if (event.publishedAt != null && event.publicationDate) {
    const day = event.publicationDate;
    return {day,strict:event.publishedAt >= Date.parse(day + 'T14:45:00+07:00'),instant:event.publishedAt};
  }
  return event.publicationDate ? {day:event.publicationDate,strict:true,instant:null} : null;
}

function hasWindow(quotes:PriceMap,dates:readonly string[]) {
  return dates.every(day => validity(quotes.get(day)));
}

function performance(prices: PriceMap, peers: readonly Peer[], start:string, end:string) {
  const growth = (quotes:PriceMap) => 100 * (quotes.get(end)!.close / quotes.get(start)!.close - 1);
  const stockReturnPct = growth(prices);
  const sectorReturnPct = peers.reduce((sum,peer) => sum + growth(peer.prices),0) / peers.length;
  return {stockReturnPct,sectorReturnPct,excessPp:stockReturnPct - sectorReturnPct};
}

function observeStanding(
  result:DisclosureReaction,prices:PriceMap,peers:readonly Peer[],baseline:string,dates:string[],
):DisclosureReaction {
  const floor = result.initialLow!, trough = result.lowSession!;
  const reviewDates = dates.slice(0,STANDING_SESSIONS);
  const clean = reviewDates.length === STANDING_SESSIONS && hasWindow(prices,reviewDates)
    && peers.every(peer => hasWindow(peer.prices,reviewDates));
  const breakSession = dates.find(day => {
    const bar = prices.get(day);
    return validity(bar) && bar.close < floor;
  }) ?? null;
  const second = reviewDates.at(-1);
  const improved = clean && second != null &&
    performance(prices,peers,baseline,second).excessPp > performance(prices,peers,baseline,trough).excessPp + epsilon;
  const confirmed = improved && (breakSession == null || breakSession > second!);
  if (breakSession) return {
    ...result,standing:'BROKEN',standingSession:confirmed ? second! : null,breakSession,
    reason:'Có giá đóng dưới đáy của ba phiên phản ứng.',
  };
  if (reviewDates.length < STANDING_SESSIONS) {
    return {...result,standing:'WAITING',reason:'Chờ hai phiên đóng sau cửa sổ phản ứng ban đầu.'};
  }
  if (!clean || !hasWindow(prices,dates)) {
    return {...result,standing:'MISSING_DATA',standingSession:confirmed ? second! : null,
      reason:'Thiếu giá đúng lịch của mã hoặc nhóm ngành cố định để đánh giá giữ đáy.'};
  }
  return confirmed ? {...result,standing:'CONFIRMED',standingSession:second!,
    reason:'Hai phiên đóng giữ đáy và chênh lệch sức mạnh so ngành cải thiện ở phiên thứ hai.'} :
    {...result,standing:'NOT_CONFIRMED',reason:'Hai phiên đóng giữ đáy nhưng chênh lệch sức mạnh so ngành chưa cải thiện.'};
}

/** A price study around a documented publication. It never upgrades an execution decision. */
export function disclosureReaction(event:DisclosureEvent,input:DisclosureReactionInput):DisclosureReaction {
  const availability = input.availability ?? 'PUBLIC_HISTORY';
  const market = quoteCalendar(input.feeds.VNINDEX,input.asOf);
  const dates = [...(market?.keys() ?? [])], asOf = dates.at(-1) ?? null;
  const initial:DisclosureReaction = {
    status:'NOT_ADVERSE',firstSession:null,asOf,reactionSessions:[],peers:0,peerSymbols:[],
    priorExcessPp:null,excessPp:null,stockReturnPct:null,sectorReturnPct:null,initialLow:null,lowSession:null,
    standing:'NOT_APPLICABLE',standingSession:null,breakSession:null,effectiveDate:event.effectiveDate,availability,
    priceCaveat:null,reason:'Chưa có công bố bất lợi đã xác nhận để mở cửa sổ phản ứng.',
  };
  if (!event.adverse) return initial;
  const release = marketRelease(event,availability);
  if (!release?.day) return {...initial,status:'NO_PUBLICATION_TIME',reason:'Chưa xác minh được ngày công bố trên nguồn chính thức.'};
  if (!market || !dates.length) return {...initial,status:'NO_CALENDAR',reason:'Thiếu lịch VNINDEX đã chốt để xác định phiên phản ứng.'};
  const first = dates.findIndex(day => release.strict ? day > release.day : day >= release.day);
  if (first < 0) return {...initial,status:'WAITING_REACTION',standing:'WAITING',reason:'Chưa tới phiên đã chốt đầu tiên có thể phản ứng.'};
  const firstSession = dates[first];
  const duringSession = release.instant != null && firstSession === release.day
    && release.instant >= Date.parse(firstSession + 'T09:00:00+07:00');
  const reactionSessions = dates.slice(first,first + REACTION_SESSIONS);
  const reaction = {...initial,firstSession,reactionSessions,priceCaveat:duringSession
    ? 'Nến D phiên công bố chứa cả biến động trước giờ tin.' : null};
  if (first === 0) return {...reaction,status:'NO_CALENDAR',reason:'Lịch hiện có thiếu phiên đóng trước ngày phản ứng.'};
  if (reactionSessions.length < REACTION_SESSIONS) return {...reaction,status:'WAITING_REACTION',standing:'WAITING',
    reason:'Chưa đủ ba phiên đã chốt để đo phản ứng.'};
  const baseline = dates[first - 1];
  const window = [baseline,...reactionSessions];
  const prices = quoteCalendar(input.feeds[event.issuer],input.asOf);
  if (!prices || !hasWindow(prices,window)) return {...reaction,status:'MISSING_STOCK',standing:'MISSING_DATA',
    reason:'Mã thiếu giá hoặc không giao dịch trên lịch phản ứng.'};
  const end = reactionSessions.at(-1)!;
  const stockReturnPct = 100 * (prices.get(end)!.close / prices.get(baseline)!.close - 1);
  const lowSession = reactionSessions.reduce((a,b) => prices.get(b)!.low < prices.get(a)!.low ? b : a);
  const initialLow = prices.get(lowSession)!.low;
  const peers:Peer[] = [];
  for (const symbol of new Set(input.sectorSymbols)) {
    if ([event.issuer,'VNINDEX','VN30'].includes(symbol)) continue;
    const peerPrices = quoteCalendar(input.feeds[symbol],input.asOf);
    if (peerPrices && hasWindow(peerPrices,window)) peers.push({symbol,prices:peerPrices});
  }
  const withPrices = {...reaction,stockReturnPct,initialLow,lowSession,peers:peers.length,peerSymbols:peers.map(peer => peer.symbol)};
  if (peers.length < MIN_SECTOR_PEERS) return {...withPrices,status:'MISSING_PEERS',standing:'MISSING_DATA',
    reason:'Thiếu ít nhất hai mã cùng ngành có dữ liệu khớp lịch sau khi bỏ chính mã đang xét.'};
  const prior = dates.slice(Math.max(0,first - 1 - REACTION_SESSIONS),first);
  const priorExcessPp = prior.length === REACTION_SESSIONS + 1 && hasWindow(prices,prior)
    && peers.every(peer => hasWindow(peer.prices,prior)) ? performance(prices,peers,prior[0],baseline).excessPp : null;
  const ready:DisclosureReaction = {...withPrices,...performance(prices,peers,baseline,end),priorExcessPp,status:'READY'};
  const standing = observeStanding(ready,prices,peers,baseline,dates.slice(first + REACTION_SESSIONS));
  if (event.restriction && (!event.effectiveDate || event.effectiveDate <= asOf!)) return {
    ...standing,standing:'BLOCKED',reason:'Công bố cho biết mã đang chịu hạn chế hoặc đình chỉ giao dịch.',
  };
  const newer = input.laterEvents?.find(other => other.issuer === event.issuer && other.eventId !== event.eventId && other.adverse
    && (other.evidenceDate > event.evidenceDate || (other.publishedAt != null && event.publishedAt != null && other.publishedAt > event.publishedAt))
    && (marketRelease(other,availability)?.day ?? '9999-12-31') <= asOf!);
  return newer ? {...standing,standing:'BLOCKED',breakSession:newer.effectiveDate ?? newer.publicationDate,
    reason:'Có công bố bất lợi mới trong thời gian quan sát.'} : standing;
}
