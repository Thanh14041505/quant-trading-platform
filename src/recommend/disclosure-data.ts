import type {DisclosureEvidence} from './disclosure-events';

export const supportedDisclosureSymbols = ['NVL','KLB','BNA'] as const;

export interface ReviewedDisclosure extends DisclosureEvidence {
  title: string;
  notes?: string[];
  facsimileUrl?: string;
  fileStatus: 'matched'|'reachable'|'archived'|'changed';
  fileDetail?: string;
}

export interface DisclosureRead {
  symbol: string;
  scope: 'targeted-official';
  checkedAt: number;
  status: 'unsupported'|'has-reviewed'|'no-reviewed';
  documents: ReviewedDisclosure[];
  sources: {id:string;label:string;url:string;status:'index-read'|'index-unparsed'|'unavailable'|'link-only';detail?:string;documentsFound:number}[];
  discovered: {url:string;title:string;listedDate:string|null}[];
}

export async function loadDisclosures(symbol: string, apiKey: string, signal: AbortSignal): Promise<DisclosureRead> {
  const params = new URLSearchParams({symbol});
  const response = await fetch(`/api/corporate-disclosures?${params}`, {headers:apiKey ? {'x-market-key':apiKey} : {}, signal});
  const payload = await response.json();
  if (!response.ok) throw Error(payload.error || `HTTP ${response.status}`);
  if (payload.symbol !== symbol.trim().toUpperCase() || payload.scope !== 'targeted-official' || !Number.isFinite(payload.checkedAt)
      || !Array.isArray(payload.documents) || !Array.isArray(payload.sources) || !Array.isArray(payload.discovered)
      || payload.documents.some((doc: ReviewedDisclosure) => doc.issuer !== payload.symbol || typeof doc.sentence !== 'string')) {
    throw Error('Nguồn công bố trả dữ liệu chưa đúng cấu trúc.');
  }
  return payload;
}
