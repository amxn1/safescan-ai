import type { LocalScanHistoryItem } from '../types';

const STORAGE_KEY = 'safescan_local_history_v1';
const PREF_JURISDICTION_KEY = 'safescan_pref_jurisdiction';

/**
 * Local Storage is used ONLY for non-sensitive scan history & UI preferences.
 * Never store passwords, tokens, or API keys in Local Storage.
 */
export function getLocalScanHistory(): LocalScanHistoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addLocalScanHistory(item: LocalScanHistoryItem): LocalScanHistoryItem[] {
  const existing = getLocalScanHistory().filter((i) => i.analysisId !== item.analysisId);
  const next = [item, ...existing].slice(0, 40);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function deleteLocalScanHistory(analysisId: string): LocalScanHistoryItem[] {
  const next = getLocalScanHistory().filter((i) => i.analysisId !== analysisId);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function getPreferredJurisdiction(): 'IN' | 'EU' | 'US' | 'GLOBAL' {
  const val = localStorage.getItem(PREF_JURISDICTION_KEY);
  if (val === 'EU' || val === 'US' || val === 'GLOBAL' || val === 'IN') return val;
  return 'IN';
}

export function setPreferredJurisdiction(j: 'IN' | 'EU' | 'US' | 'GLOBAL'): void {
  localStorage.setItem(PREF_JURISDICTION_KEY, j);
}

const CONDITIONS_KEY = 'safescan_user_conditions_v1';

export function getSavedUserConditions(): string[] {
  try {
    const raw = localStorage.getItem(CONDITIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function setSavedUserConditions(conditions: string[]): void {
  try {
    localStorage.setItem(CONDITIONS_KEY, JSON.stringify(conditions));
  } catch {
    // ignore
  }
}
