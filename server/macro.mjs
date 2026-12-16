import { today, isIsoDay } from '../src/hold/catalog.mjs';
const ids = {
  fed: 'DFF',
  us10y: 'DGS10',
  us2y: 'DGS2',
  usd: 'DTWEXBGS',
  cny: 'DEXCHUS',
  oil: 'DCOILBRENTEU',
  copper: 'PCOPPUSDM',
  ore: 'PIORECRUSDM',
  coal: 'PCOALAUUSDM',
  rubber: 'PRUBBUSDM'
};
const fx = 'https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx?b=1';
const nso = 'https://www.nso.gov.vn/du-lieu-va-so-lieu-thong-ke/';
export function fredRows(series, text, day) {
  const [header, ...lines] = text.trim().split(/\r?\n/);
  if (header !== 'observation_date,' + ids[series]) return [];
  return lines
    .slice(-60)
    .flatMap((line) => {
      const [period, n] = line.split(',');
      if (!isIsoDay(period) || period > day || !n || !Number.isFinite(+n)) return [];
      return [
        {
          series,
          period,
          value: +n,
          availableOn: day,
          source: 'https://fred.stlouisfed.org/series/' + ids[series]
        }
      ];
    })
    .slice(-2);
}
export function usdRow(xml, day) {
  const date = xml.match(/<DateTime>(\d{1,2})\/(\d{1,2})\/(\d{4}) /);
  const price = xml.match(/<Exrate\s+CurrencyCode="USD"[^>]*\sSell="([\d.,]+)"/);
  if (!date || !price) return [];
  const period = [date[3], date[1].padStart(2, '0'), date[2].padStart(2, '0')].join('-');
  const value = Number(price[1].replaceAll(',', ''));
  return isIsoDay(period) && period <= day && value > 10000 && value < 100000
    ? [{ series: 'fx', period, value, availableOn: day, source: fx }]
    : [];
}
export function nsoRows(html, source, day) {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\s+/g, ' ');
  const date = text.match(/Kỳ tham chiếu:\s*(\d{1,2})\/(\d{4})\b/i);
  if (!date) return [];
  const period = date[2] + '-' + date[1].padStart(2, '0') + '-01';
  if (!isIsoDay(period) || period > day) return [];
  return ['cpi', 'iip'].flatMap((series) => {
    const prefix =
      series === 'cpi'
        ? /Chỉ số giá tiêu dùng \(CPI\) tháng /i
        : /Chỉ số sản xuất công nghiệp \(IIP\) (?:tháng [^.;]{1,25} )?ước /i;
    const paragraph = text.split(prefix)[1]?.split(/\.\s/)[0] ?? '';
    const match = paragraph.slice(0, 210).match(/(tăng|giảm)\s+(\d+(?:,\d+)?)% so với cùng kỳ năm trước/i);
    if (!match) return [];
    const value = Number(match[2].replace(',', '.')) * (match[1] === 'giảm' ? -1 : 1);
    return Math.abs(value) <= 100 ? [{ series, period, value, availableOn: day, source }] : [];
  });
}
async function read(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(7500), redirect: 'error' });
  if (!r.ok) throw Error('upstream');
  let size = 0;
  const chunks = [];
  for await (const chunk of r.body) {
    size += chunk.length;
    if (size > 1_500_000) throw Error('size');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString();
}
async function collect() {
  const day = today();
  const jobs = Object.entries(ids).map(([key, id]) => [
    key,
    async () => fredRows(key, await read('https://fred.stlouisfed.org/graph/fredgraph.csv?id=' + id), day)
  ]);
  jobs.push(
    ['fx', async () => usdRow(await read(fx), day)],
    [
      'NSO',
      async () => {
        const url = (await read(nso)).match(
          /href="(https:\/\/www\.nso\.gov\.vn\/bai-top\/\d{4}\/\d{2}\/bao-cao-tinh-hinh-kinh-te-xa-hoi-[a-z0-9-]+\/)"/
        )?.[1];
        return url ? nsoRows(await read(url), url, day) : [];
      }
    ]
  );
  const results = await Promise.all(
    jobs.map(async ([key, run]) => {
      try {
        return await run();
      } catch {
        return [];
      }
    })
  );
  const rows = results.flat();
  const missing = [...Object.keys(ids), 'fx', 'cpi', 'iip'].filter((k) => !rows.some((x) => x.series === k));
  return { rows, missing, day };
}
let pending,
  until = 0;
export async function macroHandler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') {
    res.statusCode = 405;
    return res.end('{}');
  }
  if (process.env.MARKET_API_KEY && req.headers['x-market-key'] !== process.env.MARKET_API_KEY) {
    res.statusCode = 401;
    return res.end('{}');
  }
  if (!pending || until < Date.now()) {
    until = Date.now() + 15 * 60000;
    pending = collect();
  }
  res.end(JSON.stringify(await pending));
}
