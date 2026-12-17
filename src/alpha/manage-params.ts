import type {PlanKind} from '../entry-pricing';
// Sinh từ study:runner để không đặt R bằng tay. Chỉ dùng sau ngày chốt.
export const asOf='2026-12-16';
export const params:Partial<Record<PlanKind,{n:number;p25:number|null}>>={
  "BREAKOUT": {
    "n": 1,
    "p25": -0.24219845722300173
  },
  "PULLBACK": {
    "n": 1,
    "p25": -0.8372093023255814
  }
};
