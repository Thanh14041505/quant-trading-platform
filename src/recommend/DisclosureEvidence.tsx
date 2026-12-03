import {useEffect, useState} from 'react';
import type {Feed} from '../model';
import {fmt} from '../model';
import {classifyDisclosure, dedupeDisclosureEvents, disclosureReaction} from './disclosure-events';
import type {DisclosureEvent, DisclosureReaction} from './disclosure-events';
import {loadDisclosures} from './disclosure-data';
import type {DisclosureRead} from './disclosure-data';

const localTime = new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
const fileLabels = {
  matched: 'Tệp gốc khớp bản đã đối chiếu', reachable: 'Đã kiểm tra liên kết tệp',
  archived: 'Bằng chứng đã đối chiếu trước đây · chưa mở lại được PDF từ nguồn',
  changed: 'Tệp trên nguồn đã thay đổi · cần đối chiếu lại',
};
const sourceLabels = { 'link-only':'Mở tại nguồn theo điều khoản sử dụng', 'index-read':'Đã đọc danh mục', 'index-unparsed':'Chưa trích được mục phù hợp', unavailable:'Chưa truy cập được' };

function safeExternal(value:string, page?: number|null) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return undefined;
    if (page != null) url.hash = `page=${page}`;
    return url.href;
  } catch { return undefined; }
}

function ReactionEvidence({reaction}: {reaction:DisclosureReaction}) {
  return <div className="session-plan-evidence">
    <p><b>Quan sát giá sau công bố</b> · {reaction.reason}</p>
    {reaction.firstSession && <p>Phiên đầu có thể phản ứng {reaction.firstSession}{reaction.reactionSessions.length > 0 && ` · cửa sổ ${reaction.reactionSessions.join(', ')}`} · {reaction.peers} mã đối chứng.</p>}
    {reaction.stockReturnPct != null && <p>Mã {fmt(reaction.stockReturnPct,2)}%{reaction.sectorReturnPct != null && ` · ngành ${fmt(reaction.sectorReturnPct,2)}%`}{reaction.excessPp != null && ` · chênh ngành ${fmt(reaction.excessPp,2)} điểm %`}{reaction.priorExcessPp != null && ` · trước đó ${fmt(reaction.priorExcessPp,2)} điểm %`}.</p>}
    {reaction.standingSession && <p>Ngày xác nhận đứng vững {reaction.standingSession}.</p>}
    {reaction.breakSession && <p>Mốc phá đáy hoặc công bố mới {reaction.breakSession}.</p>}
    {reaction.priceCaveat && <p>{reaction.priceCaveat}</p>}
  </div>;
}

function EvidenceRecord({event, data, reaction}: {event:DisclosureEvent;data:DisclosureRead;reaction?:DisclosureReaction}) {
  const {evidence} = event;
  const record = data.documents.find(doc => doc.officialUrl === evidence.officialUrl && doc.page === evidence.page);
  const official = safeExternal(evidence.officialUrl,evidence.page);
  const facsimile = record?.facsimileUrl ? safeExternal(record.facsimileUrl,evidence.page) : undefined;
  return <article className="session-plan-evidence">
    <h4>{event.label} · {event.issuer}{event.instrumentId && ` · ${event.instrumentId}`}</h4>
    {record && <p>{record.title}</p>}
    <p>{event.reason}</p>
    <blockquote>{evidence.sentence}</blockquote>
    {evidence.instrumentBinding && <p>Mã/định danh của nghĩa vụ · {evidence.instrumentBinding.sentence}{evidence.instrumentBinding.page && ` · trang ${evidence.instrumentBinding.page}`}</p>}
    {evidence.section && <p>{evidence.section}</p>}
    {evidence.issuerName && <p>Chủ thể · {evidence.issuerName}{evidence.role && ` · ${evidence.role === 'ISSUER' ? 'tổ chức phát hành' : evidence.role === 'SUBSIDIARY' ? 'công ty con' : 'bên được nhắc đến'}`}</p>}
    <p>{event.publishedAt == null ? event.publicationDate ? `Ngày trên danh mục ${event.publicationDate} · chưa có giờ` : 'Chưa xác minh ngày đăng' : `Công bố ${localTime.format(event.publishedAt)}`}
      {event.collectedAt != null && ` · đối chiếu ${localTime.format(event.collectedAt)}`}
      {event.effectiveDate && ` · hiệu lực ${event.effectiveDate}`}</p>
    {event.amount && <p>Số tiền xác định {fmt(event.amount.value,0)} {event.amount.currency}.</p>}
    {event.remainingAmount && <p>Còn chưa thanh toán {fmt(event.remainingAmount.value,0)} {event.remainingAmount.currency}.</p>}
    {event.debtVnd != null && <p>Giá trị nghĩa vụ chuyển đổi {fmt(event.debtVnd,0)} đồng.</p>}
    {event.sharesAdded != null && <p>Cổ phiếu đã phát hành {fmt(event.sharesAdded,0)} cổ phiếu.</p>}
    {event.proposedDebtVnd != null && <p>Giá trị nghĩa vụ theo phương án {fmt(event.proposedDebtVnd,0)} đồng.</p>}
    {event.proposedSharesAdded != null && <p>Cổ phiếu theo phương án {fmt(event.proposedSharesAdded,0)} cổ phiếu.</p>}
    {record?.notes?.map(note => <p key={note}>{note}</p>)}
    {record && <p className="session-plan-muted">{fileLabels[record.fileStatus]}{record.fileDetail ? ` · ${record.fileDetail}` : ''}.</p>}
    {official && <a href={official} target="_blank" rel="noreferrer">Văn bản gốc{evidence.page ? ` · trang PDF ${evidence.page}` : ''}</a>}
    {facsimile && <> · <a href={facsimile} target="_blank" rel="noreferrer">Bản sao tài liệu để đối chiếu trang</a></>}
    {reaction && <ReactionEvidence reaction={reaction}/>}
  </article>;
}

