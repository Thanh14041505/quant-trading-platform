import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {collectCorporateDisclosures,readDisclosureIndex} from '../server/corporate-disclosures.mjs';
import {DisclosureEvidence} from '../src/recommend/DisclosureEvidence';
import {classifyDisclosure} from '../src/recommend/disclosure-events';
import type {DisclosureRead} from '../src/recommend/disclosure-data';

const official = 'https://www.novaland.com.vn/Default.aspx?zoneid=110';
const observedAt = Date.parse('2026-12-03T13:00:00Z');
const indexHtml = `<table><tr><td>
  <a href="/Data/notice.pdf" title="Thông báo trái phiếu">Thông báo trái phiếu</a>
  <a href="/Data/notice.pdf">Bản sao</a><a href="https://mirror.example/notice.pdf">Trái phiếu ngoài nguồn</a>
  </td><td>01/12/2026</td></tr>
  <tr><td><a href="/Data/calendar.pdf">Lịch họp</a></td><td>01/12/2026</td></tr></table>`;
const fixtureRead = async (symbol: string, source: typeof fetch): Promise<DisclosureRead> =>
  await collectCorporateDisclosures(symbol,source,observedAt) as DisclosureRead;
const fakeProvider: typeof fetch = async input => {
  const url = input.toString();
  return /\.pdf$/i.test(url) ? new Response('Timeout upstream',{status:503}) : new Response(indexHtml);
};

test('official index yields dated, deduplicated unread documents without creating events', async () => {
  const index = {url:official,issuer:'NVL'};
  const read = readDisclosureIndex(indexHtml,index);
  assert.deepEqual(read,[{url:'https://www.novaland.com.vn/Data/notice.pdf',title:'Thông báo trái phiếu',listedDate:'2026-12-01'}]);
  const data = await fixtureRead('NVL',fakeProvider);
  assert.equal(data.discovered.length,1);
  assert.equal(data.documents.length,4);
  assert.ok(data.documents.every(doc => doc.fileStatus === 'archived'));
  assert.ok(data.documents.every(doc => doc.officialUrl !== read[0].url));
  const unsupported = await collectCorporateDisclosures('PCB',() => { throw Error('must not call upstream'); },observedAt);
  assert.equal(unsupported.status,'unsupported');
});

test('reviewed public source corpus keeps conditional, actual, authorized and registration steps distinct', async () => {
  const nvl = await fixtureRead('NVL',fakeProvider);
  const events = nvl.documents.map(classifyDisclosure);
  assert.deepEqual(events.map(event => event.kind),['PAYMENT_OVERDUE','CONVERSION_AUTHORIZED','CONVERSION_COMPLETED','CAPITAL_REGISTRATION']);
  assert.equal(new Set(events.slice(1).map(event => event.groupId)).size,1);
  assert.equal(events[0].amount,null);
  assert.equal(events[1].debtVnd,null);
  assert.equal(events[2].debtVnd,94_497_361_920);
  assert.equal(events[2].sharesAdded,2_779_328);
  assert.equal(events[3].sharesAdded,null);
  const klb = await fixtureRead('KLB',fakeProvider);
  assert.equal(classifyDisclosure(klb.documents[0]).kind,'CONTRACT_TERM');
  assert.equal(klb.sources[0].status,'link-only');
  const html = renderToStaticMarkup(<DisclosureEvidence symbol="KLB" data={klb}/>);
  assert.match(html,/Điều khoản hoặc tình huống giả định/);
  assert.match(html,/#page=142/);
  const bna = await fixtureRead('BNA',fakeProvider);
  assert.equal(classifyDisclosure(bna.documents[0]).effectiveDate,'2026-07-10');
});

test('a changed official PDF removes verified status until the excerpt is rechecked', async () => {
  const fetcher: typeof fetch = async input => input.toString().endsWith('.pdf') ? new Response('%PDF-x changed') : new Response(indexHtml);
  const result = await fixtureRead('NVL',fetcher);
  assert.equal(result.status,'no-reviewed');
  assert.ok(result.documents.every(doc => !doc.verified && doc.fileStatus === 'changed'));
});
