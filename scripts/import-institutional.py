"""Fetch CafeF via the optional VietFin client, preserving unknown inputs as blanks."""
import argparse
import csv
import datetime
from decimal import Decimal
from pathlib import Path
from vietfin import vf

p = argparse.ArgumentParser(description=__doc__)
p.add_argument('symbols', nargs='+')
p.add_argument('--start', required=True, type=datetime.date.fromisoformat)
p.add_argument('--end', type=datetime.date.fromisoformat, default=datetime.date.today())
p.add_argument('--foreign-unit-vnd', required=True, type=int, choices=[1,1000,1000000,1000000000])
p.add_argument('--prop-unit-vnd', required=True, type=int, choices=[1,1000,1000000,1000000000])
p.add_argument('--output', required=True, type=Path)
args = p.parse_args()
if args.output.exists() or args.end < args.start:
    p.error('Choose a new output path and a valid date range.')
rows = {}
for symbol in sorted(set(s.upper() for s in args.symbols)):
    for side, query, scale in [('foreign',vf.equity.ownership.foreign_trading,args.foreign_unit_vnd),
                               ('prop',vf.equity.ownership.prop_trading,args.prop_unit_vnd)]:
        table = query(symbol=symbol, provider='cafef', start_date=str(args.start), end_date=str(args.end)).to_df()
        if 'date' not in table.columns:
            table = table.reset_index()
        for row in table.to_dict('records'):
            date = datetime.date.fromisoformat(str(row['date'])[:10])
            if not args.start <= date <= args.end or str(row.get('symbol',symbol)).upper()!=symbol:
                raise ValueError('Unexpected symbol/date returned by provider.')
            value = (Decimal(str(row['net_trading_value'])) if side=='foreign' else
                     Decimal(str(row['bid_value']))-Decimal(str(row['ask_value'])))*scale
            if not value.is_finite():
                continue
            dest = rows.setdefault((date,symbol),{})
            if side in dest and dest[side]!=value:
                raise ValueError(f'Conflicting {date} {symbol} {side}')
            dest[side] = value
if not rows:
    raise SystemExit('Provider returned no observations.')
with args.output.open('x',encoding='utf8',newline='') as handle:
    writer = csv.writer(handle)
    writer.writerow(['date','symbol','foreign_net_vnd','prop_net_vnd','turnover_vnd'])
    for (date,symbol),record in sorted(rows.items()):
        writer.writerow([date,symbol,record.get('foreign'),record.get('prop'),None])
print(len(rows),'rows. Join same-scope turnover in VND before interpreting ratios.')