interface EvidenceProps {
  symbol: string;
  data?: DisclosureRead | null;
  apiKey?: string;
  mode?: 'live'|'demo';
  feeds?: Record<string,Feed>;
  sectorSymbols?: readonly string[];
  asOf?: string | null;
}

export function DisclosureEvidence({symbol, data, apiKey = '', mode = 'live', feeds, sectorSymbols = [], asOf}: EvidenceProps) {
  const [loaded,setLoaded] = useState<DisclosureRead|null>(null);
  const [error,setError] = useState('');
  useEffect(() => {
    if (data !== undefined || mode !== 'live') return;
    const controller = new AbortController();
    setError('');
    void loadDisclosures(symbol,apiKey,controller.signal).then(result => {
      if (!controller.signal.aborted) setLoaded(result);
    }).catch(reason => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Chưa tải được công bố.');
    });
    return () => controller.abort();
  }, [symbol,apiKey,data,mode]);

  if (mode === 'demo') return <p className="session-plan-muted">Demo · chưa có bộ văn bản mẫu cho mã này.</p>;
  const report = data === undefined ? (loaded?.symbol === symbol ? loaded : null) : data;
  if (error && data === undefined) return <p role="status" className="amber-text">{error}</p>;
  if (!report) return <p className="session-plan-muted">Đang chờ dữ liệu công bố.</p>;
  if (report.status === 'unsupported') return <p className="session-plan-muted">Chưa có nguồn công bố tự động cho {symbol} trong phạm vi thử nghiệm.</p>;
  const events = dedupeDisclosureEvents(report.documents.map(classifyDisclosure));
  return <div aria-label={`Công bố doanh nghiệp ${symbol}`}>
    <p className="session-plan-muted">Tra danh mục chính thức và đọc các văn bản đã đối chiếu trong phạm vi thử nghiệm.</p>
    {events.length ? events.map(event => <EvidenceRecord key={event.eventId} event={event} data={report}
      reaction={feeds && event.adverse ? disclosureReaction(event,{feeds,sectorSymbols,asOf,laterEvents:events,availability:'PUBLIC_HISTORY'}) : undefined}/>) : <p className="session-plan-muted">Chưa đủ căn cứ từ văn bản gốc để xác định sự kiện.</p>}
    <details>
      <summary>Nguồn và độ phủ công bố</summary>
      <p>Kiểm tra danh mục lúc {localTime.format(report.checkedAt)}. Phạm vi là các danh mục được theo dõi trong bản thử nghiệm. Tài liệu mới hiện ở danh sách chờ đọc.</p>
      <ul>{report.sources.map(source => {
        const link = safeExternal(source.url);
        return <li key={source.id}>{link ? <a href={link} target="_blank" rel="noreferrer">{source.label}</a> : source.label} · {sourceLabels[source.status]}{source.status !== 'link-only' && ` · ${source.documentsFound} liên kết phù hợp`}{source.detail && ` · ${source.detail}`}</li>;
      })}</ul>
      {!!report.discovered.length && <ul>{report.discovered.map(document => {
        const link = safeExternal(document.url);
        return <li key={document.url}>{document.listedDate && `${document.listedDate} · `}{link ? <a href={link} target="_blank" rel="noreferrer">{document.title}</a> : document.title} · chưa đọc văn bản</li>;
      })}</ul>}
    </details>
  </div>;
}
