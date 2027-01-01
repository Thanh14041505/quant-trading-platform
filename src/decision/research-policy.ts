// Explicit research-only execution overrides. Never stored in Settings or passed
// by the live analysis worker. Each axis preserves all other rule inputs.
export interface ResearchPolicy {
  readonly strongBearLeader?:boolean;
  readonly exposureSizing?:boolean;
  readonly ignoreMarketGates?:boolean;
  readonly ignoreFocusScore?:boolean;
  readonly ignoreMarketFreeze?:boolean;
}
export const POLICY_EXPERIMENTS = {
  A_BASELINE:{strongBearLeader:false,exposureSizing:false},
  B_SIZE_ONLY:{strongBearLeader:false,exposureSizing:true},
  C_LEADER_ONLY:{strongBearLeader:true,exposureSizing:false},
  D_BOTH:{strongBearLeader:true,exposureSizing:true},
  FREEZE_DIAGNOSTIC:{ignoreMarketFreeze:true},
} as const satisfies Record<string,ResearchPolicy>;
export type Experiment = keyof typeof POLICY_EXPERIMENTS;

// Chỉ phát lại. Không ghép vào POLICY_EXPERIMENTS để giữ nguyên các phép thử cũ.
export const OPPORTUNITY_POLICIES = {
  NO_MARKET:{ignoreMarketGates:true, exposureSizing:false},
  NO_SCORE:{ignoreFocusScore:true},
  NEITHER:{ignoreMarketGates:true,ignoreFocusScore:true,exposureSizing:false},
} as const satisfies Record<string,ResearchPolicy>;
