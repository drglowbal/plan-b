import { loadRegion } from '../data/region';
import { termsIn } from '../data/explain';
// Fix it, emergency kit, vault and independent-email helper. All on this device: nothing is sent anywhere.
import { BRAND } from '../config';
import { SERVICES, SERVICE_BY_ID } from '../data/services';
import { RECOVERY, INBOX_RECOVERY, VERDICT, verdictFor } from '../data/recovery';
import { buildActions, accountActions, accountScore, accountFixed, riskOf, addSnapshot, riskReduced, type AccountRef, type Action, type Snapshot } from '../data/actions';
import { loadFixDone, setFixDone, loadHistory, saveHistory } from './store';
import { createVault, seal, unseal, loadSealed, saveSealed, deleteSealed, passphraseProblem, type OpenVault, type VaultEntry } from '../engine/vault';
import { esc, hashColor, logoHex } from './util';
import { PASSKEYS, PASSKEY_SOURCE } from '../data/passkeys';

export interface Ctx {
  app: HTMLElement;
  u: (p: string) => string;
  setMeta: (title: string, desc?: string) => void;
  accounts: () => (AccountRef & { href: string })[];
  guideComplete: (id: string, name: string) => boolean;
}

const REPO = 'https://github.com/drglowbal/plan-b';
const today = () => new Date().toISOString().slice(0, 10);
const fmtDay = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

const download = (name: string, type: string, body: string) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([body], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};

const emptyState = (ctx: Ctx, title: string, text: string) => `<div class="empty card">
  <img src="${ctx.u('icon.svg')}" alt="" width="56" height="56" style="border-radius:14px;margin-bottom:10px">
  <h3>${esc(title)}</h3><p class="muted">${esc(text)}</p>
  <div class="row" style="justify-content:center"><a class="btn primary" href="${ctx.u('pick/')}">Tick my apps</a><a class="btn" href="${ctx.u('scan/')}">Scan my email</a></div></div>`;

// ---------- Progress and history ----------
export function progressNow(ctx: Ctx) {
  const accs = ctx.accounts();
  const done = loadFixDone();
  const fixed = (a: AccountRef) => accountFixed(a, done, ctx.u, ctx.guideComplete(a.service?.id ?? a.id, a.name));
  return { accs, done, fixed, ...riskOf(accs, fixed) };
}

/** Record today's numbers and return the history including today. */
export function recordSnapshot(ctx: Ctx): Snapshot[] {
  const p = progressNow(ctx);
  if (!p.accs.length) return loadHistory<Snapshot>();
  const h = addSnapshot(loadHistory<Snapshot>(), { date: today(), total: p.accs.length, deadEnds: p.deadEnds, risk: p.risk, maxRisk: p.maxRisk });
  saveHistory(h);
  return h;
}

