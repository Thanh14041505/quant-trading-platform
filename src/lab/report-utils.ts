import type { BacktestResult, Trade } from '../backtest';
import { vnDateFromUnix as day } from '../quant/dates';

export function tradeStats(report: BacktestResult) {
  let losses = 0,
    streak = 0,
    underwater = 0,
    longest = 0,
    net = 0,
    best = 0;
  for (const t of report.trades) {
    losses = t.netPnl < 0 ? losses + 1 : 0;
    streak = Math.max(losses, streak);
    net += t.netPnl;
    best = Math.max(best, t.netPnl);
  }
  for (const p of report.equity) {
    underwater = p.drawdown < 0 ? underwater + 1 : 0;
    longest = Math.max(longest, underwater);
  }
  return {
    streak,
    longest,
    net,
    contribution: net > 0 ? (100 * best) / net : null,
    withoutBest: best ? net - best : null,
  };
}
export function csv(rows: unknown[][]) {
  return (
    '\uFEFF' +
    rows
      .map((row) =>
        row
          .map((v) => {
            const value = typeof v === 'string' && /^[=+@-]/.test(v) ? "'" + v : String(v ?? '');
            return '"' + value.replaceAll('"', '""') + '"';
          })
          .join(','),
      )
      .join('\r\n')
  );
}
export function download(name: string, body: string) {
  const url = URL.createObjectURL(
    new Blob([body], { type: name.endsWith('.csv') ? 'text/csv;charset=utf-8' : 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function tradeRows(trades: Trade[]) {
  return [
    [
      'signal_date',
      'entry_date',
      'exit_date',
      'entry_VND',
      'exit_VND',
      'shares',
      'net_PnL_VND',
      'fees_VND',
      'return_pct',
      'hold_sessions',
      'mae_pct',
      'mfe_pct',
      'SL_VND',
      'TP_VND',
      'reason',
      'exit_signal_date',
      'exit_detail',
      'position_id',
      'partial',
    ],
    ...trades.map((t) => [
      day(t.signalTime),
      day(t.entryTime),
      day(t.exitTime),
      t.entry,
      t.exit,
      t.shares,
      t.netPnl,
      t.fees,
      t.returnPct,
      t.holdSessions,
      t.maePct,
      t.mfePct,
      t.stop,
      t.tp,
      t.reason,
      t.exitSignalTime ? day(t.exitSignalTime) : '',
      t.exitDetail,
      t.positionId ?? t.entryTime,
      t.partial ?? false,
    ]),
  ];
}
