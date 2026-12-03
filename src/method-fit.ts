import {contextPrefers,type MarketContext} from './market-context';
import type {Evidence, Playbook} from './execution';
import {playbookFamilies, playbookIsLead, type StrategyProfile} from './strategy-profile';

function coverage(items: Evidence[]) {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  const matched = items.reduce((sum, item) => sum + (item.ok ? item.weight : 0), 0);
  return total > 0 ? matched / total : 0;
}

/** Describe existing setups. Decisions and target economics never enter this ordering. */
export function rankByMethodFit(plans: Playbook[], profile: StrategyProfile = {}, context?:MarketContext) {
  return plans.filter(p => playbookIsLead(p, profile))
    .map(plan => {
      const leads = plan.evidence.filter(e => e.role === 'lead');
      const confirmations = plan.evidence.filter(e => e.role === 'confirm');
      return {plan, preferred:contextPrefers(plan,context?.scenario), lead: coverage(leads), confirm: coverage(confirmations)};
    })
    .filter(item => item.lead > 0 && (item.plan.candidate || item.plan.id !== 'TREND_CONTINUATION'))
    .sort((a,b) => Number(b.plan.candidate) - Number(a.plan.candidate)
      || b.lead - a.lead || Number(b.preferred)-Number(a.preferred) || b.confirm - a.confirm || a.plan.id.localeCompare(b.plan.id));
}

export type MethodRank = ReturnType<typeof rankByMethodFit>[number];

/** The first substantive difference, before the stable rule-id ordering. */
export function methodFitDifference(a: MethodRank, b: MethodRank) {
  if (a.plan.candidate !== b.plan.candidate) return 'setup';
  if (a.lead !== b.lead) return 'lead';
  if (a.preferred !== b.preferred) return 'context';
  if (a.confirm !== b.confirm) return 'confirm';
  return null;
}

export function methodReadiness(plan: Pick<Playbook,'candidate'|'triggerOk'|'evidence'>) {
  if (!plan.candidate) return 'forming';
  if (!plan.triggerOk || plan.evidence.some(check => check.role !== 'context' && !check.ok)) return 'waiting';
  return 'confirmed';
}

export function methodFit(plans: Playbook[], profile: StrategyProfile = {}, context?:MarketContext) {
  return methodFitFromRanks(rankByMethodFit(plans, profile, context));
}

export function methodFitFromRanks(ranked: MethodRank[]) {
  const first = ranked[0];
  if (!first) return null;
  const peers = ranked.slice(1).filter(item => methodFitDifference(first, item) === null);
  const families = new Set(playbookFamilies(first.plan));
  const supporting = [];
  for (const {plan} of ranked.slice(1)) {
    if (!first.plan.candidate || !plan.candidate || !plan.triggerOk || plan.blockers.length) continue;
    const related = playbookFamilies(plan);
    if (related.some(f => families.has(f))) continue;
    related.forEach(f => families.add(f));
    supporting.push(plan.name);
  }
  const contextualCandidate=ranked.find(item=>item.preferred && item.plan.candidate);
  return {contextualAlternative:!first.preferred ? contextualCandidate?.plan.name : undefined,preferred:first.preferred,id: first.plan.id, name: first.plan.name, candidate: first.plan.candidate,
    tied: peers.map(item => item.plan.name), supporting};
}
