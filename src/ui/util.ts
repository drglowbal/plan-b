export const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const initials = (name: string): string => {
  const w = name.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/);
  return (w.length > 1 && w[1] ? w[0][0] + w[1][0] : (w[0] ?? '?').slice(0, 2)).toUpperCase().slice(0, 2);
};

export const hashColor = (s: string): string => {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `hsl(${h % 360} 45% 42%)`;
};

/** Pick white or dark text for a background color like #rrggbb. */
export const isLight = (hex: string): boolean => {
  const m = hex.match(/^#([0-9a-f]{6})$/i);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
};

export const fmtDate = (ms: number): string =>
  ms ? new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short' }) : 'unknown';

export const fmtBytes = (n: number): string =>
  n > 1e9 ? (n / 1e9).toFixed(2) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : (n / 1e3).toFixed(0) + ' KB';

export const TIER_COLOR: Record<number, string> = { 1: 'var(--t1)', 2: 'var(--t2)', 3: 'var(--t3)', 4: 'var(--t4)' };

import { ICONS } from '../data/icons';

/** Short display name for a brand tile that has no logo: the brand's name set in our own type,
 *  never an imitation of their logo. Long names wrap to two lines. */
export const tileName = (name: string): string => name.replace(/\s+e-filing$/i, '').replace(/\s*\(.*\)$/, '');
export const tileFont = (txt: string, base: number): number => {
  const longest = Math.max(...txt.split(' ').map((w) => w.length));
  return Math.round(base * (longest <= 4 ? 1 : longest <= 5 ? 0.86 : longest <= 6 ? 0.72 : longest <= 8 ? 0.64 : 0.54));
};

/** Hexagon badge with the brand logo if bundled, else the name (or a monogram when small). */
export function logoHex(opts: { name: string; icon?: string; color?: string; size?: number; cls?: string }): string {
  const ic = opts.icon ? ICONS[opts.icon] : undefined;
  const bg = ic?.hex ?? opts.color ?? hashColor(opts.name);
  const dark = isLight(bg);
  const size = opts.size ?? 40;
  const inner = ic
    ? `<svg viewBox="0 0 24 24" width="${Math.round(size * 0.46)}" height="${Math.round(size * 0.46)}" aria-hidden="true"><path fill="${dark ? '#111' : '#fff'}" d="${ic.path}"/></svg>`
    : size >= 36
      ? `<span class="wm" style="font-size:${tileFont(tileName(opts.name), size * 0.3)}px;color:${dark ? '#111' : '#fff'}">${esc(tileName(opts.name))}</span>`
      : `<span style="font-size:${Math.round(size * 0.36)}px;color:${dark ? '#111' : '#fff'}">${esc(initials(opts.name))}</span>`;
  return `<span class="mini-hex ${opts.cls ?? ''}" style="width:${size}px;height:${Math.round(size * 1.1)}px;background:${esc(bg)}" role="img" aria-label="${esc(opts.name)}">${inner}</span>`;
}
