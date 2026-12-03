import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyDisclosure, dedupeDisclosureEvents, disclosureReaction,
  type DisclosureEvidence,
} from '../src/recommend/disclosure-events';
import type { Feed } from '../src/model';

const official = 'https://owa.hnx.vn/ftp/cims/notice.pdf';
const collect = Date.parse('2026-11-12T18:00:00+07:00');
const issue = 'ABC125016';
const source = (sentence:string,extra:Partial<DisclosureEvidence> = {}):DisclosureEvidence => ({
  issuer:'ABC',issuerName:'Công ty Cổ phần Alpha Beta',role:'ISSUER',instrumentId:issue,evidenceDate:'2026-11-05',
  publicationDate:'2026-11-05',sentence,officialUrl:official,page:2,source:'EXCHANGE',verified:true,collectedAt:collect,...extra,
});
const overdue = 'Công ty Cổ phần Alpha Beta xác nhận chậm thanh toán tiền lãi trái phiếu ABC125016 ngày 05/11/2026.';

test('original confirmed nonpayment is adverse; conditions, negation, corrections and recap are not', () => {
  const first = classifyDisclosure(source(overdue));
  assert.equal(first.kind,'PAYMENT_OVERDUE');
  assert.equal(first.adverse,true);
  assert.equal(first.amount,null);
  assert.equal(first.evidence.page,2);
  assert.equal(first.knownAt,collect);
  for (const [clause,kind] of [
    ['Trường hợp trái chủ chưa nhận được tiền theo điều khoản thanh toán trái phiếu ABC125016.', 'CONTRACT_TERM'],
    ['Công ty Cổ phần Alpha Beta xác nhận không chậm thanh toán trái phiếu ABC125016.', 'NEGATED'],
    ['Công ty Cổ phần Alpha Beta giải trình về việc chậm thanh toán trái phiếu ABC125016.', 'RECAP'],
    ['Công ty Cổ phần Alpha Beta đính chính công bố chậm thanh toán trái phiếu ABC125016.', 'CORRECTION'],
  ] as const) {
    const event = classifyDisclosure(source(clause));
    assert.equal(event.kind,kind);
    assert.equal(event.adverse,false);
  }
  const contradiction = classifyDisclosure(source('Công ty Cổ phần Alpha Beta đính chính công bố chậm trả trái phiếu ABC125016.'));
  const grouped = dedupeDisclosureEvents([first,{...first,evidence:{...first.evidence,page:3}},contradiction]);
  assert.equal(grouped.length,2);
  assert.equal(grouped[0].kind,'UNVERIFIED');
  assert.equal(grouped[0].conflicts?.length,2);
});

test('bond effects require matching linked instrument and publisher, and preserve remaining balances', () => {
  const input = source('Công ty Cổ phần Alpha Beta đã thanh toán một phần tiền lãi trái phiếu ABC125016.',{
    paymentAmount:{value:6_000_000,currency:'VND',sentence:'Số tiền lãi đã thanh toán: 6.000.000 đồng.'},
    paymentRemaining:{value:1_000_000,currency:'VND',sentence:'Số tiền còn lại chưa thanh toán: 1.000.000 đồng.'},
  });
  const partial = classifyDisclosure(input);
  assert.equal(partial.kind,'PAYMENT_PARTIAL');
  assert.deepEqual(partial.amount,{value:6_000_000,currency:'VND'});
  assert.deepEqual(partial.remainingAmount,{value:1_000_000,currency:'VND'});
  assert.equal(partial.adverse,false);
  assert.equal(classifyDisclosure({...input,role:'SUBSIDIARY'}).kind,'UNVERIFIED');
  assert.equal(classifyDisclosure({...input,instrumentId:'NOP125014'}).kind,'UNVERIFIED');
  assert.equal(classifyDisclosure({...input,verified:false}).kind,'UNVERIFIED');
  assert.equal(classifyDisclosure(source(overdue + ' Nghĩa vụ khác liên quan trái phiếu NOP125014.')).kind,'UNVERIFIED');
  const settled = classifyDisclosure(source('Công ty Cổ phần Alpha Beta đã hoàn tất thanh toán toàn bộ khoản gốc trái phiếu ABC125016.'));
  assert.equal(settled.kind,'PAYMENT_SETTLED');
  assert.equal(settled.adverse,false);
});

