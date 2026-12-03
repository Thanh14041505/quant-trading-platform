"""Point-in-time research on a single symbol or explicitly aggregated universe.
One row per VN session. Inputs are changes already aligned to their VN availability.
"""
import argparse, json
from pathlib import Path
import numpy as np
import pandas as pd
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('csv')
p.add_argument('--output',required=True)
p.add_argument('--events',help='Optional CSV with date,label (VN session when event became public)')
p.add_argument('--flow',choices=['foreign','prop'],default='foreign')
p.add_argument('--cost-bps',type=float,default=40)
args=p.parse_args()
if args.cost_bps<0 or not np.isfinite(args.cost_bps): p.error('Invalid round-trip transaction cost')
df=pd.read_csv(args.csv,parse_dates=['date']).set_index('date').sort_index()
if df.index.has_duplicates or df.index.hasnans: raise ValueError('Require one dated row per session')
fields=['us10y_change_bp','dxy_return','usdvnd_return','vnindex_return','etf_net_vnd']
required=fields+['foreign_net_vnd','prop_net_vnd','turnover_vnd','stock_open','stock_close']
df[required]=df[required].apply(pd.to_numeric,errors='raise')
if np.isinf(df[required].to_numpy()).any(): raise ValueError('Infinite input')
flow=df[args.flow+'_net_vnd']/df.turnover_vnd.where(df.turnover_vnd>0)
def corr(a,b,method):
    xy=pd.concat([a,b],axis=1).dropna()
    if len(xy)<10 or (xy.nunique()<2).any(): return {'n':len(xy),'r':None}
    if method=='spearman': xy=xy.rank()
    return {'n':len(xy),'r':float(xy.iloc[:,0].corr(xy.iloc[:,1]))}
out={'sessions':len(df),'first':str(df.index.min().date()),'last':str(df.index.max().date()),'flow':args.flow,'correlations':{},'regression':{},'rolling':{},'walk_forward':[],'events':[]}
for k in fields:
    out['correlations'][k]={lag:{m:corr(flow,df[k].shift(lag),m) for m in ['pearson','spearman']} for lag in [0,1,3,5,10,20]}
    out['rolling'][k]={w:{str(d.date()):float(v) for d,v in flow.rolling(w,min_periods=w).corr(df[k]).dropna().items() if np.isfinite(v)} for w in [60,120,252]}
def fit(x,y):
    sample=x.assign(y=y).dropna()
    if len(sample)<60:return None
    a=sample[fields];mu=a.mean();sd=a.std()
    if (sd<=0).any(): return None
    design=np.column_stack([np.ones(len(a)),(a-mu)/sd])
    beta,_,rank,_=np.linalg.lstsq(design,sample.y,rcond=None)
    return (mu,sd,beta,len(a)) if rank==len(fields)+1 else None
est=fit(df[fields],flow)
if est:
    mu,sd,beta,n=est
    out['regression']={'n':n,'intercept':float(beta[0]-(mu*beta[1:]/sd).sum()),'slopes':(pd.Series(beta[1:],index=fields)/sd).to_dict()}
# EOD signal, next open entry, close after five sessions. Scheduled non-overlapping opportunities.
ret=df.stock_close.shift(-5)/df.stock_open.shift(-1).where(df.stock_open.shift(-1)>0)-1
for start in range(252,len(df)-5,60):
    train=fit(df[fields].iloc[:start],flow.iloc[:start])
    if not train: continue
    mu,sd,beta,nt=train
    end=min(start+60,len(df)-5)
    pred=beta[0]+((df[fields].iloc[start:end]-mu)/sd).dot(beta[1:])
    truth=flow.iloc[start:end]
    panel=pd.concat([truth.rename('actual'),pred.rename('pred')],axis=1).dropna()
    slots=ret.iloc[start:end:5].dropna()
    chosen=slots[pred.reindex(slots.index)>0]
    out['walk_forward'].append({'start':str(df.index[start].date()),'train_n':nt,'test_n':len(panel),
        'flow_prediction_mae':float((panel.actual-panel.pred).abs().mean()) if len(panel) else None,
        'selected':len(chosen),'baseline_slots':len(slots),'mean_net_trade':float(chosen.mean()-args.cost_bps/10000) if len(chosen) else None,
        'baseline_mean_net_trade':float(slots.mean()-args.cost_bps/10000) if len(slots) else None})
if args.events:
    for e in pd.read_csv(args.events).itertuples():
        date=pd.Timestamp(e.date)
        if date not in df.index:continue
        i=df.index.get_loc(date)
        def event_mean(a):
            return float(a.mean()) if len(a)==5 and a.notna().all() else None
        out['events'].append({'date':str(date.date()),'label':str(e.label),'pre5':event_mean(flow.iloc[max(0,i-5):i]),
            'day0':float(flow.iloc[i]) if pd.notna(flow.iloc[i]) else None,'post5':event_mean(flow.iloc[i+1:i+6])})
with Path(args.output).open('x',encoding='utf8') as h: json.dump(out,h,ensure_ascii=False,allow_nan=False)
