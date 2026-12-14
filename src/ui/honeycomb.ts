// Apple Watch style honeycomb: hexes laid out in a spiral from the centre,
// most common (or, after an audit, riskiest) first; tiles shrink and fade toward the edges.
import { esc, isLight, tileFont, tileName, TIER_COLOR } from './util';
import { ICONS } from '../data/icons';

export interface Tile {
  key: string;
  name: string;
  color: string;
  href: string;
  ring?: number;      // tier to draw a risk ring for, if any
  faded?: boolean;
  sub?: string;
  icon?: string;      // Simple Icons slug
  badge?: string;     // small count, e.g. "+6" products under one login
  done?: boolean;     // all steps ticked
}

const W = 92, H = 104, GAP = 8;
const DIRS: [number, number][] = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

function spiral(n: number): [number, number][] {
  const out: [number, number][] = [[0, 0]];
  for (let k = 1; out.length < n; k++) {
    let q = DIRS[4][0] * k, r = DIRS[4][1] * k;
    for (let side = 0; side < 6 && out.length < n; side++) {
      for (let step = 0; step < k && out.length < n; step++) {
        out.push([q, r]);
        q += DIRS[side][0];
        r += DIRS[side][1];
      }
    }
  }
  return out;
}

const lum = (hex: string) => {
  const m = hex.match(/^#([0-9a-f]{6})$/i);
  if (!m) return 128;
  const n = parseInt(m[1], 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
};

export function mountHoneycomb(host: HTMLElement, tiles: Tile[]): () => void {
  // Smaller grid on phones so the first view shows a full, centred cluster.
  const K = host.clientWidth < 560 ? 0.78 : 1;
  const DX = (W + GAP) * K, DY = (H * 0.75 + GAP) * K;
  const coords = spiral(tiles.length);
  const pts = coords.map(([q, r]) => ({ x: DX * (q + r / 2), y: DY * r }));
  const minX = Math.min(...pts.map((p) => p.x)), maxX = Math.max(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y)), maxY = Math.max(...pts.map((p) => p.y));

  host.innerHTML = `<div class="comb-wrap"><div class="comb"><div class="comb-inner"></div></div></div>`;
  const wrap = host.querySelector<HTMLElement>('.comb')!;
  const inner = host.querySelector<HTMLElement>('.comb-inner')!;
  const vw = () => wrap.clientWidth, vh = () => wrap.clientHeight;
  const padX = () => vw() / 2, padY = () => vh() / 2;

  inner.innerHTML = tiles.map((t) => {
    const ic = t.icon ? ICONS[t.icon] : undefined;
    const color = ic?.hex ?? t.color;
    const light = isLight(color);
    const ink = light ? '#111' : '#fff';
    const mark = ic
      ? `<svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path fill="${ink}" d="${ic.path}"/></svg>`
      : `<b class="wm" style="font-size:${tileFont(tileName(t.name), 22)}px">${esc(tileName(t.name))}</b>`;
    return `<a class="hex${t.faded ? ' faded' : ''}${t.done ? ' done' : ''}${lum(color) < 50 ? ' dk' : ''}" href="${esc(t.href)}" data-key="${esc(t.key)}" aria-label="${esc(t.name)}"
      style="--c:${esc(color)};${t.ring ? `--rc:${TIER_COLOR[t.ring]}` : ''}">
      ${t.ring ? '<span class="ring"></span>' : '<span class="edge"></span>'}<span class="shape"></span>
      <span class="lbl" style="color:${ink}">${mark}${ic ? `<small>${esc(t.name)}</small>` : ''}</span>
      ${t.badge ? `<span class="hbadge">${esc(t.badge)}</span>` : ''}${t.done ? '<span class="hdone">✓</span>' : ''}</a>`;
  }).join('');
  const els = [...inner.querySelectorAll<HTMLElement>('.hex')];

  const layout = () => {
    inner.style.width = `${maxX - minX + W + padX() * 2}px`;
    inner.style.height = `${maxY - minY + H + padY() * 2}px`;
    els.forEach((el, i) => {
      el.style.left = `${pts[i].x - minX + padX() - (W * (1 - K)) / 2}px`;
      el.style.top = `${pts[i].y - minY + padY() - (H * (1 - K)) / 2}px`;
    });
  };

  let raf = 0;
  const fisheye = () => {
    raf = 0;
    const cx = wrap.scrollLeft + vw() / 2, cy = wrap.scrollTop + vh() / 2;
    const R = Math.max(vw(), vh()) * 0.62;
    els.forEach((el, i) => {
      const x = pts[i].x - minX + padX() + (W * K) / 2, y = pts[i].y - minY + padY() + (H * K) / 2;
      const d = Math.hypot(x - cx, (y - cy) * 1.1) / R;
      const scale = K * Math.max(0.5, 1.06 - d * d * 0.6);
      // Pull outer tiles slightly toward the centre so the shrink does not leave big gaps.
      const pull = (1 - scale) * 0.35;
      el.style.transform = `translate(${(cx - x) * pull}px, ${(cy - y) * pull}px) scale(${scale.toFixed(3)})`;
      el.style.opacity = String(Math.max(0.35, Math.min(1, 1.3 - d * 0.8)));
    });
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(fisheye); };

  layout();
  // Start centred on the first tile.
  wrap.scrollTop = (-minY) + padY() + (H * K) / 2 - vh() / 2;
  wrap.scrollLeft = (-minX) + padX() + (W * K) / 2 - vw() / 2;
  fisheye();
  wrap.addEventListener('scroll', schedule, { passive: true });

  // Drag to pan with a mouse; touch uses native scrolling.
  let drag: { x: number; y: number; sl: number; st: number; moved: number } | null = null;
  wrap.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return;
    drag = { x: e.clientX, y: e.clientY, sl: wrap.scrollLeft, st: wrap.scrollTop, moved: 0 };
  });
  const move = (e: PointerEvent) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy));
    wrap.scrollLeft = drag.sl - dx;
    wrap.scrollTop = drag.st - dy;
  };
  window.addEventListener('pointermove', move);
  const end = () => { setTimeout(() => (drag = null), 0); };
  window.addEventListener('pointerup', end);
  wrap.addEventListener('click', (e) => { if (drag && drag.moved > 6) e.preventDefault(); }, true);
  wrap.addEventListener('dragstart', (e) => e.preventDefault());

  const onResize = () => { layout(); schedule(); };
  window.addEventListener('resize', onResize);
  return () => { window.removeEventListener('resize', onResize); window.removeEventListener('pointerup', end); window.removeEventListener('pointermove', move); };
}
