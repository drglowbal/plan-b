// Which services to show first. Worked out from the browser's own time zone and
// language settings: no IP lookup, nothing leaves the device. People can change it.
import type { Region, Service } from './services';

export const REGION_LABEL: Record<Region, string> = { in: 'India', us: 'US & Canada', eu: 'Europe & UK', global: 'Worldwide' };
const KEY = 'region.v1';
const EU = /^(AT|BE|BG|HR|CY|CZ|DK|EE|FI|FR|DE|GR|HU|IE|IT|LV|LT|LU|MT|NL|PL|PT|RO|SK|SI|ES|SE|GB|NO|CH|IS)$/;

export function detectRegion(tz?: string, langs?: readonly string[]): Region {
  const zone = tz ?? (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''; } catch { return ''; } })();
  if (/^Asia\/(Kolkata|Calcutta)$/.test(zone)) return 'in';
  if (/^Europe\//.test(zone)) return 'eu';
  if (/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Indiana|Kentucky|Boise)/.test(zone) || /^(US|Canada)\//.test(zone) || zone === 'Pacific/Honolulu') return 'us';
  for (const l of langs ?? (typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : [])) {
    const c = l.split('-')[1]?.toUpperCase();
    if (!c) continue;
    if (c === 'IN') return 'in';
    if (c === 'US' || c === 'CA') return 'us';
    if (EU.test(c)) return 'eu';
  }
  return 'global';
}

export function loadRegion(): Region {
  try { const r = localStorage.getItem(KEY) as Region | null; if (r && r in REGION_LABEL) return r; } catch { /* private mode */ }
  return detectRegion();
}
export function saveRegion(r: Region) { try { localStorage.setItem(KEY, r); } catch { /* ignore */ } }

/** Lower comes first. Services without region data keep their usual order. */
export function regionOrder(s: Pick<Service, 'rank' | 'regions'>, r: Region): number {
  const g = s.regions?.global;
  const here = r === 'global' ? g : s.regions?.[r];
  if (here !== undefined) return here;
  if (s.regions) return 500 + (g ?? s.rank);
  return s.rank;
}

export function regionPickerHtml(r: Region, esc: (s: string) => string): string {
  return `<label class="regionpick"><span>Popular in</span><select data-region aria-label="Show popular services for">${(Object.keys(REGION_LABEL) as Region[]).map((k) => `<option value="${k}" ${k === r ? 'selected' : ''}>${esc(REGION_LABEL[k])}</option>`).join('')}</select></label>`;
}

export function bindRegionPicker(root: HTMLElement, onChange: () => void) {
  root.querySelectorAll<HTMLSelectElement>('[data-region]').forEach((s) => (s.onchange = () => { saveRegion(s.value as Region); onChange(); }));
}

/**
 * Whether to list a service for this region. A service tagged only for other
 * regions (for example IRCTC, India only) is left out, but search still finds it.
 * Services without region data, or tagged 'global', are always listed.
 */
export function inRegion(s: Pick<Service, 'regions'>, r: Region): boolean {
  if (r === 'global' || !s.regions) return true;
  return s.regions[r] !== undefined || s.regions.global !== undefined;
}
