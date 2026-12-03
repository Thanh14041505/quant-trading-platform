import type {Settings} from '../model';
export function settingsKey(s:Settings){const {watchlist,...rules}=s;return JSON.stringify(rules);}
