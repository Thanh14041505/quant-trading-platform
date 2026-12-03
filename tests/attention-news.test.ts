import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {ATTENTION_FEEDS,createAttentionCollector,matchAttentionHeadline,readAttentionRss} from '../server/attention-news.mjs';

const seed = Date.parse('2026-12-03T10:00:00+07:00');
const step = 20*60_000;
const firstId = '20261203093300000';
const secondId = '20261203101400000';
const source = 'https://cafef.vn';
const previousTimestamp = 'Thu, 03 Dec 26 09:33:00 +0700';
const itemUrl = (id:string) => source+'/thi-truong-'+id+'.chn';

function item(id:string,title:string,publication:string,url=itemUrl(id),guid=url) {
  return '<item><title><![CDATA['+title+']]></title><link>'+url+'</link><guid>'+guid+'</guid><pubDate>'+publication+'</pubDate></item>';
}

function feedXml(channel:string,records:string[]) {
  return '<?xml version="1.0"?><rss version="2.0"><channel><title>CafeF</title><link>'+source+channel+'</link>'+records.join('')+'</channel></rss>';
}

test('reads CafeF publication precision and refuses cross-source or conflicting article links',()=>{
  const feed = ATTENTION_FEEDS[0];
  const raw = [
    item(firstId,'Ngân hàng TMCP Đại Chúng Việt Nam công bố kế hoạch',previousTimestamp),
    item(secondId,'Mã cổ phiếu FPT tiếp tục tăng','2026-12-03'),
    item('20261203080000000','Không được lấy từ nguồn ngoài',previousTimestamp,'https://other.example/thi-truong-20261203080000000.chn'),
    item('20261203080100000','Công bố bắt buộc không phải tin biên tập',previousTimestamp,source+'/du-lieu/thi-truong-20261203080100000.chn'),
    item('20261203080200000','Link và GUID khác nhau',previousTimestamp,itemUrl('20261203080200000'),itemUrl('20261203080300000')),
  ];
  const parsed = readAttentionRss(feedXml(feed.channel,raw),feed,seed);
  assert.equal(parsed.itemCount,5);
  assert.equal(parsed.rejected,4);
  assert.deepEqual(parsed.rows.map(({id,timePrecision,publishedAt,publishedDate})=>[id,timePrecision,publishedAt,publishedDate]),[
    ['cafef:'+firstId,'time',Date.parse('2026-12-03T09:33:00+07:00'),'2026-12-03'],
    ['cafef:'+secondId,'day',null,'2026-12-03'],
  ]);
  assert.throws(()=>readAttentionRss(feedXml(ATTENTION_FEEDS[1].channel,raw),feed,seed),/Namespace/);
  assert.throws(()=>readAttentionRss('<!DOCTYPE rss>'+feedXml(feed.channel,raw),feed,seed),/không phải RSS/);
});

test('PCB needs verified issuer or explicit stock context. Bare tickers and PCBs are excluded',()=>{
  assert.deepEqual(matchAttentionHeadline('Thị trường bo mạch in PCB tăng mạnh, FPT tiếp tục được nhắc tới',['FPT','PCB']),[]);
  assert.deepEqual(matchAttentionHeadline('Mã PCB trên bảng mạch điện tử',['PCB']),[]);
  assert.deepEqual(matchAttentionHeadline('HOSE: PCB chuẩn bị có thông báo mới',['PCB']),[]);
  assert.equal(matchAttentionHeadline('CỔ PHIẾU PCB TĂNG',['PCB'])[0].symbol,'PCB');
  assert.equal(matchAttentionHeadline('HOSE: KLB chuẩn bị có thông báo mới',['KLB'])[0].symbol,'KLB');
  assert.deepEqual(matchAttentionHeadline('Cổ phiếu PCB và mã chứng khoán CXYZ tăng mạnh',['PCB','CXYZ']).map(match=>[match.symbol,match.method]),[
    ['PCB','explicit'],['CXYZ','explicit'],
  ]);
  assert.deepEqual(matchAttentionHeadline('PVcomBank và Tập đoàn FPT công bố kết quả',['FPT','PCB','VCB']).map(match=>[match.symbol,match.method]),[
    ['FPT','alias'],['PCB','alias'],
  ]);
  assert.deepEqual(matchAttentionHeadline('Trường tiểu học FPT và Công ty PCB',['FPT','PCB']),[]);
});

