// npm consumes the first separator. Some shells/users pass an extra "-- port".
export function localPort(args, envPort) {
  let port;
  for (let i=0;i<args.length;i++) {
    const flag=args[i];
    if (flag==='--production'||flag==='--') continue;
    if (flag==='--port'||flag==='port'||flag==='-p') port=args[++i]??'';
    else if (flag.startsWith('--port=')) port=flag.slice(7);
    else throw Error('Tham số không hợp lệ. Dùng npm run dev -- --port 8081');
  }
  const raw=port??(envPort||'8080');
  if (!/^\d+$/.test(raw)||Number(raw)<1||Number(raw)>65535)
    throw Error('Cổng phải là số nguyên từ 1 đến 65535. Dùng npm run dev -- --port 8081');
  return Number(raw);
}
