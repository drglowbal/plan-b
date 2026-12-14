// Results stay on this device. sessionStorage holds the findings for this tab only;
// localStorage holds just the "done" ticks (service keys), never mail content.
import type { AuditResult } from '../engine/audit';

const RESULT_KEY = 'audit.result.v1';
const DONE_KEY = 'audit.done.v1';

export const saveResult = (r: AuditResult) => sessionStorage.setItem(RESULT_KEY, JSON.stringify(r));
export const loadResult = (): AuditResult | null => {
  try { return JSON.parse(sessionStorage.getItem(RESULT_KEY) ?? 'null'); } catch { return null; }
};
export const clearResult = () => sessionStorage.removeItem(RESULT_KEY);

export const loadDone = (): Set<string> => {
  try { return new Set(JSON.parse(localStorage.getItem(DONE_KEY) ?? '[]')); } catch { return new Set(); }
};
export const toggleDone = (key: string, on: boolean) => {
  const s = loadDone();
  if (on) s.add(key); else s.delete(key);
  localStorage.setItem(DONE_KEY, JSON.stringify([...s]));
};

// ---- Step progress and "my plan" (kept on this device only) ----
const PROGRESS_KEY = 'plan.progress.v1';
const PLAN_KEY = 'plan.services.v1';

type ProgressMap = Record<string, string[]>; // "serviceId:mode" → ticked step ids

const readJson = <T>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? '') ?? fallback; } catch { return fallback; }
};
const writeJson = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage off */ } };

export const loadSteps = (serviceId: string, mode: string): Set<string> =>
  new Set(readJson<ProgressMap>(PROGRESS_KEY, {})[`${serviceId}:${mode}`] ?? []);

export const saveSteps = (serviceId: string, mode: string, steps: Set<string>) => {
  const all = readJson<ProgressMap>(PROGRESS_KEY, {});
  all[`${serviceId}:${mode}`] = [...steps];
  writeJson(PROGRESS_KEY, all);
};

export const loadPlan = (): Set<string> => new Set(readJson<string[]>(PLAN_KEY, []));
export const setInPlan = (serviceId: string, on: boolean) => {
  const s = loadPlan();
  if (on) s.add(serviceId); else s.delete(serviceId);
  writeJson(PLAN_KEY, [...s]);
};

// ---- Fix-it ticks and report history (this device only) ----
const FIX_KEY = 'fix.done.v1';
const HISTORY_KEY = 'report.history.v1';
export const loadFixDone = (): Set<string> => new Set(readJson<string[]>(FIX_KEY, []));
export const setFixDone = (key: string, on: boolean) => {
  const s = loadFixDone();
  if (on) s.add(key); else s.delete(key);
  writeJson(FIX_KEY, [...s]);
};
export const loadHistory = <T>(): T[] => readJson<T[]>(HISTORY_KEY, []);
export const saveHistory = (h: unknown[]) => writeJson(HISTORY_KEY, h);
export const clearHistory = () => { try { localStorage.removeItem(HISTORY_KEY); } catch { /* ignore */ } };
