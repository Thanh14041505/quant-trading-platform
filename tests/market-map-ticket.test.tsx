import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createRef} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readTicket, ResearchTicket} from '../src/market-map/ResearchTicket';
import {researchMethodLeaders} from '../src/market-map/ResearchMethods';
import {analyze, defaults, type Feed} from '../src/model';
import {replayClock, replayPrefix, replaySymbol} from '../src/replay/engine';

const settings = {...defaults,planMode:"CLASSIC" as const, minProfitPct: 6};
const load = (symbol: string): Feed => JSON.parse(readFileSync(new URL(`../docs/entry-v143/${symbol}.json`, import.meta.url), 'utf8'));
const benchmark = load('VNINDEX');
const vix = load('VIX');
const format = new Intl.NumberFormat('vi-VN');

test('the Map ticket shows the Scanner source, current net RR and CONT-1 invalidation', () => {
  const a = replaySymbol('VND', load('VND'), benchmark, settings, '2025-07-22', false);
  assert.equal(a.decision, 'BUY_NOW');
  const html = renderToStaticMarkup(<ResearchTicket a={a} settings={settings} symbol="VND" sectionRef={createRef<HTMLElement>()} fitNames={['Retest Ichimoku']}/>);
  assert.match(html, /CÓ THỂ MUA/);
  assert.match(html, /Playbook của Scanner.*Tiếp diễn xu hướng/);
  assert.match(html, /Đồ thị đang nghiêng về Retest Ichimoku.*khả năng thực thi/);
  assert.match(html, /R:R ròng tại giá D1.*1\.75×.*Cần ≥ 1\.30×/);
  assert.ok(html.includes(format.format(Math.floor(a.ticket!.maxBuyPrice))));
  assert.match(html, /Hủy khi giá chạm hoặc xuyên SL.*đã qua 0\/8 phiên/);
});

test('price outside the cap carries a concrete reentry condition', () => {
  const a = replaySymbol('VIX', vix, benchmark, settings, '2025-06-16', false);
  assert.equal(a.decision, 'WAIT_PRICE');
  const html = renderToStaticMarkup(<ResearchTicket a={a} settings={settings} symbol="VIX" sectionRef={createRef<HTMLElement>()}/>);
  assert.match(html, /CHỜ VÙNG MUA/);
  assert.match(html, /Giá D1 vượt giá mua tối đa/);
  assert.match(html, /Chờ giá về [\d.]+–10\.114 VNĐ, rồi kiểm tra nến giữ vùng vào/);
});

test('unfinished confirmation and price above the cap remain separate conditions', () => {
  const session = '2025-06-25';
  const a = analyze('VIX',replayPrefix(vix,session),replayPrefix(benchmark,session),settings,false,false,replayClock(session),true);
  assert.equal(a.decision, 'WAIT_CONFIRMATION');
  const leads = researchMethodLeaders(a);
  assert.equal(leads[0].id, 'PULLBACK');
  assert.equal(readTicket(a).sourceId,'ICHI_RETEST');
  const html = renderToStaticMarkup(<ResearchTicket a={a} settings={settings} symbol="VIX" fitPlans={leads} sectionRef={createRef<HTMLElement>()}/>);
  assert.match(html, /Playbook của Scanner.*Retest Tenkan D/);
  assert.match(html, /Đồ thị đang nghiêng về Pullback/);
  assert.match(html, /Nến phục hồi và cầu\/cạn cung xác nhận/);
  assert.match(html, /Giá D1 vượt giá mua tối đa.*Cần giá quay về [\d.]+–10\.162 VNĐ cùng điều kiện xác nhận/);
});

test('confirmation, expiry and missing data remain distinguishable', () => {
  const wait = replaySymbol('VIX', vix, benchmark, settings, '2025-07-09', false);
  const expired = replaySymbol('VIX', vix, benchmark, settings, '2025-07-04', false);
  const render = (a?: typeof wait, missing?: string) => renderToStaticMarkup(<ResearchTicket a={a} settings={settings} symbol="VIX" sectionRef={createRef<HTMLElement>()} missing={missing}/>);
  assert.match(render(wait), /RVOL ≥1\.3 và đóng gần đỉnh nến/);
  assert.match(render(wait), /Thấp hơn đáy vùng entry/);
  assert.match(render(wait), /Chờ cấu trúc vào mới có đủ dư địa tới TP1/);
  assert.equal(expired.decision, 'EXTENDED');
  assert.match(render(expired), /Kế hoạch cũ đã hết hiệu lực/);
  assert.doesNotMatch(render(expired), /Vùng entry/);
  assert.match(render(undefined, 'Mã chưa có OHLCV.'), /THIẾU DỮ LIỆU.*Mã chưa có OHLCV.*Tải lại giá của mã và VNINDEX/);
});

test('exact execution source and both targets come from the selected ticket', () => {
  const a = replaySymbol('VIX', vix, benchmark, settings, '2025-06-23', false);
  const primary = readTicket(a).primary!;
  assert.equal(primary.id, 'PULLBACK');
  assert.equal(readTicket(a).ticket, a.ticket);
  assert.equal(a.ticket?.tp1, 10295);
  assert.equal(a.ticket?.tp2, 10915);
  const html = renderToStaticMarkup(<ResearchTicket a={a} settings={settings} symbol="VIX" fitPlans={[{id:'DG_RETEST',name:primary.name}]} basisLabel="Mốc mô phỏng Replay"/>);
  assert.match(html, /Playbook của Scanner.*Pullback/);
  assert.match(html, /Đồ thị đang nghiêng về/);
  assert.match(html, /TP1<\/dt><dd>10\.295<\/dd>.*TP2<\/dt><dd>10\.915<\/dd>/);
  assert.match(html, /Giá đóng D1.*phiên 2025-06-23/);
  assert.match(html, /Nến D đã chốt đến 2025-06-23.*VNINDEX phiên 2025-06-23.*Mốc mô phỏng Replay/);
  const onlyResearch = renderToStaticMarkup(<ResearchTicket a={{...a,ticket:null}} settings={settings} symbol="VIX" fitPlans={[primary]}/>);
  assert.doesNotMatch(onlyResearch, /Vùng entry|Đồ thị đang nghiêng về/);
});

test('reopened intraday inputs keep their original finality and expose both refresh gates', () => {
  const session = '2025-07-22';
  const intraday = (f:Feed) => ({...replayPrefix(f,session), fetchedAt:Date.parse(`${session}T14:00:00+07:00`)});
  const a = analyze('VND',intraday(load('VND')),intraday(benchmark),settings,false,false,replayClock(session));
  const execution = readTicket(a);
  assert.equal(execution.action, a.action);
  assert.equal(execution.provisional, true);
  assert.equal(execution.needsRefresh, true);
  assert.equal(execution.ready, false);
  const html = renderToStaticMarkup(<ResearchTicket a={a} settings={settings} symbol="VND"/>);
  assert.match(html, /Giá D1 trong phiên · tạm tính.*phiên 2025-07-22/);
  assert.match(html, /Nến D đã chốt đến 2025-07-21.*Lấy giá lúc 14:00/);
  assert.match(html, /Cần cập nhật giá mã và VNINDEX sau phiên/);
});