test('polling archives actual observed overlap, retains correction time and breaks on partial/redirect',async()=>{
  const cacheDir = await mkdtemp(join(tmpdir(),'finlens-rss-'));
  let at = seed;
  let requests = 0;
  let round = 0;
  const fetcher = async (url:string,options:RequestInit) => {
    assert.equal(options.redirect,'manual');
    const feed = ATTENTION_FEEDS.find(value=>value.url===url);
    assert.ok(feed);
    requests++;
    if(round===3 && feed===ATTENTION_FEEDS[0]) return new Response(null,{
      status:302,headers:{location:'https://other.example/alternate'},
    });
    const records = [item(firstId,round<2?'Tập đoàn FPT công bố kế hoạch':'Tập đoàn FPT điều chỉnh kế hoạch',previousTimestamp)];
    if(round>=1) records.unshift(item(secondId,'Vinhomes mở bán','Thu, 03 Dec 26 10:14:00 +0700'));
    if(round===3 && feed===ATTENTION_FEEDS[1]) records.push(item('20261203101500000','Vietcombank','2026-12-03'));
    return new Response(feedXml(feed.channel,records),{headers:{'content-type':'application/rss+xml'}});
  };
  try {
    const options = {fetcher,now:()=>at,cacheDir};
    const collector = createAttentionCollector(options);
    const [cold,concurrent] = await Promise.all([collector.read(['FPT','VHM','CXYZ']),collector.read(['FPT'])]);
    assert.equal(requests,2);
    assert.equal(cold.items.length,1);
    assert.equal(cold.items[0].firstSeenAt,seed);
    assert.equal(cold.persistence,'disk');
    assert.deepEqual(cold.supportedSymbols,['FPT','VHM']);
    assert.deepEqual(cold.feeds.map(feed=>[feed.status,feed.coverage]),[['ok',[]],['ok',[]]]);
    assert.deepEqual(concurrent.items[0].sourceIds,['cafef-companies','cafef-securities']);
    at += step; round++;
    const bridged = await collector.read(['FPT','VHM']);
    assert.equal(requests,4);
    assert.equal(bridged.items.length,2);
    assert.deepEqual(bridged.feeds.map(feed=>feed.coverage),[[{from:seed,to:at}],[{from:seed,to:at}]]);
    assert.equal(bridged.items.find(value=>value.id==='cafef:'+secondId)?.firstSeenAt,at);
    at += step; round++;
    const reopened = createAttentionCollector(options);
    const corrected = await reopened.read(['FPT','VHM']);
    const correctedFpt = corrected.items.find(value=>value.id==='cafef:'+firstId);
    assert.equal(correctedFpt?.firstSeenAt,seed);
    assert.equal(correctedFpt?.correctionAt,at);
    assert.equal(correctedFpt?.eventId,'cafef:'+firstId);
    const lastCovered = at;
    at += step; round++;
    const disrupted = await reopened.read(['FPT','VCB','VHM']);
    assert.equal(disrupted.feeds[0].status,'error');
    assert.match(disrupted.feeds[0].error??'',/HTTP 302/);
    assert.equal(disrupted.feeds[1].status,'partial');
    assert.equal(disrupted.items.find(value=>value.tickerMatches.some((match:{symbol:string})=>match.symbol==='VCB'))?.timePrecision,'day');
    at += step; round++;
    const recovered = await reopened.read(['FPT','VHM']);
    assert.deepEqual(recovered.feeds.map(feed=>feed.coverage),[
      [{from:seed,to:lastCovered}],[{from:seed,to:lastCovered}],
    ]);
    at += 5*60*60_000; round++;
    const late = await reopened.read(['FPT','VHM']);
    assert.deepEqual(late.feeds.map(feed=>feed.coverage),[
      [{from:seed,to:lastCovered}],[{from:seed,to:lastCovered}],
    ]);
  } finally {await rm(cacheDir,{recursive:true,force:true});}
});

test('cross-feed disagreement does not revise a canonical article or open a coverage interval',async()=>{
  let at = seed;
  const collector = createAttentionCollector({
    now:()=>at,
    fetcher:async (url:string)=>{
      const feed = ATTENTION_FEEDS.find(value=>value.url===url);
      assert.ok(feed);
      const title = at>seed && feed===ATTENTION_FEEDS[1] ? 'Tập đoàn FPT thay đổi thông tin':'Tập đoàn FPT công bố kế hoạch';
      return new Response(feedXml(feed.channel,[item(firstId,title,previousTimestamp)]),{headers:{'content-type':'text/xml'}});
    },
  });
  const first = await collector.read(['FPT']);
  at += step;
  const conflict = await collector.read(['FPT']);
  assert.deepEqual(conflict.items,first.items);
  assert.deepEqual(conflict.feeds.map(feed=>[feed.status,feed.rejected,feed.coverage]),[['partial',1,[]],['partial',1,[]]]);
});
