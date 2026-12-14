// The lockout report: what you'd lose with your inbox, and the hidden chains behind it.
// Everything is computed in the browser from the scan or the services you picked.
import type { Service } from '../data/services';
import { RECOVERY, VERDICT, verdictFor, waysBack, AUTH_SYNC_SOURCE, type Verdict, type Recovery, type Fact } from '../data/recovery';
import { esc, hashColor, logoHex } from './util';

export interface ReportItem { id: string; name: string; service?: Service; viaSso: boolean; tier: number; href: string }

export interface Report {
  items: (ReportItem & { verdict: Verdict })[];
  total: number;
  gone: number;      // sign in with the mail account
  deadend: number;   // service says it can't help without a backup
  ifsetup: number;
  human: number;
  unknown: number;
  money: number;     // tier 1 accounts that depend on the inbox
}

export function buildReport(items: ReportItem[]): Report {
  const out = items.map((it) => ({ ...it, verdict: verdictFor(it.service?.id, it.viaSso) }));
  const n = (v: Verdict) => out.filter((x) => x.verdict === v).length;
  return {
    items: out, total: out.length,
    gone: n('gone'), deadend: n('deadend'), ifsetup: n('ifsetup'), human: n('human'), unknown: n('unknown'),
    money: out.filter((x) => x.tier === 1).length,
  };
}

const ORDER: Verdict[] = ['gone', 'deadend', 'unknown', 'ifsetup', 'human'];

/** One sentence a person can repeat to someone else. */
export function headline(r: Report): string {
  const worst = r.gone + r.deadend;
  return `If you lost this inbox tomorrow, ${r.total} account${r.total === 1 ? '' : 's'} would need it to let you back in.`
    + (worst ? ` ${worst} of them could be gone for good.` : '');
}

export function reportHtml(r: Report, u: (p: string) => string): string {
  const worst = r.gone + r.deadend;
  const bar = ORDER.map((v) => {
    const n = r.items.filter((x) => x.verdict === v).length;
    return n ? `<i class="v-${v}" style="flex:${n}" title="${esc(VERDICT[v].label)}: ${n}"></i>` : '';
  }).join('');
  const groups = ORDER.map((v) => {
    const list = r.items.filter((x) => x.verdict === v);
    if (!list.length) return '';
    return `<details class="vgroup" ${v === 'gone' || v === 'deadend' ? 'open' : ''}>
      <summary><span class="vdot v-${v}"></span><b>${esc(VERDICT[v].label)}</b><span class="muted"> · ${list.length}</span><span class="small muted vwhy">${esc(VERDICT[v].text)}</span></summary>
      <div class="vlist">${list.map((x) => `<a href="${x.href}" class="vitem">${logoHex({ name: x.name, icon: x.service?.icon, color: x.service?.color ?? hashColor(x.name), size: 28 })}<span>${esc(x.name)}</span>${x.tier === 1 ? '<span class="chip t1" style="padding:0 6px">Money or ID</span>' : ''}</a>`).join('')}</div>
    </details>`;
  }).join('');
  return `<section class="report">
    <div class="rep-hero">
      <div class="rep-num"><b>${r.total}</b><span>accounts depend on your inbox</span></div>
      <div class="rep-num bad"><b>${worst}</b><span>could be gone for good</span></div>
      <div class="rep-num"><b>${r.money}</b><span>involve money or identity</span></div>
    </div>
    <p class="rep-line">${esc(headline(r))}</p>
    <div class="vbar">${bar}</div>
    ${groups}
    <div class="row rep-actions">
      <button class="btn primary" id="share">Share my result</button>
      <a class="btn" href="${u('locked-out/')}">Locked out already?</a>
    </div>
    <p class="small muted">Only counts are shared, never account names. Verdicts use each service's own help pages. "Not checked yet" means we haven't confirmed that service, not that it's safe.</p>
  </section>`;
}

// ---------- Hidden chains ----------
interface Chain { title: string; nodes: string[]; why: string; fix: { label: string; href: string }; source?: { label: string; url: string } }

export function chainsFor(r: Report, u: (p: string) => string): Chain[] {
  const has = (id: string) => r.items.some((x) => x.service?.id === id);
  const money = r.items.filter((x) => x.tier === 1 && x.service?.category === 'money').map((x) => x.name);
  const chains: Chain[] = [];
  chains.push({
    title: 'Your 2-step codes may live in the same account',
    nodes: ['Your inbox account', 'Authenticator codes synced to it', `${money.length ? money.slice(0, 3).join(', ') : 'Every account with 2-step sign-in'}`],
    why: 'Google Authenticator can back up your codes to the same account as your mail. Lose the account and you lose the codes that guard everything else.',
    fix: { label: 'Back up codes elsewhere', href: u('authenticator/') },
    source: AUTH_SYNC_SOURCE,
  });
  if (has('apple') || has('microsoft')) {
    const id = has('apple') ? 'apple' : 'microsoft';
    const nm = id === 'apple' ? 'Apple Account' : 'Microsoft account';
    chains.push({
      title: `Your ${nm} unlocks your devices and saved passwords`,
      nodes: ['Your inbox', nm, id === 'apple' ? 'iCloud Keychain, Find My, your iPhone backups' : 'Windows sign-in, OneDrive, Authenticator backup'],
      why: `If your ${nm} uses this inbox as its login or recovery email, the inbox is one step from your phone, your files and your saved passwords.`,
      fix: { label: `Add a second way back to ${nm}`, href: u(`guide/${id}/`) },
    });
  }
  const reg = ['godaddy', 'namecheap', 'cloudflare'].find(has);
  if (reg) {
    const nm = r.items.find((x) => x.service?.id === reg)!.name;
    chains.push({
      title: 'Your domain, and every email on it',
      nodes: ['Your inbox', `${nm} (your domain)`, 'Every address and login on that domain'],
      why: 'Whoever controls the domain controls its email, and every reset link sent there.',
      fix: { label: `Secure ${nm}`, href: u(`guide/${reg}/`) },
    });
  }
  const sso = r.items.filter((x) => x.viaSso);
  if (sso.length) {
    chains.push({
      title: `${sso.length} app${sso.length === 1 ? '' : 's'} you open with "Continue with" your mail account`,
      nodes: ['Your inbox account', 'One sign-in button', sso.slice(0, 4).map((x) => x.name).join(', ') + (sso.length > 4 ? ` and ${sso.length - 4} more` : '')],
      why: 'These have no password of their own. They open only while the mail account works.',
      fix: { label: 'Replace the sign-in button', href: u('fixes/') },
    });
  }
  return chains;
}

