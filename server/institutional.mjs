const sources = {f: 'GDKhoiNgoai', p: 'GDTuDoanh'};
const cache = new Map(), pending = new Map();

export function readRows(payload, symbol, side) {
  const list = side === 'f' ? payload?.Data?.Data : payload?.Data?.Data?.ListDataTudoanh;
  if (payload?.Success !== true || !Array.isArray(list)) throw Error('CafeF trả sai cấu trúc dữ liệu.');
  const rows = new Map();
  for (const r of list) {
    if (r.Symbol !== symbol) continue;
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(side === 'f' ? r.Ngay : r.Date);
    if (!match || ![r.GtMua,r.GtBan].every(v => Number.isSafeInteger(v) && v >= 0)) continue;
    const date = [match[3],match[2],match[1]].join('-'), time = Date.parse(date);
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0,10) !== date) continue;
    const net = r.GtMua-r.GtBan;
    if (rows.has(date) && rows.get(date)!==net) throw Error('Số liệu trùng phiên khác giá trị.');
    rows.set(date,net);
  }
  if (list.length && !rows.size) throw Error('Thiếu dòng đúng mã hoặc sai đơn vị/ngày.');
  return rows;
}

async function fetchSide(symbol, side) {
  const url = new URL('https://cafef.vn/du-lieu/Ajax/PageNew/DataHistory/'+sources[side]+'.ashx');
  url.search = new URLSearchParams({Symbol:symbol,StartDate:'',EndDate:'',PageIndex:'1',PageSize:'250'});
  const res = await fetch(url,{signal:AbortSignal.timeout(10500)});
  if (!res.ok) throw Error('CafeF HTTP '+res.status);
  return readRows(await res.json(),symbol,side);
}

async function load(symbol) {
  const cached = cache.get(symbol);
  if (cached && Date.now()-cached.fetchedAt<15*60000) return cached;
  if (pending.has(symbol)) return pending.get(symbol);
  const task = (async () => {
    const sides = Object.keys(sources), values = await Promise.allSettled(sides.map(k => fetchSide(symbol,k)));
    const dates = new Map(), errors = {};
    values.forEach((v,i) => {
      const side=sides[i];
      if (v.status==='rejected') { errors[side]=v.reason.message; return; }
      for (const [date,net] of v.value) {
        const row=dates.get(date) ?? {symbol,date,f:null,p:null,v:null};
        row[side]=net; dates.set(date,row);
      }
    });
    if (Object.keys(errors).length===2) throw Error(Object.values(errors).join(' · '));
    const result={symbol,source:'CafeF',unit:'VND',fetchedAt:Date.now(),errors,rows:[...dates.values()].sort((a,b)=>a.date.localeCompare(b.date))};
    if (!Object.keys(errors).length && result.rows.length) {
      if (cache.size>=500) cache.delete(cache.keys().next().value);
      cache.set(symbol,result);
    }
    return result;
  })();
  pending.set(symbol,task);
  try { return await task; } finally { pending.delete(symbol); }
}

export async function institutionalHandler(req,res) {
  res.setHeader('Content-Type','application/json; charset=utf-8');
  const fail=(status,error)=>{res.statusCode=status;res.end(JSON.stringify({error}));};
  if(req.method!=='GET') return fail(405,'Chỉ hỗ trợ GET.');
  if(process.env.MARKET_API_KEY && req.headers['x-market-key']!==process.env.MARKET_API_KEY) return fail(401,'Cần access key trong Cài đặt.');
  const symbol=new URL(req.url,'http://localhost').searchParams.get('symbol')?.toUpperCase();
  if(!/^[A-Z][A-Z0-9]{1,7}$/.test(symbol || '')) return fail(400,'Mã không hợp lệ.');
  try { res.end(JSON.stringify(await load(symbol))); } catch(e) { fail(502,e.message); }
}
