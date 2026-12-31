// Only codes observed in VNDirect's live ratios response (2026-10-25).
// Values stay in provider units; percentages are fractions, multiplied only in display.
export const METRICS = {
 operatingEbitda:['OPERATING_EBITDA_TR','EBITDA hoạt động TTM','VND','quarter'],
 cfoTTM:['CFO_TO_SALES_TR','CFO / doanh thu TTM','fraction','quarter'],
 inventoryTurnover:['INVENTORY_TURNOVER_TR_AVG5Q','Vòng quay tồn kho TTM','x','quarter'],
 nim:['NET_INTEREST_MARGIN_TR_AVG5Q','NIM TTM','fraction','quarter'],npl:['BAD_LOANS_RATIO_AQ','Nợ xấu / dư nợ','fraction','quarter'],llr:['PROVISION_BAD_LOANS_AQ','Bao phủ nợ xấu','fraction','quarter'],
 roic:['ROIC_TR_AVG5Q','ROIC TTM','fraction','quarter'],ebitdaGrowth:['OPERATING_EBITDA_TR_GRYOY','EBITDA hoạt động TTM YoY','fraction','quarter'],
 roe4:['ROAE_TR_AVG4Q','ROE TTM / vốn bình quân 4 quý','fraction','quarter'],roa4:['ROAA_TR_AVG4Q','ROA TTM / TS bình quân 4 quý','fraction','quarter'],
 pe:['PRICE_TO_EARNINGS','P/E','x','daily'],pb:['PRICE_TO_BOOK','P/B','x','daily'],eps:['EPS_TR','EPS TTM','VND/share','quarter'],bvps:['BVPS_CR','BVPS hiện tại','VND/share','daily'],roe:['ROAE_TR_AVG5Q','ROE TTM / vốn bình quân 5 quý','fraction','quarter'],roa:['ROAA_TR_AVG5Q','ROA TTM / TS bình quân 5 quý','fraction','quarter'],dividend:['DIVIDEND_YIELD','Dividend yield · provider','fraction','daily'],marketcap:['MARKETCAP','Vốn hóa','VND','daily'],shares:['OUTSTANDING_SHARES','CP lưu hành','shares','quarter'],revenue:['NET_SALES_TR','Doanh thu thuần TTM','VND','quarter'],profit:['NET_PROFIT_TR','LN ròng TTM','VND','quarter'],margin:['NET_MARGIN_TR','Biên LN ròng TTM','fraction','quarter'],epsGrowth:['EPS_TR_GRYOY','EPS TTM YoY','fraction','quarter'],revenueGrowth:['NET_SALES_TR_GRYOY','Doanh thu TTM YoY','fraction','quarter'],profitGrowth:['NET_PROFIT_TR_GRYOY','LN ròng TTM YoY','fraction','quarter'],debtEquity:['DEBT_TO_EQUITY_AQ','Nợ vay / vốn chủ','x','quarter'],equity:['OWNERS_EQUITY_AQ','Vốn chủ sở hữu','VND','quarter'],cfo:['CFO_YD','CFO lũy kế từ đầu năm','VND','quarter'],cfoSales:['CFO_TO_SALES_YD','CFO / DT lũy kế','fraction','quarter'],profitYD:['OPERATING_PROFIT_YD','LN hoạt động lũy kế','VND','quarter'],netCashEquity:['NET_CASH_TO_EQUITY_AQ','Tiền ròng / vốn chủ','fraction','quarter']
};
export const RATIO_CODES=new Set(Object.values(METRICS).map(x=>x[0]));
export const CORE_LATEST=['pe','pb','bvps','dividend','marketcap','shares'];
export const SCHEMA=1;
export function validSymbols(input,max=20){if(typeof input!=='string'||input.length>1000)throw Error('Danh sách mã không hợp lệ.');const out=[...new Set(input.toUpperCase().split(/[\s,;]+/).filter(Boolean))];if(!out.length||out.length>max||out.some(s=>! /^[A-Z][A-Z0-9]{1,7}$/.test(s)))throw Error(`Cần 1–${max} mã hợp lệ.`);return out;}
export const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'});
export function isIsoDay(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;}

// Fixed, audited metric groups for the batch endpoint. No caller-provided ratio expression.
export const DAILY_FIELDS=['pe','pb','bvps'];
export const FISCAL_FIELDS=['eps','roe','roe4','roa','roa4','roic','margin','debtEquity','profitGrowth','revenueGrowth',
 'ebitdaGrowth','nim','llr','npl','cfoSales','cfoTTM','inventoryTurnover','profit','revenue','cfo',
 'operatingEbitda','shares','equity','netCashEquity','epsGrowth'];