test('a formal warning needs the exact stock; effective date is distinct from publication', () => {
  const event = classifyDisclosure(source('Đưa cổ phiếu ABC của Công ty Cổ phần Alpha Beta vào diện bị cảnh báo',{
    instrumentId:null,effectiveSentence:'Quyết định này có hiệu lực kể từ ngày 10/11/2026.',
  }));
  assert.equal(event.kind,'WARNING_ON');
  assert.equal(event.effectiveDate,'2026-11-10');
  assert.equal(event.restriction,null);
  const off = classifyDisclosure(source('Đưa cổ phiếu ABC của Công ty Cổ phần Alpha Beta ra khỏi diện bị cảnh báo.',{instrumentId:null}));
  assert.equal(off.kind,'WARNING_OFF');
  assert.equal(off.adverse,false);
  assert.equal(classifyDisclosure(source('Đưa cổ phiếu XYZ vào diện bị cảnh báo; thông tin gửi ABC.',{instrumentId:null})).kind,'UNVERIFIED');
});

test('the same conversion has distinct stages and only realized, explicitly labeled effects count', () => {
  const proof = {
    eventRef:'46/2026-NQ.HĐQT-ABC',
    eventRefEvidence:'Căn cứ Nghị quyết 46/2026-NQ.HĐQT-ABC.',
    issuerBinding:{sentence:'CÔNG TY CỔ PHẦN TẬP ĐOÀN ĐẦU TƯ ALPHA BETA',page:1},
    issuerName:'Công ty Cổ phần Tập đoàn Đầu tư Alpha Beta',
    debtVnd:94_497_361_920,sharesAdded:2_779_328,
    debtAmountSentence:'Tổng giá trị trái phiếu đã chuyển đổi: 94.497.361.920 đồng.',
    sharesAmountSentence:'Số cổ phiếu đã phát hành: 2.779.328 cổ phiếu.',
  } as const;
  const approved = classifyDisclosure(source('Thông qua phương án phát hành cổ phiếu để chuyển đổi trái phiếu ABC125016.',proof));
  assert.equal(approved.kind,'CONVERSION_AUTHORIZED');
  assert.equal(approved.debtVnd,null);
  assert.equal(approved.proposedSharesAdded,2_779_328);
  const realized = classifyDisclosure(source('Tổng khối lượng trái phiếu đã chuyển đổi đợt này: 16 trái phiếu.',{
    ...proof,evidenceDate:'2026-11-06',publicationDate:'2026-11-06',
    instrumentBinding:{sentence:'Mã trái phiếu: ABC125016.',page:1},
  }));
  assert.equal(realized.kind,'CONVERSION_COMPLETED');
  assert.equal(realized.sharesAdded,2_779_328);
  assert.equal(realized.debtVnd,94_497_361_920);
  const registration = classifyDisclosure(source('Thông qua việc đăng ký tăng vốn điều lệ của Công Ty sau khi phát hành cổ phiếu để chuyển đổi Trái Phiếu',{
    ...proof,instrumentId:null,evidenceDate:'2026-11-07',publicationDate:'2026-11-07',
  }));
  assert.equal(registration.kind,'CAPITAL_REGISTRATION');
  assert.equal(registration.sharesAdded,null);
  assert.equal(registration.debtVnd,null);
  assert.equal(realized.groupId,registration.groupId);
  assert.notEqual(realized.eventId,registration.eventId);
  assert.equal(dedupeDisclosureEvents([realized,registration,realized]).length,2);
});

const sessions = ['2026-11-02','2026-11-03','2026-11-04','2026-11-05','2026-11-06','2026-11-09',
  '2026-11-10','2026-11-11','2026-11-12','2026-11-13'];