export function chainsHtml(chains: Chain[]): string {
  if (!chains.length) return '';
  return `<h2>Hidden chains</h2><p class="muted" style="margin-top:-4px">Accounts that hold the keys to other accounts. Break the first link and the rest are safe.</p>
    ${chains.map((c) => `<div class="card chain">
      <b>${esc(c.title)}</b>
      <div class="cnodes">${c.nodes.map((n, i) => `<span class="cnode${i === 0 ? ' root' : ''}">${esc(n)}</span>${i < c.nodes.length - 1 ? `<span class="clink${i === 0 ? ' cut' : ''}" aria-hidden="true">${i === 0 ? '✂' : '→'}</span>` : ''}`).join('')}</div>
      <p class="small muted">${esc(c.why)}${c.source ? ` <a href="${esc(c.source.url)}" rel="noopener" target="_blank">Source</a>` : ''}</p>
      <a class="btn" href="${c.fix.href}">${esc(c.fix.label)} ›</a>
    </div>`).join('')}`;
}

// ---------- Recovery facts for one service ----------
const factIcon = (f: Fact) => (f === 'yes' ? '<span class="fact yes">✓</span>' : f === 'no' ? '<span class="fact no">✕</span>' : '<span class="fact unk">?</span>');

export function recoveryCardHtml(id: string, name: string, u: (p: string) => string): string {
  const r: Recovery | undefined = RECOVERY[id];
  if (!r) {
    return `<div class="card rcard"><b>If you lose your email</b>
      <p class="small muted">We haven't checked ${esc(name)}'s recovery options yet. Assume the reset link goes to your email, and add a second way in from the steps below.</p></div>`;
  }
  const n = waysBack(r);
  return `<div class="card rcard">
    <div class="rhead"><b>If you lose your email</b><span class="rscore s${n}">${n} of 3 ways back</span></div>
    <ul class="facts">
      <li>${factIcon(r.phone)}<span>Phone or trusted device</span></li>
      <li>${factIcon(r.codes)}<span>Recovery codes or key</span></li>
      <li>${factIcon(r.human)}<span>ID check or support review</span></li>
    </ul>
    ${r.how.length ? `<p class="small">${r.how.map(esc).join(' ')}</p>` : ''}
    ${r.limit ? `<p class="warn small">${esc(r.limit)}</p>` : ''}
    <p class="small muted">Checked ${esc(r.checked)} from ${r.sources.map((s) => `<a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.label)}</a>`).join(', ')}. Ways back only help if you set them up before you need them. <a href="${u(`locked-out/#${id}`)}">Locked out now?</a></p>
  </div>`;
}

// ---------- Shareable image: counts only ----------
export async function shareReport(r: Report, product: string, site: string): Promise<'shared' | 'downloaded' | 'failed'> {
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 1080;
  const x = c.getContext('2d');
  if (!x) return 'failed';
  x.fillStyle = '#0f1724'; x.fillRect(0, 0, 1080, 1080);
  const font = (w: number, s: number) => `${w} ${s}px -apple-system, "Segoe UI", Inter, Roboto, sans-serif`;
  x.fillStyle = '#9fb3c8'; x.font = font(600, 40); x.fillText('If I lost my email tomorrow…', 80, 150);
  const row = (y: number, n: number, label: string, color: string) => {
    x.fillStyle = color; x.font = font(800, 150); x.fillText(String(n), 80, y);
    const w = x.measureText(String(n)).width;
    x.fillStyle = '#e8eef5'; x.font = font(600, 44); x.fillText(label, 80 + w + 30, y - 18);
  };
  row(360, r.total, 'accounts would need it', '#e8eef5');
  row(560, r.gone + r.deadend, 'could be gone for good', '#ff7b72');
  row(760, r.money, 'involve money or identity', '#f2b04a');
  x.fillStyle = '#9fb3c8'; x.font = font(600, 36); x.fillText(`Check yours privately: ${site}`, 80, 960);
  x.fillStyle = '#5b9dff'; x.font = font(800, 36); x.fillText(product, 80, 1010);
  const blob: Blob | null = await new Promise((res) => c.toBlob(res, 'image/png'));
  if (!blob) return 'failed';
  const file = new File([blob], 'my-lockout-report.png', { type: 'image/png' });
  const text = `${headline(r)} Check yours privately: https://${site}`;
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text }); return 'shared'; }
  } catch (e) { if ((e as Error).name === 'AbortError') return 'shared'; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return 'downloaded';
}