export function historyHtml(h: Snapshot[], ctx: Ctx): string {
  if (!h.length) return '';
  const last = h[h.length - 1];
  const pct = riskReduced(h);
  const first = h[0];
  const max = Math.max(...h.map((x) => x.risk), 1);
  const pts = h.map((x, i) => `${h.length === 1 ? 50 : (i / (h.length - 1)) * 100},${30 - (x.risk / max) * 26}`).join(' ');
  return `<div class="card trend">
    <div class="trend-nums">
      <div><b>${pct}%</b><span>risk removed${h.length > 1 ? ` since ${esc(fmtDay(first.date))}` : ''}</span></div>
      <div><b class="${last.deadEnds ? 'bad' : 'okc'}">${last.deadEnds}</b><span>dead ends left${h.length > 1 && first.deadEnds !== last.deadEnds ? ` (was ${first.deadEnds})` : ''}</span></div>
    </div>
    ${h.length > 1 ? `<svg class="spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-label="Risk over time"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>` : ''}
    <p class="small muted">${last.deadEnds ? `Tick off fixes in <a href="${ctx.u('fix/')}">Fix it</a> and this number drops.` : 'No dead ends left. Check back every few months, since services change their rules.'} Your history stays on this device.</p>
  </div>`;
}

// ---------- Fix it ----------
const actionRow = (a: Action, done: boolean) => `
  <div class="act ${done ? 'done' : ''}">
    <button class="tick" data-act="${esc(a.key)}" aria-pressed="${done}" aria-label="Mark done: ${esc(a.title)}">✓</button>
    <div><b>${esc(a.title)}</b><p class="small muted">${esc(a.why)}</p>
    ${a.link ? `<a class="small" href="${esc(a.link.href)}"${a.link.external ? ' target="_blank" rel="noopener"' : ''}>${esc(a.link.label)}${a.link.external ? ' ↗' : ' ›'}</a>` : ''}
    <span class="small muted"> · about ${a.minutes} min</span>
    ${done ? '' : termsIn(a.title, 1).map((t) => `<details class="explain"><summary>${esc(t.q)}</summary><p>${esc(t.a)}</p></details>`).join('')}</div>
  </div>`;

export function viewFix(ctx: Ctx) {
  ctx.setMeta('Fix it: your lockout fixes, riskiest first | Plan B', 'A ranked list of fixes for the accounts that depend on your email: recovery details, backup codes, passkeys and replacing "Continue with" sign-ins, with official links.');
  const render = () => {
    const p = progressNow(ctx);
    if (!p.accs.length) { ctx.app.innerHTML = `<h1>Fix it</h1>${emptyState(ctx, 'Your fixes appear here', 'Tick the apps you use or scan your email, and Plan B turns your report into a short list to do this week.')}`; return; }
    const acts = buildActions(p.accs, ctx.u);
    const open = acts.filter((a) => !p.done.has(a.key));
    const week = open.slice(0, 6);
    const groups = new Map<string, Action[]>();
    for (const a of acts) { const g = groups.get(a.account) ?? []; g.push(a); groups.set(a.account, g); }
    const h = recordSnapshot(ctx);
    const pctDone = Math.round((100 * (acts.length - open.length)) / acts.length);
    ctx.app.innerHTML = `
      <div class="head-row"><h1 style="margin:0">Fix it</h1><a class="btn ghost" href="${ctx.u('plan/')}">My report</a></div>
      <p class="lede">Your fixes, riskiest first. Tick each one when it's done. Ticks stay on this device.</p>
      <div class="prog"><div class="pring" style="--p:${pctDone}">${pctDone}%</div>
        <div><b>${open.length ? `${open.length} fixes left` : 'Every fix is done.'}</b><br><span class="muted small">${p.deadEnds} dead end${p.deadEnds === 1 ? '' : 's'} left across ${p.accs.length} accounts.</span></div></div>
      ${historyHtml(h, ctx)}
      ${week.length ? `<h2>This week</h2><div class="card acts">${week.map((a) => actionRow(a, false)).join('')}</div>` : ''}
      <div class="row tools-row">
        <a class="btn" href="${ctx.u('kit/')}">Emergency kit</a>
        <a class="btn" href="${ctx.u('vault/')}">Code vault</a>
        <a class="btn" href="${ctx.u('independence/')}">Independent email</a>
        <a class="btn" href="${ctx.u('toolkit/')}">Your toolkit</a>
        <a class="btn" href="${ctx.u('fixes/')}">Quick fixes</a>
        <button class="btn ghost" id="remind">${reminderDue() === null ? 'Remind me in 90 days' : `Reminder set for ${new Date(reminderDue()!).toLocaleDateString()}`}</button>
      </div>
      <h2>Everything, by account</h2>
      ${[...groups.entries()].map(([id, list]) => {
        const acc = p.accs.find((x) => x.id === id);
        const left = list.filter((a) => !p.done.has(a.key)).length;
        const v = acc ? VERDICT[verdictFor(acc.service?.id, acc.viaSso)] : null;
        return `<details class="card fixgroup" ${id === '_inbox' && left ? 'open' : ''}>
          <summary>${acc ? logoHex({ name: acc.name, icon: acc.service?.icon, color: acc.service?.color ?? hashColor(acc.name), size: 28 }) : `<span class="mini-hex" style="width:28px;height:31px;background:var(--accent)"></span>`}
            <b>${esc(list[0].accountName)}</b>${v ? `<span class="chip ${v.tone}" style="padding:0 7px">${esc(v.label)}</span>` : ''}
            <span class="muted small" style="margin-left:auto">${left ? `${left} left` : 'Done ✓'}</span></summary>
          ${list.map((a) => actionRow(a, p.done.has(a.key))).join('')}
        </details>`;
      }).join('')}`;
    ctx.app.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((b) => (b.onclick = () => {
      setFixDone(b.dataset.act!, b.getAttribute('aria-pressed') !== 'true');
      const y = window.scrollY; render(); window.scrollTo(0, y);
    }));
    document.getElementById('remind')!.onclick = async () => {
      await setReminder(90);
      download('plan-b-checkup.ics', 'text/calendar', reminderIcs(ctx));
      const b = document.getElementById('remind'); if (b) b.textContent = 'Reminder set ✓';
    };
  };
  render();
}

function reminderIcs(ctx: Ctx): string {
  const d = new Date(Date.now() + 90 * 864e5);
  const day = d.toISOString().slice(0, 10).replace(/-/g, '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const url = new URL(ctx.u('fix/'), location.href).href;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Plan B//EN', 'BEGIN:VEVENT', `UID:${stamp}-checkup@plan-b`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day}`, 'SUMMARY:Plan B check-up: can you still get back into your accounts?',
    `DESCRIPTION:Re-check your recovery phone\\, backup codes and email. ${url}`, `URL:${url}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}

// ---------- Secure this account (guide page) ----------
export function secureCardHtml(ctx: Ctx, svcId: string, name: string, viaSso: boolean): string {
  const svc = SERVICE_BY_ID.get(svcId);
  if (!svc) return '';
  const done = loadFixDone();
  const acts = accountActions({ id: svc.id, name, service: svc, viaSso, tier: svc.tier }, ctx.u);
  const left = acts.filter((a) => !done.has(a.key)).length;
  const issue = `${REPO}/issues/new?template=recovery-fact.yml&title=${encodeURIComponent(`Recovery fact: ${name}`)}`;
  return `<details class="card fixgroup secure" ${left ? 'open' : ''}>
    <summary><b>Secure this account</b><span class="muted small" style="margin-left:auto">${left ? `${left} of ${acts.length} left` : 'All done ✓'}</span></summary>
    ${acts.map((a) => actionRow(a, done.has(a.key))).join('')}
    <p class="small muted" style="margin:6px 14px 12px">Ticks here also count in <a href="${ctx.u('fix/')}">Fix it</a>. Something wrong or missing for ${esc(name)}? <a href="${esc(issue)}" target="_blank" rel="noopener">Suggest a fix on GitHub ↗</a></p>
  </details>`;
}

export function bindActionTicks(root: HTMLElement, rerender: () => void) {
  root.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((b) => (b.onclick = () => {
    setFixDone(b.dataset.act!, b.getAttribute('aria-pressed') !== 'true');
    const y = window.scrollY; rerender(); window.scrollTo(0, y);
  }));
}

// ---------- Vault (in memory while unlocked) ----------
let openVault: OpenVault | null = null;
let lockTimer = 0;
const LOCK_MS = 5 * 60 * 1000;
const touch = () => { clearTimeout(lockTimer); lockTimer = window.setTimeout(() => { openVault = null; }, LOCK_MS); };
export const vaultIsOpen = () => !!openVault;
export const lockVault = () => { openVault = null; clearTimeout(lockTimer); };

const VAULT_WARN = `<div class="warn small vault-warn"><b>Before you use the vault</b><ul>
  <li>Your passphrase is the only key. If you forget it, nobody can open the vault, including us.</li>
  <li>It lives only in this browser. Clearing site data or losing the device deletes it, so export the encrypted file and print a paper copy from the Emergency kit.</li>
  <li>Keep backup and recovery codes here, not your passwords. A password manager is the right place for those.</li>
  <li>If you add authenticator secrets, anyone with this device and your passphrase gets both factors. Recovery codes on paper, kept apart from your phone, are safer.</li>
</ul></div>`;

export function viewVault(ctx: Ctx) {
  ctx.setMeta('Code vault: keep backup codes encrypted on your device | Plan B', 'An encrypted vault for backup and recovery codes that never leaves your browser. Locked with your passphrase using PBKDF2 and AES-GCM. Export it, print it, keep it apart from your phone.');
  let reveal = new Set<string>();
  let msg = '';
  const save = async () => { if (openVault) { saveSealed(await seal(openVault)); touch(); } };

  const render = () => {
    const sealed = loadSealed();
    const head = `<div class="head-row"><h1 style="margin:0">Code vault</h1>${openVault ? '<button class="btn" id="lock">Lock</button>' : ''}</div>
      <p class="lede">Keep backup and recovery codes encrypted on this device. Nothing is uploaded. It locks itself after 5 minutes.</p>
      ${msg ? `<div class="notice">${esc(msg)}</div>` : ''}`;
    if (!sealed && !openVault) {
      ctx.app.innerHTML = `${head}${VAULT_WARN}
        <form class="card vault-form" id="create">
          <h3>Create a vault</h3>
          <label>Passphrase<input type="password" id="p1" autocomplete="new-password" minlength="12" required></label>
          <label>Type it again<input type="password" id="p2" autocomplete="new-password" required></label>
          <label class="toggle"><input type="checkbox" id="ack" required> I understand a forgotten passphrase can't be recovered.</label>
          <button class="btn primary" type="submit">Create vault</button>
          <label class="small muted" style="margin-top:6px">Or <label class="link-like">import a vault file<input type="file" id="imp" accept=".json,application/json" hidden></label></label>
        </form>`;
      (document.getElementById('create') as HTMLFormElement).onsubmit = async (e) => {
        e.preventDefault();
        const p1 = (document.getElementById('p1') as HTMLInputElement).value, p2 = (document.getElementById('p2') as HTMLInputElement).value;
        const bad = passphraseProblem(p1);
        if (bad) { msg = bad; return render(); }
        if (p1 !== p2) { msg = 'The two passphrases don\'t match.'; return render(); }
        msg = 'Creating…'; render();
        openVault = await createVault(p1); await save(); msg = 'Vault created. Add your first codes below.'; render();
      };
      bindImport();
      return;
    }
    if (!openVault) {
      ctx.app.innerHTML = `${head}
        <form class="card vault-form" id="unlock"><h3>Unlock your vault</h3>
          <label>Passphrase<input type="password" id="pp" autocomplete="current-password" required></label>
          <button class="btn primary" type="submit">Unlock</button></form>
        <div class="row" style="margin-top:10px"><button class="btn ghost" id="exp">Export encrypted file</button><button class="btn ghost danger" id="del">Delete vault</button></div>`;
      (document.getElementById('unlock') as HTMLFormElement).onsubmit = async (e) => {
        e.preventDefault();
        msg = 'Unlocking…'; const pp = (document.getElementById('pp') as HTMLInputElement).value; render();
        try { openVault = await unseal(sealed!, pp); touch(); msg = ''; } catch (err) { msg = (err as Error).message; }
        render();
      };
      document.getElementById('exp')!.onclick = () => download('plan-b-vault.json', 'application/json', JSON.stringify(sealed));
      document.getElementById('del')!.onclick = () => {
        const b = document.getElementById('del') as HTMLButtonElement;
        if (b.dataset.sure) { deleteSealed(); openVault = null; msg = 'Vault deleted from this browser.'; render(); }
        else { b.dataset.sure = '1'; b.textContent = 'Tap again to delete for good'; }
      };
      return;
    }
    const v = openVault;
    ctx.app.innerHTML = `${head}
      <form class="card vault-form" id="add"><h3>Add codes</h3>
        <label>For<input id="lbl" list="svcs" placeholder="e.g. Email account, GitHub, HDFC Bank" required></label>
        <datalist id="svcs"><option value="Email account">${SERVICES.map((s) => `<option value="${esc(s.name)}">`).join('')}</datalist>
        <label>Codes or key<textarea id="sec" rows="3" placeholder="Paste backup codes, a recovery key…" required autocomplete="off" spellcheck="false"></textarea></label>
        <label>Note (optional)<input id="note" placeholder="e.g. printed copy in the file at home"></label>
        <button class="btn primary" type="submit">Save to vault</button>
      </form>
      <h2>${v.entries.length} saved</h2>
      <div class="list">${v.entries.map((e) => `<div class="vrow">
        <div style="min-width:0"><b>${esc(e.label)}</b>${e.note ? `<div class="small muted">${esc(e.note)}</div>` : ''}
        <pre class="secret">${reveal.has(e.id) ? esc(e.secret) : '•••• •••• ••••'}</pre><div class="small muted">Saved ${esc(e.updated)}</div></div>
        <div class="vbtns"><button class="btn ghost" data-show="${e.id}">${reveal.has(e.id) ? 'Hide' : 'Show'}</button><button class="btn ghost" data-copy="${e.id}">Copy</button><button class="btn ghost danger" data-rm="${e.id}">Remove</button></div>
      </div>`).join('') || '<p class="muted" style="padding:14px">Nothing saved yet.</p>'}</div>
      <div class="row tools-row"><button class="btn" id="exp">Export encrypted file</button><a class="btn" href="${ctx.u('kit/')}">Print with my kit</a></div>
      ${VAULT_WARN}`;
    document.getElementById('lock')!.onclick = () => { lockVault(); reveal = new Set(); msg = 'Locked.'; render(); };
    (document.getElementById('add') as HTMLFormElement).onsubmit = async (e) => {
      e.preventDefault();
      const val = (id: string) => (document.getElementById(id) as HTMLInputElement).value.trim();
      v.entries.unshift({ id: crypto.randomUUID(), label: val('lbl'), secret: val('sec'), note: val('note') || undefined, updated: today() });
      await save(); msg = 'Saved and encrypted.'; render();
    };
    ctx.app.querySelectorAll<HTMLButtonElement>('[data-show]').forEach((b) => (b.onclick = () => { const id = b.dataset.show!; if (reveal.has(id)) reveal.delete(id); else reveal.add(id); touch(); render(); }));
    ctx.app.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((b) => (b.onclick = async () => {
      const e = v.entries.find((x) => x.id === b.dataset.copy);
      try { await navigator.clipboard.writeText(e?.secret ?? ''); b.textContent = 'Copied'; } catch { b.textContent = 'Copy blocked'; }
    }));
    ctx.app.querySelectorAll<HTMLButtonElement>('[data-rm]').forEach((b) => (b.onclick = async () => {
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap to confirm'; return; }
      v.entries = v.entries.filter((x) => x.id !== b.dataset.rm); await save(); render();
    }));
    document.getElementById('exp')!.onclick = async () => download('plan-b-vault.json', 'application/json', JSON.stringify(await seal(v)));
  };

  const bindImport = () => {
    const imp = document.getElementById('imp') as HTMLInputElement | null;
    if (imp) imp.onchange = async () => {
      const f = imp.files?.[0]; if (!f) return;
      try { const s = JSON.parse(await f.text()); if (s?.v !== 1 || !s.ct) throw new Error(); saveSealed(s); msg = 'Vault file imported. Unlock it with its passphrase.'; }
      catch { msg = 'That file is not a Plan B vault.'; }
      render();
    };
  };
  render();
  return () => { reveal = new Set(); };
}

// ---------- Emergency kit ----------
export function viewKit(ctx: Ctx) {
  ctx.setMeta('Emergency kit: your printable recovery sheet | Plan B', 'Print or save a recovery sheet with your risk summary, the official recovery page for each account, what to have ready, and space for backup codes. Made in your browser.');
  let withCodes = false;
  const render = () => {
    const p = progressNow(ctx);
    const accs = p.accs.slice().sort((a, b) => accountScore(b) - accountScore(a));
    const codes: VaultEntry[] = withCodes && openVault ? openVault.entries : [];
    const codeFor = (name: string) => codes.filter((e) => e.label.toLowerCase() === name.toLowerCase());
    const blank = '<span class="blank"></span>';
    const sheet = `
      <section class="kit-sheet">
        <header><b>${esc(BRAND.product)} emergency kit</b><span>Made ${esc(new Date().toLocaleDateString())}</span></header>
        <p class="kit-sum">${accs.length ? `${accs.length} accounts depend on my email. ${p.deadEnds} could be gone for good without a backup.` : 'Add your apps in Plan B to list them here.'} Keep this sheet somewhere safe, away from your phone and laptop.</p>
        <div class="kit-block"><h3>1. My email account</h3>
          <p>Recovery page: <b>${esc(INBOX_RECOVERY.recoverUrl)}</b></p>
          <p>Have ready: ${INBOX_RECOVERY.ready.map(esc).join('; ')}.</p>
          <p>Recovery phone: ${blank} Second email: ${blank}</p>
          <p>Backup codes:</p>${codeFor('Email account').map((e) => `<pre>${esc(e.secret)}</pre>`).join('') || '<div class="lines"></div>'}
        </div>
        <div class="kit-block"><h3>2. My independent recovery email</h3><p>Address: ${blank} Provider: ${blank}</p><p>Its backup codes are kept at: ${blank}</p></div>
        <h3>3. My accounts, riskiest first</h3>
        ${accs.map((a) => {
          const r = a.service ? RECOVERY[a.service.id] : undefined;
          const v = VERDICT[verdictFor(a.service?.id, a.viaSso)];
          const c = codeFor(a.name);
          return `<div class="kit-acc"><div><b>${esc(a.name)}</b> · ${esc(v.label)}</div>
            ${r ? `<div>Recovery: ${esc(r.recoverUrl)}</div>${r.ready?.length ? `<div>Have ready: ${r.ready.map(esc).join('; ')}</div>` : ''}${r.limit ? `<div><i>${esc(r.limit)}</i></div>` : ''}` : a.service?.settingsUrl ? `<div>Settings: ${esc(a.service.settingsUrl)}</div>` : ''}
            ${c.length ? c.map((e) => `<pre>${esc(e.secret)}</pre>`).join('') : `<div>Codes kept at: ${blank}</div>`}</div>`;
        }).join('')}
        <div class="kit-block"><h3>4. People who can help</h3><p>Trusted contact: ${blank} Phone: ${blank}</p><p>Apple or other recovery contact: ${blank}</p></div>
        <p class="small">Never give these codes to anyone who contacts you. Real recovery only happens on the official pages above. ${esc(BRAND.domain)}</p>
      </section>`;
    ctx.app.innerHTML = `
      <div class="no-print">
        <div class="head-row"><h1 style="margin:0">Emergency kit</h1><a class="btn ghost" href="${ctx.u('fix/')}">Fix it</a></div>
        <p class="lede">A one-page recovery sheet for when you're locked out of everything. Print it, or save it as a PDF and keep it off this device.</p>
        <div class="row tools-row">
          <button class="btn primary" id="print">Print or save as PDF</button>
          <button class="btn" id="txt">Download as text</button>
          ${openVault ? `<label class="toggle"><input type="checkbox" id="wc" ${withCodes ? 'checked' : ''}> Fill in codes from my vault</label>` : `<a class="btn ghost" href="${ctx.u('vault/')}">Unlock vault to fill in codes</a>`}
        </div>
        ${withCodes ? '<p class="warn small">This sheet now contains your codes. Print it, then keep the paper safe. Don\'t save it to a shared or cloud folder.</p>' : ''}
      </div>
      ${sheet}`;
    document.getElementById('print')!.onclick = () => window.print();
    document.getElementById('txt')!.onclick = () => download('plan-b-emergency-kit.txt', 'text/plain', (ctx.app.querySelector('.kit-sheet') as HTMLElement).innerText.replace(/\n{3,}/g, '\n\n'));
    const wc = document.getElementById('wc') as HTMLInputElement | null;
    if (wc) wc.onchange = () => { withCodes = wc.checked; render(); };
  };
  render();
}

// ---------- Independent email helper ----------
const PROVIDERS = [
  { name: 'Your own domain', url: 'https://developers.cloudflare.com/email-routing/', text: 'Best long term: you control the address even if a mail company locks you out. Host a mailbox with any provider, or forward with a routing service. Keep the domain\'s registrar account secured too.' },
  { name: 'Proton Mail', url: 'https://proton.me/mail', text: 'Swiss, encrypted mailbox. Free plan available.' },
  { name: 'Zoho Mail', url: 'https://www.zoho.com/mail/', text: 'Indian company. Free and paid plans, including mailboxes on your own domain.' },
  { name: 'Outlook.com', url: 'https://outlook.live.com/', text: 'Free mailbox from Microsoft. Fine as a second address if your main one is with another company.' },
];

// Typical DNS records for an address on your own domain. Values change rarely, but the
// provider's setup page is the source of truth, and it adds a DKIM record unique to you.
const DNS = [
  { name: 'Cloudflare Email Routing (forwarding)', url: 'https://developers.cloudflare.com/email-routing/get-started/',
    note: 'Forwards you@yourdomain to any inbox. Cloudflare adds the records for you when you turn it on.', records: [] as string[] },
  { name: 'Proton Mail', url: 'https://proton.me/support/custom-domain',
    note: 'Paid plans. Proton shows a verification TXT and three DKIM records unique to you.',
    records: ['MX  @  mail.protonmail.ch  (priority 10)', 'MX  @  mailsec.protonmail.ch  (priority 20)', 'TXT @  "v=spf1 include:_spf.protonmail.ch ~all"'] },
  { name: 'Zoho Mail (India data centre)', url: 'https://www.zoho.com/mail/help/adminconsole/configure-email-delivery.html',
    note: 'Zoho shows a verification record, your SPF line and a DKIM key in its admin console. They depend on the data centre you signed up in, so copy the SPF line from there.',
    records: ['MX  @  mx.zoho.in  (priority 10)', 'MX  @  mx2.zoho.in  (priority 20)', 'MX  @  mx3.zoho.in  (priority 50)'] },
  { name: 'Fastmail', url: 'https://www.fastmail.help/hc/en-us/articles/360060591153',
    note: 'Fastmail lists the DKIM CNAME records for your domain on its domains screen.',
    records: ['MX  @  in1-smtp.messagingengine.com  (priority 10)', 'MX  @  in2-smtp.messagingengine.com  (priority 20)', 'TXT @  "v=spf1 include:spf.messagingengine.com ?all"'] },
];
const SETUP = [
  { key: 'ind:create', text: 'Create the new address with a different company from your main inbox, or on your own domain.' },
  { key: 'ind:secure', text: 'Turn on 2-step sign-in for it and save its backup codes in your kit or vault.' },
  { key: 'ind:noloop', text: 'Make sure its recovery email is NOT your main inbox. Use a phone number or recovery codes instead.' },
  { key: 'ind:mainrec', text: 'Add the new address as the recovery email on your main mail account.' },
  { key: 'ind:check', text: 'Send yourself a test message and sign in to it on a second device.' },
];
const INDIA = [
  { name: 'Bank accounts', how: 'Netbanking or mobile app profile, or a signed form at your branch. Banks usually send an OTP to your registered mobile.' },
  { name: 'UPI apps', how: 'UPI runs on your registered mobile and bank. Update the email in each app\'s profile so receipts and alerts reach you.' },
  { name: 'Income Tax e-filing', how: 'Profile, then contact details. Changes are confirmed with OTPs.' },
  { name: 'DigiLocker', how: 'Profile settings. Sign-in is tied to your mobile and Aadhaar, so keep that mobile number active.' },
  { name: 'IRCTC', how: 'My Profile, then update profile. Keep your registered mobile current too.' },
  { name: 'Demat and broker', how: 'Contact details change usually needs an e-sign or a form, since it\'s part of your KYC.' },
];
const TEMPLATE_BANK = (bank: string) => `To,
The Branch Manager,
${bank || '[Bank name]'}, [Branch]

Subject: Request to update the registered email address

Dear Sir/Madam,

I hold account number [account number] in the name of [full name]. Please update the registered email address on my account and linked services from my old address to:

New email: [new email]

My registered mobile number is [mobile]. I have attached a copy of [ID proof] for verification.

Thank you,
[Full name]
[Date]`;
const TEMPLATE_SUPPORT = `Hello,

I would like to change the email address on my account.

Username or account ID: [username]
Current email: [old email]
New email: [new email]

I can verify my identity with [phone number / last payment / ID] as your process requires. Please let me know the next step.

Thank you,
[Full name]`;

export function viewIndependence(ctx: Ctx) {
  ctx.setMeta('Set up an independent recovery email | Plan B', 'How to set up a recovery email that doesn\'t depend on your main inbox, then move your riskiest accounts to it, including Indian banks, UPI apps, IRCTC, DigiLocker and Income Tax. With ready-to-send templates.');
  const render = () => {
    const done = loadFixDone();
    const accs = ctx.accounts().slice().sort((a, b) => accountScore(b) - accountScore(a));
    const moved = accs.filter((a) => done.has(`${a.id}:email`)).length;
    const tick = (key: string, label: string, extra = '') => `<div class="act ${done.has(key) ? 'done' : ''}"><button class="tick" data-act="${esc(key)}" aria-pressed="${done.has(key)}" aria-label="Mark done">✓</button><div><b>${label}</b>${extra}</div></div>`;
    ctx.app.innerHTML = `
      <h1>Independent recovery email</h1>
      <p class="lede">A second address, run by a different company or on your own domain, gives every account a way back if your main inbox locks you out.</p>
      <h2>1. Pick where it lives</h2>
      <div class="prov">${PROVIDERS.map((x) => `<a class="card" href="${esc(x.url)}" target="_blank" rel="noopener"><b>${esc(x.name)} ↗</b><span class="small muted">${esc(x.text)}</span></a>`).join('')}</div>
      <p class="small muted">Plan B isn't paid by any of these. Check each one's current plans and terms yourself.</p>
      <details class="card tmpl"><summary><b>Using your own domain? DNS records to add</b><span class="small muted">The records most providers ask for, ready to copy.</span></summary>
        <p class="small">Add these at whoever runs your domain's DNS. Always compare with the provider's own setup page before saving, because it also gives you a DKIM record that's unique to you, and remove old MX records only after the new ones work.</p>
        ${DNS.map((d, i) => `<div class="dns"><b>${esc(d.name)}</b> <a class="small" href="${esc(d.url)}" target="_blank" rel="noopener">Setup guide ↗</a><p class="small muted">${esc(d.note)}</p>
          ${d.records.length ? `<pre id="dns${i}">${esc(d.records.join('\n'))}</pre><button class="btn ghost sm" data-copyt="dns${i}">Copy records</button>` : ''}</div>`).join('')}
      </details>
      <h2>2. Set it up safely</h2>
      <div class="card acts">${SETUP.map((s) => tick(s.key, esc(s.text))).join('')}</div>
      <h2>3. Move your accounts${accs.length ? ` <span class="muted small">${moved} of ${accs.length} moved</span>` : ''}</h2>
      ${accs.length ? `<div class="card acts">${accs.map((a) => tick(`${a.id}:email`, `${logoHex({ name: a.name, icon: a.service?.icon, color: a.service?.color ?? hashColor(a.name), size: 22 })} ${esc(a.name)}`,
        ` <a class="small" href="${a.href}">How ›</a>`)).join('')}</div>` : `<p class="muted">Tick your apps on <a href="${ctx.u('pick/')}">the picker</a> to track them here.</p>`}
      ${accs.length ? `<button class="btn" id="mig">Download my moving checklist</button>` : ''}
      ${loadRegion() === 'in' ? `<h2>Common in India</h2>
      <div class="card acts">${INDIA.map((x) => tick(`in:${x.name}`, esc(x.name), `<p class="small muted">${esc(x.how)}</p>`)).join('')}</div>` : ''}
      <h2>Templates</h2>
      <details class="card tmpl"><summary><b>Letter to your bank branch</b></summary><label class="small">Bank name <input id="bank" placeholder="e.g. State Bank of India"></label><pre id="t1">${esc(TEMPLATE_BANK(''))}</pre><button class="btn" data-copyt="t1">Copy</button></details>
      <details class="card tmpl"><summary><b>Email to a service's support</b></summary><pre id="t2">${esc(TEMPLATE_SUPPORT)}</pre><button class="btn" data-copyt="t2">Copy</button></details>
      <p class="small muted">Fill in the brackets yourself. Plan B never sees what you write.</p>`;
    bindActionTicks(ctx.app, render);
    const mig = document.getElementById('mig');
    if (mig) mig.onclick = () => download('plan-b-moving-checklist.txt', 'text/plain', [
      'Plan B: moving checklist', `Made ${new Date().toISOString().slice(0, 10)}. Tick each line as you go.`, '',
      'SET UP THE NEW ADDRESS', ...SETUP.map((x) => `[${done.has(x.key) ? 'x' : ' '}] ${x.text}`), '',
      'MOVE EACH ACCOUNT (riskiest first)',
      ...accs.map((a) => `[${done.has(`${a.id}:email`) ? 'x' : ' '}] ${a.name}${a.service?.settingsUrl ? `  ${a.service.settingsUrl}` : ''}`), '',
      ...(loadRegion() === 'in' ? ['ALSO CHECK'] : []), ...(loadRegion() === 'in' ? INDIA : []).map((x) => `[${done.has(`in:${x.name}`) ? 'x' : ' '}] ${x.name}: ${x.how}`), '',
      'Keep the old address working until every line is ticked and you have signed in once with the new one.',
    ].join('\n'));
    const bank = document.getElementById('bank') as HTMLInputElement;
    bank.oninput = () => { document.getElementById('t1')!.textContent = TEMPLATE_BANK(bank.value.trim()); };
    ctx.app.querySelectorAll<HTMLButtonElement>('[data-copyt]').forEach((b) => (b.onclick = async () => {
      try { await navigator.clipboard.writeText(document.getElementById(b.dataset.copyt!)!.textContent ?? ''); b.textContent = 'Copied'; } catch { b.textContent = 'Copy blocked'; }
    }));
  };
  render();
}

// ---------- Your toolkit: outside tools, plain links, no affiliate codes ----------

interface Tool { name: string; url: string; note: string }
interface Kit { id: string; title: string; why: string; tools: Tool[]; inApp?: { label: string; path: string } }
export const TOOLKIT: Kit[] = [
  { id: 'email', title: 'An independent recovery email', why: 'The single biggest fix. A second inbox with a different company, or on a domain you own, gives every account a way back.',
    inApp: { label: 'Set one up with the helper', path: 'independence/' },
    tools: [
      { name: 'Proton Mail', url: 'https://proton.me/mail', note: 'Encrypted mailbox, Switzerland.' },
      { name: 'Tuta', url: 'https://tuta.com/', note: 'Encrypted mailbox, Germany.' },
      { name: 'Fastmail', url: 'https://www.fastmail.com/', note: 'Paid, works well with your own domain.' },
      { name: 'Zoho Mail', url: 'https://www.zoho.com/mail/', note: 'Indian company, own-domain mailboxes.' },
    ] },
  { id: 'pm', title: 'A password manager', why: 'Holds your passwords and backup codes in one place that doesn\'t depend on your inbox. Don\'t sign in to it with "Continue with" your mail account.',
    tools: [
      { name: 'Bitwarden', url: 'https://bitwarden.com/', note: 'Open source, free plan, can be self-hosted.' },
      { name: 'KeePassXC', url: 'https://keepassxc.org/', note: 'Open source, offline file on your computer.' },
      { name: 'Proton Pass', url: 'https://proton.me/pass', note: 'From the Proton Mail team.' },
      { name: '1Password', url: 'https://1password.com/', note: 'Paid, with a printable emergency kit.' },
    ] },
  { id: 'keys', title: 'Passkeys and security keys', why: 'They sign you in without a code from your inbox and can\'t be phished. Use two keys, and keep one somewhere else.',
    tools: [
      { name: 'Your phone or computer', url: 'https://passkeys.dev/', note: 'Built-in passkeys work on most recent devices.' },
      { name: 'YubiKey', url: 'https://www.yubico.com/', note: 'Hardware security keys (FIDO2).' },
      { name: 'Feitian', url: 'https://www.ftsafe.com/', note: 'Hardware security keys (FIDO2).' },
    ] },
  { id: 'auth', title: 'An authenticator that isn\'t synced to your mail account', why: 'If your 2-step codes live inside the account you might lose, they go with it.',
    inApp: { label: 'Move your codes step by step', path: 'authenticator/' },
    tools: [
      { name: 'Aegis', url: 'https://getaegis.app/', note: 'Android, open source, encrypted backups.' },
      { name: '2FAS', url: 'https://2fas.com/', note: 'iPhone and Android, open source.' },
      { name: 'Ente Auth', url: 'https://ente.io/auth/', note: 'Open source, encrypted sync of its own.' },
    ] },
  { id: 'vault', title: 'An encrypted place for recovery codes and ID copies', why: 'Recovery often asks for backup codes or a photo ID. Keep them encrypted and offline, plus a paper copy.',
    inApp: { label: 'Use the Plan B code vault', path: 'vault/' },
    tools: [
      { name: 'KeePassXC', url: 'https://keepassxc.org/', note: 'Attach files to an encrypted entry.' },
      { name: 'Cryptomator', url: 'https://cryptomator.org/', note: 'Encrypts a folder of documents.' },
    ] },
  { id: 'backup', title: 'Local backups of what matters', why: 'If an account is gone, your photos, mail and documents shouldn\'t go with it.',
    inApp: { label: 'Print your emergency kit', path: 'kit/' },
    tools: [
      { name: 'Export your mail', url: 'https://takeout.google.com/', note: 'Download a copy of your mail now and then. The Scan page shows how.' },
      { name: 'iPhone backup to a computer', url: 'https://support.apple.com/en-us/108796', note: 'Apple\'s guide to backing up with a Mac or PC.' },
      { name: 'An external drive', url: 'https://www.backblaze.com/blog/the-3-2-1-backup-strategy/', note: 'The 3-2-1 rule: three copies, two kinds of storage, one kept elsewhere.' },
    ] },
];

export function viewToolkit(ctx: Ctx) {
  ctx.setMeta('Your toolkit: the tools that keep you from being locked out | Plan B', 'The outside tools that pair with Plan B: an independent recovery email, a password manager, passkeys and security keys, an authenticator that isn\'t synced to your mail account, an encrypted vault and local backups. No affiliate links.');
  const mine = ctx.accounts().filter((a) => a.service && PASSKEYS[a.service.id]).sort((a, b) => accountScore(b) - accountScore(a));
  const done = loadFixDone();
  ctx.app.innerHTML = `
    <h1>Your toolkit</h1>
    <p class="lede">Plan B shows what's at risk. These tools close the gaps. Start with the first two. Plain links only: no affiliate codes, nobody paid to be here.</p>
    ${TOOLKIT.map((k, i) => `<section class="card kitool" id="${k.id}">
      <div class="kt-head"><span class="kt-n">${i + 1}</span><div><b>${esc(k.title)}</b><p class="small muted">${esc(k.why)}</p></div></div>
      <ul class="kt-list">${k.tools.map((t) => `<li><a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.name)} ↗</a><span class="small muted"> ${esc(t.note)}</span></li>`).join('')}</ul>
      ${k.id === 'keys' ? `<div class="kt-pk"><b class="small">${mine.length ? 'Your accounts that support passkeys' : 'Add your apps to see which support passkeys'}</b>
        ${mine.length ? `<div class="vlist" style="padding:6px 0 0">${mine.map((a) => `<a class="vitem" href="${a.href}">${logoHex({ name: a.name, icon: a.service?.icon, color: a.service?.color, size: 24 })}<span>${esc(a.name)}</span>${done.has(`${a.id}:passkey`) ? '<span class="okc">✓</span>' : ''}</a>`).join('')}</div>` : ''}
        <p class="small muted">From <a href="${PASSKEY_SOURCE.url}" target="_blank" rel="noopener">${PASSKEY_SOURCE.label}</a>. A service may support passkeys only on some devices.</p></div>` : ''}
      ${k.inApp ? `<a class="btn" href="${ctx.u(k.inApp.path)}">${esc(k.inApp.label)} ›</a>` : ''}
    </section>`).join('')}
    <p class="small muted">Know a better tool? <a href="${REPO}/issues/new" target="_blank" rel="noopener">Suggest it on GitHub ↗</a></p>`;
}

// ---------- Check-up reminders ----------
// A browser can't wake a closed page without a push server, and Plan B has none.
// So: a calendar file for the real reminder, plus a note (and a system notification,
// if allowed) the next time Plan B is opened after the date.
const REMIND_KEY = 'remind.at.v1';
export function reminderDue(): number | null {
  try { const v = Number(localStorage.getItem(REMIND_KEY)); return v > 0 ? v : null; } catch { return null; }
}
export async function setReminder(days: number) {
  try { localStorage.setItem(REMIND_KEY, String(Date.now() + days * 864e5)); } catch { /* ignore */ }
  try { if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission(); } catch { /* ignore */ }
}
/** Call once when the app opens. Returns banner HTML when a check-up is due. */
export function checkReminder(u: (p: string) => string): string {
  const at = reminderDue();
  if (!at || Date.now() < at) return '';
  try { localStorage.removeItem(REMIND_KEY); } catch { /* ignore */ }
  try { if ('Notification' in window && Notification.permission === 'granted') new Notification('Plan B check-up', { body: 'Time for your 90-day check: recovery details, backup codes and new accounts.', icon: u('icon-192.png') }); } catch { /* ignore */ }
  return `<div class="card remind-banner"><b>Time for your check-up.</b> Make sure your recovery phone and email still work, your backup codes are where you left them, and any new accounts are on your list. <a href="${u('fix/')}">Open Fix it ›</a></div>`;
}