function feed(closes:number[],omit = -1):Feed {
  return {
    source:'VNDirect',fetchedAt:Date.parse('2026-11-13T17:00:00+07:00'),sessionDate:sessions.at(-1)!,
    cached:false,frequency:'D1',candles:closes.map((close,index) => ({
      time:Date.parse(sessions[index] + 'T07:00:00+07:00')/1000,open:close,close,high:close+3,low:close-3,volume:10_000,
    })).filter((_,i) => i !== omit),
  };
}
const stock = feed([105,103,102,95,90,91,94,96,86,92]);
const flat = () => feed(sessions.map(() => 100));
const market = {ABC:stock,VNINDEX:flat(),DEF:flat(),GHI:flat()};
const beforeOpen = Date.parse('2026-11-05T08:40:00+07:00');
const measured = classifyDisclosure(source(overdue,{publishedAt:beforeOpen}));
const requested = ['ABC','VNINDEX','DEF','GHI','GHI'];

test('reaction uses 3 shared VN sessions excluding self and confirms only at the second usable holding close', () => {
  const result = disclosureReaction(measured,{feeds:market,sectorSymbols:requested,asOf:'2026-11-11'});
  assert.equal(result.status,'READY');
  assert.deepEqual(result.reactionSessions,['2026-11-05','2026-11-06','2026-11-09']);
  assert.deepEqual(result.peerSymbols,['DEF','GHI']);
  assert.ok(Math.abs(result.excessPp! - 100*(91/102-1)) < 1e-9);
  assert.equal(result.initialLow,87);
  assert.equal(result.lowSession,'2026-11-06');
  assert.equal(result.standing,'CONFIRMED');
  assert.equal(result.standingSession,'2026-11-11');
  const firstCloseOnly = disclosureReaction(measured,{feeds:market,sectorSymbols:requested,asOf:'2026-11-10'});
  assert.equal(firstCloseOnly.standing,'WAITING');
  assert.equal(firstCloseOnly.standingSession,null);
  const subsequent = disclosureReaction(measured,{feeds:market,sectorSymbols:requested});
  assert.equal(subsequent.standing,'BROKEN');
  assert.equal(subsequent.standingSession,'2026-11-11');
  assert.equal(subsequent.breakSession,'2026-11-12');
});

test('date-only and after-matching-close releases start next session; app observation remains distinct', () => {
  const dateOnly = classifyDisclosure(source(overdue));
  assert.equal(disclosureReaction(dateOnly,{feeds:market,sectorSymbols:requested}).firstSession,'2026-11-06');
  const afterClose = classifyDisclosure(source(overdue,{publishedAt:Date.parse('2026-11-05T14:45:00+07:00')}));
  assert.equal(disclosureReaction(afterClose,{feeds:market,sectorSymbols:requested}).firstSession,'2026-11-06');
  const mixed = classifyDisclosure(source(overdue,{publishedAt:Date.parse('2026-11-05T10:00:00+07:00')}));
  assert.match(disclosureReaction(mixed,{feeds:market,sectorSymbols:requested}).priceCaveat ?? '',/trước giờ tin/);
  const actuallyKnown = disclosureReaction(mixed,{feeds:market,sectorSymbols:requested,availability:'OBSERVED'});
  assert.equal(actuallyKnown.firstSession,'2026-11-13');
  assert.equal(actuallyKnown.status,'WAITING_REACTION');
});

test('thin ex-self coverage and missing later data block standing without rewriting initial excess', () => {
  const tiny = disclosureReaction(measured,{feeds:market,sectorSymbols:['ABC','DEF'],asOf:'2026-11-11'});
  assert.equal(tiny.status,'MISSING_PEERS');
  assert.equal(tiny.peers,1);
  assert.equal(tiny.excessPp,null);
  assert.notEqual(tiny.stockReturnPct,null);
  const incomplete = disclosureReaction(measured,{
    feeds:{...market, GHI:feed(sessions.map(() => 100),7)},sectorSymbols:requested,asOf:'2026-11-11',
  });
  assert.equal(incomplete.status,'READY');
  assert.equal(incomplete.peers,2);
  assert.equal(incomplete.standing,'MISSING_DATA');
  const newer = classifyDisclosure(source(overdue,{evidenceDate:'2026-11-10',publicationDate:'2026-11-10'}));
  assert.equal(disclosureReaction(measured,{feeds:market,sectorSymbols:requested,asOf:'2026-11-11',laterEvents:[newer]}).standing,'BLOCKED');
});
