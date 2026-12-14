import './style.css';
import { BRAND } from './config';
import { SERVICES, SERVICE_BY_ID, TIER_LABEL, CATEGORY_LABEL, type Category, type Service } from './data/services';
import { GUIDE_BY_ID, STAGE_META, type Guide, type Stage, type StageId } from './data/guides';
import { PATTERNS } from './data/patterns';
import { SIGNAL_LABEL, type Signal } from './engine/classify';
import type { AccountFinding } from './engine/aggregate';
import { runAudit, type AuditResult, type Progress } from './engine/audit';
import { mountHoneycomb, type Tile } from './ui/honeycomb';
import { saveResult, loadResult, clearResult, loadSteps, saveSteps, loadPlan, setInPlan } from './ui/store';
import { esc, hashColor, fmtDate, fmtBytes, logoHex } from './ui/util';
import AuditWorker from './engine/worker.ts?worker&inline';
import { buildReport, reportHtml, chainsFor, chainsHtml, recoveryCardHtml, shareReport, headline, type ReportItem } from './ui/report';
import { RECOVERY, INBOX_RECOVERY, waysBack } from './data/recovery';
import { flowHtml, askAiHtml } from './ui/flow';
import { termsIn } from './data/explain';
import { loadRegion, regionOrder, regionPickerHtml, bindRegionPicker, inRegion } from './data/region';
import { viewLockedOut as viewLockedOutPage } from './ui/lockedout';
import { checkReminder } from './ui/tools';
import { viewToolkit, viewFix, viewKit, viewVault, viewIndependence, secureCardHtml, bindActionTicks, recordSnapshot, historyHtml, type Ctx } from './ui/tools';

const app = document.getElementById('app')!;
document.getElementById('brand-name')!.textContent = BRAND.product;
document.getElementById('disclaimer')!.textContent = BRAND.disclaimer;
document.title = `${BRAND.product} by ${BRAND.name}`;

type Mode = 'personal' | 'business';
let cleanup: (() => void) | null = null;
let mode: Mode = (localStorage.getItem('mode') as Mode) || 'personal';
const setMode = (m: Mode) => { mode = m; try { localStorage.setItem('mode', m); } catch { /* ignore */ } };

const ICON = {
  mail: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/></svg>',
  key: '<svg viewBox="0 0 24 24"><circle cx="8" cy="14" r="4"/><path d="M11 11l8-8M16 6l2 2M14 8l2 2"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12l4 4 10-10"/></svg>',
};

// ---------- Guides and progress ----------
const STAGE_ORDER: StageId[] = ['check', 'backup', 'detach', 'harden', 'exit'];
const stepId = (stage: StageId, i: number) => `${stage}-${i}`;

function genericGuide(svc: Service | undefined, name: string): Guide {
  const src = svc?.settingsUrl;
  const st = (id: StageId, minutes: number, difficulty: Stage['difficulty'], steps: string[]): Stage => ({ id, minutes, difficulty, steps, source: src });
  return {
    serviceId: svc?.id ?? '_generic', status: 'Draft', lastChecked: '',
    personal: [
      st('check', 2, 'Easy', [`Sign in to ${name} and open the account or security settings.`, 'Note the login email, and whether you have a password or use a "Continue with" button from your mail provider.']),
      st('backup', 5, 'Easy', ['If you only sign in with your mail account, set a password first.', 'Turn on two-step sign-in with an authenticator app.', 'Save any recovery codes somewhere other than your inbox.']),
      st('detach', 5, 'Easy', ['Change the login email to your new address and confirm it.', 'If you used a "Continue with" button, disconnect it once a password or passkey works.']),
      st('harden', 3, 'Easy', ['Add a passkey if it is offered.', 'Remove SMS as the only second step where you can.']),
      st('exit', 10, 'Medium', ['Download your data if the service offers an export.', 'Delete the account if you no longer use it.']),
    ],
    business: [
      st('check', 5, 'Easy', ['List every admin and owner on the account.']),
      st('backup', 5, 'Easy', ['Make sure at least two people have admin rights.']),
      st('detach', 10, 'Medium', ['Move the owner and billing contact to a role address on your own domain, such as admin@yourcompany.']),
      st('harden', 10, 'Medium', ['Require two-step sign-in for all users.', 'Remove people who have left.']),
      st('exit', 30, 'Hard', ['Transfer ownership or export company data before anyone leaves or the account closes.']),
    ],
  };
}

const guideFor = (id: string, name: string) => GUIDE_BY_ID.get(id) ?? genericGuide(SERVICE_BY_ID.get(id), name);
const stagesOf = (g: Guide, m: Mode) => STAGE_ORDER.map((sid) => (m === 'personal' ? g.personal : g.business).find((s) => s.id === sid)!).filter(Boolean);

/** Progress over the required levels (everything except the optional Exit). */
function progressOf(id: string, name: string, m: Mode = mode) {
  const ticked = loadSteps(id, m);
  const req = stagesOf(guideFor(id, name), m).filter((s) => s.id !== 'exit');
  let total = 0, done = 0, next = '';
  for (const s of req) s.steps.forEach((txt, i) => {
    total++;
    if (ticked.has(stepId(s.id, i))) done++;
    else if (!next) next = txt;
  });
  return { done, total, next, complete: total > 0 && done === total };
}

// ---------- Shared context for the tool pages ----------
function myAccounts(): (ReportItem & { href: string })[] {
  const r = loadResult();
  const out: (ReportItem & { href: string })[] = [];
  const seen = new Set<string>();
  for (const f of r?.findings ?? []) {
    const id = f.service?.id ?? `_g:${f.name}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, name: f.name, service: f.service, viaSso: !!f.viaSso, tier: f.tier, href: f.service ? u(`guide/${f.service.id}/`) : u(`account/?name=${encodeURIComponent(f.name)}`) });
  }
  for (const id of loadPlan()) {
    const s = SERVICE_BY_ID.get(id);
    if (s && !seen.has(id)) out.push({ id, name: s.name, service: s, viaSso: false, tier: s.tier, href: u(`guide/${s.id}/`) });
  }
  return out;
}
const ctx: Ctx = {
  app: document.getElementById('app')!,
  u: (p) => u(p),
  setMeta: (t, d) => setMeta(t, d),
  accounts: myAccounts,
  guideComplete: (id, name) => progressOf(id, name).complete,
};

// ---------- Router (real paths, so every guide has its own crawlable URL) ----------
// Prerendered pages set <html data-root="../../">; the app works out the site's base path from it.
const BASE = new URL(document.documentElement.dataset.root || './', location.href).pathname;
const u = (p: string) => BASE + p;
const go = (p: string) => { history.pushState(null, '', u(p)); route(); };

const META_DESC = document.querySelector<HTMLMetaElement>('meta[name="description"]');
function setMeta(title: string, desc?: string) {
  document.title = title;
  if (META_DESC && desc) META_DESC.content = desc;
}

function route() {
  cleanup?.(); cleanup = null;
  // Old #/ links keep working.
  if (location.hash.startsWith('#/')) {
    const to = location.hash.slice(2).replace(/^([^?]*[^/?])(\?|$)/, '$1/$2');
    location.replace(u(to));
    return;
  }
  const rel = decodeURIComponent(location.pathname.startsWith(BASE) ? location.pathname.slice(BASE.length) : '').replace(/index\.html$/, '');
  const [page = '', arg = ''] = rel.split('/');
  const tab = page === '' || page === 'guide' || page === 'guides' || page === 'account' ? 'home'
    : ['authenticator', 'fixes', 'kit', 'vault', 'independence', 'toolkit'].includes(page) ? 'fix' : page === 'results' || page === 'pick' ? 'plan' : page === 'locked-out' ? 'locked' : page;
  document.querySelectorAll<HTMLElement>('nav a').forEach((a) => a.classList.toggle('on', a.dataset.nav === tab));
  window.scrollTo(0, 0);
  if (page === 'guide' && arg) return viewGuide(arg);
  if (page === 'account') return viewGuide('_generic?' + location.search.slice(1));
  if (page === 'scan') return viewScan();
  if (page === 'plan' || page === 'results') return viewPlan();
  if (page === 'fixes') return viewFixes();
  if (page === 'fix') return viewFix(ctx);
  if (page === 'kit') return viewKit(ctx);
  if (page === 'toolkit') return viewToolkit(ctx);
  if (page === 'vault') { cleanup = viewVault(ctx) ?? null; return; }
  if (page === 'independence') return viewIndependence(ctx);
  if (page === 'pick') return viewPick();
  if (page === 'locked-out') return viewLockedOut();
  if (page === 'authenticator') return viewGuide('authenticator');
  if (page === 'guides') return viewIndex();
  if (page === 'about' || page === 'how') return viewHow();
  return viewHome();
}
window.addEventListener('popstate', route);
document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest('a');
  if (!a || a.target || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || !url.pathname.startsWith(BASE) || /\.(txt|xml|svg|png|webmanifest)$/.test(url.pathname)) return;
  e.preventDefault();
  if (url.href === location.href) return;
  history.pushState(null, '', url.pathname + url.search);
  route();
});
// Navigation links point at real pages.
document.querySelectorAll<HTMLAnchorElement>('[data-nav]').forEach((a) => { a.href = u(a.dataset.href ?? ''); });
document.querySelectorAll<HTMLAnchorElement>('a.brand').forEach((a) => { a.href = u(''); });

const seg = () => `<div class="seg" role="group" aria-label="Personal or business">
  <button data-m="personal" class="${mode === 'personal' ? 'on' : ''}">Personal</button><button data-m="business" class="${mode === 'business' ? 'on' : ''}">Business</button></div>`;
const bindSeg = (render: () => void) => app.querySelectorAll<HTMLButtonElement>('[data-m]').forEach((b) => (b.onclick = () => { setMode(b.dataset.m as Mode); render(); }));

// ---------- Home: the honeycomb ----------
function viewHome() {
  setMeta('Plan B: move your accounts off one email, step by step', 'Most apps reset your password by email. Plan B shows which accounts depend on your Gmail and how to move each one, with free step-by-step guides and a private email scan.');
  const r = loadResult();
  const plan = loadPlan();
  let cat: Category | 'all' = 'all';
  let query = '';
  const found = new Map((r?.findings ?? []).filter((f) => f.service).map((f) => [f.service!.id, f]));
  const mine = (id: string) => found.has(id) || plan.has(id);
  const cats = [...new Set(SERVICES.map((s) => s.category))];

  const tiles = (): Tile[] => {
    const q = query.trim().toLowerCase();
    const list = SERVICES
      .filter((s) => cat === 'all' || s.category === cat)
      .filter((s) => (q ? s.name.toLowerCase().includes(q) || (s.includes ?? []).some((p) => p.name.toLowerCase().includes(q)) : mine(s.id) || inRegion(s, loadRegion())))
      .map((s) => {
        const f = found.get(s.id);
        const prog = mine(s.id) ? progressOf(s.id, s.name) : null;
        return {
          key: s.id, name: s.name, color: s.color, icon: s.icon, href: u(`guide/${s.id}/`),
          ring: f?.tier ?? (plan.has(s.id) ? s.tier : undefined),
          faded: (found.size > 0 || plan.size > 0) && !mine(s.id) && !q,
          badge: s.includes && s.includes.length > 1 ? `+${s.includes.length}` : undefined,
          done: !!prog?.complete,
          order: mine(s.id) ? -1000 + s.tier * 100 - Math.min(f?.risk ?? 0, 99) : regionOrder(s, loadRegion()),
        };
      });
    return list.sort((a, b) => a.order - b.order);
  };

  const render = () => {
    cleanup?.();
    const has = found.size > 0 || plan.size > 0;
    app.innerHTML = `
      ${has ? (() => {
        const rp = buildReport(planServices().map(({ svc, viaSso }) => ({ id: svc.id, name: svc.name, service: svc, viaSso, tier: svc.tier, href: u(`guide/${svc.id}/`) })));
        return `<a class="card rep-mini" href="${u('plan/')}"><span><b>${rp.total}</b> accounts depend on your inbox. <b class="bad">${rp.gone + rp.deadend}</b> could be gone for good.</span><span class="go">My report ›</span></a>`;
      })() : `<div class="hero">
        <h1>What would you lose if your email locked you out tomorrow?</h1>
        <p class="lede" style="margin-bottom:14px">Your inbox resets the passwords for your bank, your phone backups and your work tools. Some of them have no way back without it. Find out which, in two minutes, without uploading anything.</p>
        <div class="hero-cta">
          <a class="btn primary" href="${u('pick/')}">Tick my apps</a>
          <a class="btn" href="${u('scan/')}">Scan my email</a>
          <a class="btn ghost danger" href="${u('locked-out/')}">Locked out right now?</a>
        </div>
      </div>`}
      <div class="head-row" style="margin:18px 0 8px"><h2 style="margin:0">Every service, with its way back</h2>${regionPickerHtml(loadRegion(), esc)}</div>
      <input class="search" id="q" type="search" placeholder="Search services, for example Prime Video" value="${esc(query)}" autocomplete="off" aria-label="Search services">
      <div class="head-row" style="margin-bottom:8px">
        <div class="seg-scroll" style="margin:0;flex:1">
          <button class="tab ${cat === 'all' ? 'on' : ''}" data-c="all">All</button>
          ${cats.map((c) => `<button class="tab ${cat === c ? 'on' : ''}" data-c="${c}">${CATEGORY_LABEL[c]}</button>`).join('')}
        </div>
      </div>
      ${has ? `<div class="legend"><span>Yours are in the middle, ringed by risk:</span><span><i style="background:var(--t1)"></i>Money and identity</span><span><i style="background:var(--t2)"></i>Work</span><span><i style="background:var(--t3)"></i>Social</span><span><i style="background:var(--t4)"></i>Other</span></div>` : ''}
      <div id="comb"></div>
      <div class="howstrip">
        <div><i>1</i><b>Tap a service</b> you use</div>
        <div><i>2</i><b>Tick the steps</b> you've already done</div>
        <div><i>3</i><b>Do the next one</b> when you have 5 minutes</div>
      </div>
      <a class="card cta-card" href="${u('scan/')}">
        <span class="ico">${ICON.mail}</span>
        <span style="flex:1"><b>Not sure which accounts you have?</b><br><span class="muted small">Scan a copy of your email and Plan B finds them for you. Nothing is uploaded.</span></span>
        <span class="go">Scan ›</span>
      </a>`;
    const t = tiles();
    if (t.length) cleanup = mountHoneycomb(document.getElementById('comb')!, t);
    else document.getElementById('comb')!.innerHTML = `<div class="card empty"><p class="muted">No service matches "${esc(query)}" yet.</p></div>`;
    const qi = document.getElementById('q') as HTMLInputElement;
    qi.oninput = () => { query = qi.value; const pos = qi.selectionStart; render(); const n = document.getElementById('q') as HTMLInputElement; n.focus(); n.setSelectionRange(pos, pos); };
    app.querySelectorAll<HTMLButtonElement>('[data-c]').forEach((b) => (b.onclick = () => { cat = b.dataset.c as Category; render(); }));
    bindRegionPicker(app, render);
  };
  render();
}

// ---------- Scan ----------
function viewScan() {
  setMeta('Find every account linked to your email | Plan B', 'Scan a copy of your mail in your browser to list the accounts tied to your email, riskiest first. Nothing is uploaded.');
  const prev = loadResult();
  app.innerHTML = `
    <h1>Find every account linked to your email</h1>
    <p class="lede">Your email is the key to your accounts: password resets, sign-in codes and alerts all go there. Scan a copy of your mail and Plan B lists the accounts it finds, riskiest first.</p>
    ${prev ? `<a class="card cta-card" href="${u('plan/')}" style="margin:0 0 14px"><span class="ico">${ICON.check}</span><span style="flex:1"><b>${prev.findings.length} accounts found earlier</b><br><span class="muted small">See your lockout report.</span></span><span class="go">Open ›</span></a>` : ''}
    <div class="flow">
      <div><span class="dot">1</span><b>Download your mail</b>from your email provider</div>
      <div><span class="dot">2</span><b>Add the zip here</b>as it is, no need to unzip</div>
      <div><span class="dot">3</span><b>Get your list</b>with steps for each one</div>
    </div>
    <div class="drop" id="drop">
      <div class="big-icon"><svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg></div>
      <strong>Add your mail export</strong>
      <div class="muted small">The Takeout .zip as downloaded, or the .mbox inside it. Several zips at once is fine. You can drop them here.</div>
      <div class="actions">
        <label class="btn primary block">Choose files<input type="file" id="file" accept=".zip,.mbox,.csv,application/zip,application/mbox,text/csv,*/*" multiple hidden></label>
        <button class="btn block" id="sample">Try it with a sample inbox</button>
      </div>
      <label class="toggle"><input type="checkbox" id="promo" checked> Skip the Promotions tab</label>
      <div id="prog" hidden>
        <div class="bar"><i></i></div>
        <div class="small muted" id="progtext"></div>
        <button class="btn ghost" id="cancel" style="margin-top:6px">Cancel</button>
      </div>
    </div>
    <details class="list more" id="extras">
      <summary>Also check saved passwords and linked apps (optional)</summary>
      <div style="padding:0 16px 16px">
        <p class="muted small" style="margin-top:0">These find accounts your inbox can miss, such as sites you rarely get mail from. Both are read here and never uploaded. You can scan them on their own while your mail export is being prepared.</p>
        <label class="field"><b>Saved passwords file (.csv)</b>
          <span class="muted small">Only the website and username columns are read. Passwords in the file are skipped and never kept. Delete the file when you're done.</span>
          <input type="file" id="pwfile" accept=".csv,text/csv">
        </label>
        <label class="field"><b>Apps that sign in with your mail account</b>
          <span class="muted small">Copy the list from the "Third-party apps and services" page of your mail account and paste it here, or type one app per line.</span>
          <textarea id="linked" rows="5" placeholder="Notion&#10;Canva&#10;Zoom"></textarea>
        </label>
        <button class="btn block" id="extrasonly">Scan just these</button>
      </div>
    </details>
    <div class="privacy">${ICON.lock}<span><b>Private by design.</b> Files are read inside this browser and never uploaded, even the zip. Only the sender, subject and date of each message are looked at, never the message itself. Close the tab and the scan results are gone.</span></div>
    <details class="list more" open>
      <summary>How to download your mail from Gmail</summary>
      <ol class="steps">
        <li><span>Open <b>takeout.google.com</b> on a computer and choose <b>Deselect all</b>.</span></li>
        <li><span>Scroll to <b>Mail</b>, tick it, then choose <b>Next step</b>.</span></li>
        <li><span>Pick <b>Export once</b>, file type <b>.zip</b>, and the largest file size. Choose <b>Create export</b>.</span></li>
        <li><span>Wait for the email saying it's ready. Small inboxes take minutes, big ones can take a day.</span></li>
        <li><span>Download the zip and add it above as it is. If the export came as several zips, add them all; the ones without mail are skipped.</span></li>
      </ol>
    </details>
    <details class="list more">
      <summary>How to get the optional lists</summary>
      <ol class="steps">
        <li><span><b>Saved passwords from Chrome:</b> open <b>Password Manager</b> from Chrome's menu, then <b>Settings</b>, then <b>Export passwords</b>. Other password managers have an Export to CSV option too.</span></li>
        <li><span><b>Linked apps:</b> open <b>myaccount.google.com/connections</b>, select the list of apps with your mouse, copy, and paste it into the box above.</span></li>
      </ol>
    </details>
    <details class="list more">
      <summary>What counts as an account?</summary>
      <div style="padding:0 16px 14px" class="muted">Messages only an account holder gets: welcome, verify your email, password reset, new sign-in alerts, codes, receipts and renewals. Also alerts that an app was given access to your mail account, because those apps break first if you lose it. Spam, Trash and Sent mail are skipped.</div>
    </details>`;

  const drop = document.getElementById('drop')!;
  const input = document.getElementById('file') as HTMLInputElement;
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => { const fs = [...((e as DragEvent).dataTransfer?.files ?? [])]; if (fs.length) start(fs); });
  input.addEventListener('change', () => { if (input.files?.length) start([...input.files]); });
  document.getElementById('extrasonly')!.addEventListener('click', () => start([]));
  document.getElementById('sample')!.addEventListener('click', async () => {
    try {
      const res = await fetch(u('sample-inbox.txt'));
      if (!res.ok) throw new Error(String(res.status));
      start([new File([await res.blob()], 'sample.mbox')]);
    } catch (e) { notice('Could not load the sample inbox (' + String(e) + ').'); }
  });
}

function start(picked: File[]) {
  const pw = (document.getElementById('pwfile') as HTMLInputElement | null)?.files?.[0];
  const files = pw && !picked.includes(pw) ? [...picked, pw] : picked;
  const linkedApps = (document.getElementById('linked') as HTMLTextAreaElement | null)?.value.trim() ?? '';
  if (!files.length && !linkedApps) {
    notice('Add a saved passwords file or paste some app names first.');
    return;
  }
  const opts = { skipPromotions: (document.getElementById('promo') as HTMLInputElement).checked, linkedApps };
  const prog = document.getElementById('prog')!;
  const bar = prog.querySelector<HTMLElement>('.bar > i')!;
  const text = document.getElementById('progtext')!;
  prog.hidden = false;
  const onProgress = (p: Progress) => {
    bar.style.width = `${(100 * p.bytes) / Math.max(1, p.total)}%`;
    text.textContent = `${fmtBytes(p.bytes)} of ${fmtBytes(p.total)} · ${p.messages.toLocaleString()} messages read`;
  };
  const finish = (r: AuditResult) => { saveResult(r); go('plan/'); };
  let worker: Worker | null = null;
  const cancelFlag = { cancelled: false };
  document.getElementById('cancel')!.onclick = () => { worker?.terminate(); cancelFlag.cancelled = true; prog.hidden = true; };
  const mainThread = () => runAudit(files, opts, onProgress, cancelFlag).then(finish).catch((e) => {
    if (String(e?.message) !== 'cancelled') notice('Could not read that file: ' + e.message);
  });
  try {
    worker = new AuditWorker();
    worker.onmessage = (e) => {
      const d = e.data;
      if (d.type === 'progress') onProgress(d);
      else if (d.type === 'done') { worker!.terminate(); finish(d.result); }
      else if (d.type === 'error') { worker!.terminate(); notice('Could not read that file: ' + d.message); }
    };
    worker.onerror = () => { worker?.terminate(); worker = null; mainThread(); };
    worker.postMessage({ type: 'start', files, opts });
  } catch {
    mainThread();
  }
}

function notice(msg: string) {
  const el = document.createElement('div');
  el.className = 'notice';
  el.textContent = msg;
  document.getElementById('drop')?.after(el);
}

// ---------- My plan ----------
interface PlanItem { id: string; name: string; service?: Service; finding?: AccountFinding; tier: number; href: string }

function viewPlan() {
  setMeta('My report | Plan B');
  const r = loadResult();
  const plan = loadPlan();
  let tierFilter = 0;
  const items: PlanItem[] = [];
  const seen = new Set<string>();
  for (const f of r?.findings ?? []) {
    const id = f.service?.id ?? `_g:${f.name}`;
    seen.add(id);
    items.push({ id, name: f.name, service: f.service, finding: f, tier: f.tier, href: f.service ? u(`guide/${f.service.id}/`) : u(`account/?name=${encodeURIComponent(f.name)}`) });
  }
  for (const id of plan) {
    const s = SERVICE_BY_ID.get(id);
    if (s && !seen.has(id)) items.push({ id, name: s.name, service: s, tier: s.tier, href: u(`guide/${s.id}/`) });
  }
  items.sort((a, b) => a.tier - b.tier || (b.finding?.risk ?? 0) - (a.finding?.risk ?? 0));

  if (!items.length) {
    app.innerHTML = `<h1>My report</h1><div class="empty card">
      <img src="${u('icon.svg')}" alt="" width="56" height="56" style="border-radius:14px;margin-bottom:10px">
      <h3>See what you'd lose with your inbox</h3>
      <p class="muted">Tick the apps you use, or scan your email to find them. Your report shows which accounts could be gone for good, and the first link to break.</p>
      <div class="row" style="justify-content:center"><a class="btn primary" href="${u('pick/')}">Tick my apps</a><a class="btn" href="${u('scan/')}">Scan my email</a></div>
    </div>`;
    return;
  }

  const render = () => {
    const prog = new Map(items.map((it) => [it.id, progressOf(it.service?.id ?? `_g:${it.name}`, it.name)]));
    const doneCount = items.filter((it) => prog.get(it.id)!.complete).length;
    const counts = [1, 2, 3, 4].map((t) => items.filter((it) => it.tier === t).length);
    const list = items.filter((it) => !tierFilter || it.tier === tierFilter);
    const rep = buildReport(items.map((it): ReportItem => ({ id: it.id, name: it.name, service: it.service, viaSso: !!it.finding?.viaSso, tier: it.tier, href: it.href })));
    app.innerHTML = `
      <div class="head-row"><h1 style="margin:0">My report</h1><a class="btn ghost" href="${u('pick/')}">Edit apps</a></div>
      ${reportHtml(rep, u)}
      ${historyHtml(recordSnapshot(ctx), ctx)}
      <a class="card cta-card" href="${u('fix/')}" style="margin:0 0 8px"><span class="ico">${ICON.check}</span><span style="flex:1"><b>Turn this into a to-do list</b><br><span class="muted small">Fix it ranks every action, links the official settings page and keeps your ticks on this device.</span></span><span class="go">Fix it ›</span></a>
      <div class="row tools-row"><a class="btn" href="${u('kit/')}">Print my emergency kit</a><a class="btn" href="${u('vault/')}">Code vault</a><a class="btn" href="${u('independence/')}">Independent email</a><a class="btn" href="${u('toolkit/')}">Your toolkit</a></div>
      ${chainsHtml(chainsFor(rep, u))}
      <div class="head-row" style="margin-top:22px"><h2 style="margin:0">Fix it, riskiest first</h2>${seg()}</div>
      <div class="prog">
        <div class="pring" style="--p:${Math.round((100 * doneCount) / items.length)}">${doneCount}/${items.length}</div>
        <div><b>${doneCount === items.length ? 'Every account is moved.' : `${items.length - doneCount} accounts still depend on your inbox`}</b><br>
        <span class="muted small">Riskiest first. Open one and do its next step.</span></div>
      </div>
      ${(() => {
        const top = items.filter((it) => !prog.get(it.id)!.complete).slice(0, 5);
        return top.length ? `<h2>Start with these ${top.length}</h2><div class="list" style="margin-bottom:8px">${top.map((it, i) => `
          <a class="acct" href="${it.href}" style="text-decoration:none;color:inherit;grid-template-columns:24px 40px minmax(0,1fr) auto;align-items:center">
            <b class="muted">${i + 1}</b>${logoHex({ name: it.name, icon: it.service?.icon, color: it.service?.color ?? hashColor(it.name) })}
            <span><span class="name">${esc(it.name)}</span><span class="small muted" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Next: ${esc(prog.get(it.id)!.next)}</span></span>
            <span class="go">Go ›</span></a>`).join('')}</div>
          <a class="card cta-card" href="${u('fixes/')}" style="margin:0 0 8px"><span class="ico"><svg viewBox="0 0 24 24"><path d="M13 3L5 13h6l-1 8 8-10h-6z"/></svg></span><span style="flex:1"><b>Many of these share the same fix</b><br><span class="muted small">Quick fixes lets you do one fix once and tick it off across all of them.</span></span><span class="go">Open ›</span></a>
          <h2>Everything</h2>` : '';
      })()}
      <div class="seg-scroll">
        <button class="tab ${tierFilter === 0 ? 'on' : ''}" data-t="0">All ${items.length}</button>
        ${[1, 2, 3, 4].filter((t) => counts[t - 1]).map((t) => `<button class="tab ${tierFilter === t ? 'on' : ''}" data-t="${t}">${TIER_LABEL[t]} ${counts[t - 1]}</button>`).join('')}
      </div>
      <div class="list">${list.map((it) => planRow(it, prog.get(it.id)!)).join('') || '<p class="muted" style="padding:16px">Nothing in this group.</p>'}</div>
      ${r ? `<div class="menu-row">
        <a class="btn ghost" href="${u('')}">See them as a honeycomb</a>
        <button class="btn ghost" id="copycsv">Copy as CSV</button>
        <button class="btn ghost" id="csv">Download CSV</button>
        <button class="btn ghost" id="print">Print</button>
        <button class="btn ghost" id="clear" style="color:var(--t1)">Clear scan results</button>
      </div>
      ${(r.notes ?? []).map((n) => `<div class="notice">${esc(n)}</div>`).join('')}
      <p class="small muted" style="margin:8px 4px">${scanSources(r)}Scan: ${r.stats.scanned.toLocaleString()} messages read in ${(r.ms / 1000).toFixed(1)} s, ${(r.stats.skipped.spam + r.stats.skipped.trash + r.stats.skipped.promotions).toLocaleString()} spam, trash and promotions skipped. "Possible" means little evidence, so check it first.</p>` : ''}`;
    bindSeg(render);
    app.querySelectorAll<HTMLButtonElement>('.tab').forEach((b) => (b.onclick = () => { tierFilter = Number(b.dataset.t); render(); }));
    const sh = document.getElementById('share') as HTMLButtonElement | null;
    if (sh) sh.onclick = async () => {
      const res = await shareReport(rep, `${BRAND.product} by ${BRAND.name}`, BRAND.domain);
      sh.textContent = res === 'downloaded' ? 'Image saved' : res === 'failed' ? 'Could not make the image' : 'Shared';
    };
    if (r) {
      document.getElementById('csv')!.onclick = () => downloadCsv(r.findings);
      document.getElementById('copycsv')!.onclick = async (e) => {
        const b = e.currentTarget as HTMLButtonElement;
        try { await navigator.clipboard.writeText(toCsv(r.findings)); b.textContent = 'Copied'; } catch { b.textContent = 'Copy blocked'; }
      };
      document.getElementById('print')!.onclick = () => window.print();
      document.getElementById('clear')!.onclick = () => { clearResult(); route(); };
    }
  };
  render();
}

function scanSources(r: AuditResult): string {
  const st = r.stats;
  const parts: string[] = [];
  if (st.mailFiles) parts.push(`${st.mailFiles} mail file${st.mailFiles > 1 ? 's' : ''}`);
  if (st.savedRows) parts.push(`${st.savedRows.toLocaleString()} saved passwords (${st.savedUsed} sites kept)`);
  if (st.linkedApps) parts.push(`${st.linkedApps} linked apps`);
  return parts.length ? `Read ${parts.join(', ')}. ` : '';
}

function foundIn(f: AccountFinding): string {
  const src = f.sources ?? ['mail'];
  const parts: string[] = [];
  if (src.includes('mail') && f.messages) parts.push(`${f.messages} messages, ${fmtDate(f.firstSeen)} to ${fmtDate(f.lastSeen)}`);
  if (src.includes('passwords')) parts.push(f.signals.login ? 'a saved password that logs in with this email' : 'a saved password');
  if (src.includes('linked')) parts.push('your linked apps list');
  return parts.join('; ');
}

function planRow(it: PlanItem, p: ReturnType<typeof progressOf>) {
  const f = it.finding;
  const sigs = f ? (Object.entries(f.signals) as [Signal, number][]).filter(([s]) => s !== 'mail')
    .map(([s, n]) => `<span class="chip">${esc(SIGNAL_LABEL[s])} ×${n}</span>`).join('') : '';
  const pct = p.total ? Math.round((100 * p.done) / p.total) : 0;
  return `<div class="acct ${p.complete ? 'done' : ''}">
    ${logoHex({ name: it.name, icon: it.service?.icon, color: it.service?.color ?? hashColor(it.name) })}
    <div>
      <div class="name">${esc(it.name)}</div>
      <div class="sub"><span class="chip t${it.tier}" style="padding:1px 7px">${esc(TIER_LABEL[it.tier])}</span>${f?.viaSso ? '<span class="chip t1" style="padding:1px 7px">Mail sign-in</span>' : ''}${f ? `<span>${f.confidence}</span>` : '<span>Added by you</span>'}</div>
      <div class="planbar"><i style="width:${pct}%"></i></div>
      <div class="small muted" style="margin-top:4px">${p.complete ? 'Done. This login no longer depends on your inbox.' : `Next: ${esc(p.next)}`}</div>
    </div>
    <a class="go" href="${it.href}">${p.done ? 'Continue' : 'Start'} ›</a>
    ${f ? `<details><summary></summary>
      <div class="chips">${sigs}<span class="chip">${esc(foundIn(f))}</span>${f.domain ? `<span class="chip">${esc(f.domain)}</span>` : ''}${f.products.map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div>
      ${f.sampleSubjects.length ? `<ul class="subjects">${f.sampleSubjects.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
    </details>` : ''}
  </div>`;
}

function downloadCsv(findings: AccountFinding[]) {
  const blob = new Blob([toCsv(findings)], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'plan-b-accounts.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function toCsv(findings: AccountFinding[]): string {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Account', 'Domain', 'Risk group', 'Confidence', 'Signs in with mail account', 'Products seen', 'Found in', 'Messages', 'First seen', 'Last seen', 'Steps done', 'Guide']];
  for (const f of findings) {
    const p = progressOf(f.service?.id ?? `_g:${f.name}`, f.name);
    rows.push([f.name, f.domain, TIER_LABEL[f.tier], f.confidence, f.viaSso ? 'yes' : '', f.products.join('; '), (f.sources ?? ['mail']).join('; '), String(f.messages),
      f.firstSeen ? new Date(f.firstSeen).toISOString().slice(0, 10) : '', f.lastSeen ? new Date(f.lastSeen).toISOString().slice(0, 10) : '',
      `${p.done}/${p.total}`, f.service ? `https://${BRAND.domain}/guide/${f.service.id}/` : '']);
  }
  return rows.map((r) => r.map(q).join(',')).join('\n');
}

// ---------- Guide: clickable step tree ----------
function viewGuide(arg: string) {
  const [id, query = ''] = arg.split('?');
  const svc = SERVICE_BY_ID.get(id);
  const isAuth = id === 'authenticator';
  const name = isAuth ? 'Your authenticator codes' : svc?.name ?? new URLSearchParams(query).get('name') ?? 'this service';
  const key = isAuth ? 'authenticator' : svc?.id ?? `_g:${name}`;
  const real = GUIDE_BY_ID.get(isAuth ? 'authenticator' : svc?.id ?? '');
  setMeta(isAuth ? 'Back up your authenticator codes | Plan B' : `How to move ${name} off your email | Plan B`,
    isAuth ? 'Move your two-step codes out of an authenticator that syncs to your old email account, test them, and keep recovery codes offline.'
      : `Step-by-step: check how you sign in to ${name}, add a backup, move the login email, add a passkey, and optionally close the account.`);
  const guide = guideFor(key, name);
  const finding = loadResult()?.findings.find((f) => (svc ? f.service?.id === svc.id : f.name === name));
  const open = new Set<StageId>();
  const focus = new Map<StageId, number>();
  let firstRender = true;

  const render = () => {
    const stages = stagesOf(guide, mode);
    const ticked = loadSteps(key, mode);
    const isDone = (s: Stage) => s.steps.every((_, i) => ticked.has(stepId(s.id, i)));
    const current = stages.find((s) => s.id !== 'exit' && !isDone(s))?.id;
    if (firstRender && current) open.add(current);
    firstRender = false;
    const p = progressOf(key, name);
    const inPlan = svc ? loadPlan().has(svc.id) : false;

    app.innerHTML = `
      <a href="${u(isAuth ? 'fixes/' : '')}" class="back">‹ ${isAuth ? 'Quick fixes' : 'Services'}</a>
      ${isAuth ? `<p class="lede" style="margin:0 0 12px">If your codes sync to your old email account, losing it can lock you out of everything at once. Move them to an app with its own backup, test them, then keep recovery codes offline.</p>` : ''}
      <div class="svc-head">
        ${isAuth ? `<span class="mini-hex" style="width:56px;height:62px;background:var(--accent)"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="14" r="4"/><path d="M11 11l8-8M16 6l2 2M14 8l2 2"/></svg></span>` : logoHex({ name, icon: svc?.icon, color: svc?.color ?? hashColor(name), size: 56 })}
        <div>
          <h1>${isAuth ? 'Back up your authenticator codes' : esc(name)}</h1>
          <div class="row small muted" style="margin-top:4px">
            ${real ? `<span class="badge sample">${esc(guide.status)} guide</span><span>Checked ${esc(guide.lastChecked)}</span>` : '<span class="badge">General steps</span><span>A full guide is coming</span>'}
            ${svc ? `<span>· ${esc(TIER_LABEL[svc.tier])}</span>` : ''}
          </div>
        </div>
      </div>
      ${svc?.includes?.length ? `<div class="card" style="margin-bottom:12px;padding:14px 16px">
        <div class="small"><b>One login, ${svc.includes.length} products.</b> ${esc(svc.loginNote ?? 'These share the same account, so one move covers all of them.')}</div>
        <div class="covers">${svc.includes.map((x) => `<span class="chip${x.icon ? '' : ' plain'}">${x.icon ? logoHex({ name: x.name, icon: x.icon, size: 20 }) : ''}${esc(x.name)}</span>`).join('')}</div>
      </div>` : ''}
      ${finding ? `<div class="privacy" style="margin:0 0 12px">${ICON.check}<span>Found in your scan: ${esc(foundIn(finding))}${finding.products.length ? ` (including ${esc(finding.products.join(', '))})` : ''}${finding.viaSso ? '. You sign in to it with your mail account, so do this one soon' : ''}.</span></div>` : ''}
      ${svc && !isAuth ? recoveryCardHtml(svc.id, name, u) + secureCardHtml(ctx, svc.id, name, !!finding?.viaSso) : ''}
      <div class="head-row" style="margin-bottom:4px">
        ${seg()}
        ${svc ? `<label class="switch"><input type="checkbox" id="inplan" ${inPlan || finding ? 'checked' : ''} ${finding ? 'disabled' : ''}> In my plan</label>` : ''}
      </div>
      <div class="prog">
        <div class="pring" style="--p:${p.total ? Math.round((100 * p.done) / p.total) : 0}">${p.total ? Math.round((100 * p.done) / p.total) : 0}%</div>
        <div><b>${p.complete ? 'All required steps done' : `${p.done} of ${p.total} steps done`}</b><br>
        <span class="muted small">Already did some? Tap any step to tick it, and we'll point you to the next one.</span></div>
      </div>
      ${p.complete ? `<div class="card done-banner" style="margin-bottom:14px"><b>${isAuth ? 'Your codes no longer depend on your old inbox.' : `${esc(name)} no longer depends on your inbox.`}</b><br><span class="muted small">Exit is optional, for when you want to leave for good.</span></div>` : ''}
      <div class="tree">
        ${stages.map((s, i) => {
          const done = isDone(s);
          const cnt = s.steps.filter((_, j) => ticked.has(stepId(s.id, j))).length;
          const expanded = open.has(s.id);
          const cls = done ? 'complete' : s.id === current ? 'current' : '';
          return `<section class="level ${cls}">
            <div class="node">${done ? '✓' : i + 1}</div>
            <div class="lvl-card">
              <button class="lvl-head" data-toggle="${s.id}" aria-expanded="${expanded}">
                <span><h3>${esc(STAGE_META[s.id].title)}${s.id === current ? '<span class="here">You are here</span>' : ''}</h3>
                <span class="goal">${esc(STAGE_META[s.id].goal)}</span></span>
                <span class="count">${cnt}/${s.steps.length} ${expanded ? '▴' : '▾'}</span>
              </button>
              ${expanded ? `<div class="lvl-body">
                <div class="lvl-meta">About ${s.minutes} min · ${s.difficulty}</div>
                ${flowHtml(s, ticked, focus.get(s.id), name, stages[i + 1])}
                ${s.note ? `<div class="note">${esc(s.note)}</div>` : ''}
                <div class="lvl-foot">
                  <button class="linkbtn" data-all="${s.id}">${done ? 'Untick this level' : 'I did all of these'}</button>
                  ${s.source ? `<a class="small" href="${esc(s.source)}" target="_blank" rel="noopener">Official help ↗</a>` : ''}
                </div>
              </div>` : ''}
            </div>
          </section>`;
        }).join('')}
      </div>
      ${askAiHtml(isAuth ? 'authenticator app' : name, stages.filter((s) => s.id !== 'exit').flatMap((s) => s.steps), stages.find((s) => s.source)?.source)}
      <p class="small muted" style="margin:6px 4px">Menus change often. If a step doesn't match what you see, follow the official help link. Your ticks are saved on this device only.</p>`;

    bindSeg(() => { firstRender = true; open.clear(); render(); });
    document.getElementById('inplan')?.addEventListener('change', (e) => { setInPlan(svc!.id, (e.target as HTMLInputElement).checked); });
    app.querySelectorAll<HTMLButtonElement>('[data-toggle]').forEach((b) => (b.onclick = () => {
      const sid = b.dataset.toggle as StageId;
      if (open.has(sid)) open.delete(sid); else open.add(sid);
      render();
    }));
    const commit = (t: Set<string>) => {
      saveSteps(key, mode, t);
      if (svc && t.size) setInPlan(svc.id, true);
      const before = current;
      const after = stagesOf(guide, mode).find((s) => s.id !== 'exit' && !s.steps.every((_, i) => t.has(stepId(s.id, i))))?.id;
      if (before && after !== before) { open.delete(before); if (after) open.add(after); }
      render();
    };
    app.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) => (b.onclick = () => {
      const t = loadSteps(key, mode);
      const sid = b.dataset.step!;
      if (t.has(sid)) t.delete(sid); else t.add(sid);
      commit(t);
    }));
    app.querySelectorAll<HTMLButtonElement>('[data-flow]').forEach((b) => (b.onclick = () => {
      const [sid, idx, act] = b.dataset.flow!.split(':');
      const s = stages.find((x) => x.id === sid)!;
      const j = Number(idx);
      const t = loadSteps(key, mode);
      if (act === 'done') {
        t.add(stepId(s.id, j));
        const next = s.steps.findIndex((_, k) => k > j && !t.has(stepId(s.id, k)));
        const wrap = s.steps.findIndex((_, k) => !t.has(stepId(s.id, k)));
        focus.set(s.id as StageId, next >= 0 ? next : wrap);
        saveSteps(key, mode, t);
        if (svc) setInPlan(svc.id, true);
        render();
        document.querySelector('.gflow')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        return;
      }
      if (act === 'undo') { t.delete(stepId(s.id, j)); saveSteps(key, mode, t); }
      focus.set(s.id as StageId, act === 'skip' ? (j + 1) % s.steps.length : j);
      render();
    }));
    app.querySelectorAll<HTMLButtonElement>('[data-nextlevel]').forEach((b) => (b.onclick = () => {
      const sid = b.dataset.nextlevel as StageId;
      open.clear(); open.add(sid); render();
      document.querySelector('.level.current, .lvl-body')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }));
    app.querySelectorAll<HTMLButtonElement>('[data-all]').forEach((b) => (b.onclick = () => {
      const s = stages.find((x) => x.id === b.dataset.all)!;
      const t = loadSteps(key, mode);
      const all = s.steps.every((_, i) => t.has(stepId(s.id, i)));
      s.steps.forEach((_, i) => (all ? t.delete(stepId(s.id, i)) : t.add(stepId(s.id, i))));
      commit(t);
    }));
    const ai = app.querySelector<HTMLButtonElement>('[data-askai]');
    if (ai) ai.onclick = async () => {
      try { await navigator.clipboard.writeText(document.getElementById('askai-text')!.textContent ?? ''); ai.textContent = 'Copied ✓'; } catch { ai.textContent = 'Select and copy'; }
      setTimeout(() => (ai.textContent = 'Copy prompt'), 1800);
    };
    bindActionTicks(app, render);
  };
  render();
}

// ---------- Quick fixes: one fix, many services ----------
function planServices(): { svc: Service; viaSso: boolean }[] {
  const r = loadResult();
  const plan = loadPlan();
  const out = new Map<string, { svc: Service; viaSso: boolean }>();
  for (const f of r?.findings ?? []) if (f.service) out.set(f.service.id, { svc: f.service, viaSso: f.viaSso });
  for (const id of plan) { const svc = SERVICE_BY_ID.get(id); if (svc && !out.has(id)) out.set(id, { svc, viaSso: false }); }
  return [...out.values()].sort((a, b) => a.svc.tier - b.svc.tier || a.svc.rank - b.svc.rank);
}

function viewFixes() {
  setMeta('Quick fixes: do one fix across all your accounts | Plan B', 'Most accounts need the same few fixes. Learn each one once, then tick it off for every service: backups, replacing "Continue with Google", changing the login email, passkeys.');
  const open = new Set<string>(['setup']);
  const render = () => {
    let mine = planServices();
    const sample = mine.length === 0;
    if (sample) mine = SERVICES.filter((s) => s.tier <= 2).slice(0, 10).map((svc) => ({ svc, viaSso: false }));
    const auth = progressOf('authenticator', 'Authenticator', 'personal');
    app.innerHTML = `
      <h1>Quick fixes</h1>
      <p class="lede">Most accounts need the same few fixes. Learn each one once, then tick it off for every service you use. Each tick also counts in that service's own guide.</p>
      ${sample ? `<div class="privacy" style="margin:0 0 14px">${ICON.check}<span>Showing common services. <a href="${u('')}">Add yours</a> or <a href="${u('scan/')}">scan your email</a> to see your own list here.</span></div>` : ''}
      ${PATTERNS.map((pt, idx) => {
        const list = pt.stage ? mine.filter((m) => !pt.appliesTo || pt.appliesTo(m.svc, m.viaSso)) : [];
        const doneN = pt.stage ? list.filter((m) => stageDone(m.svc, pt.stage!)).length : auth.complete ? 1 : 0;
        const total = pt.stage ? list.length : 1;
        const expanded = open.has(pt.id);
        if (pt.stage && !list.length) return '';
        return `<section class="level ${doneN === total ? 'complete' : expanded ? 'current' : ''}">
          <div class="node">${doneN === total ? '✓' : idx + 1}</div>
          <div class="lvl-card">
            <button class="lvl-head" data-toggle="${pt.id}" aria-expanded="${expanded}">
              <span><h3>${esc(pt.title)}</h3><span class="goal">${esc(pt.why)}</span></span>
              <span class="count">${pt.stage ? `${doneN}/${total}` : ''} ${expanded ? '▴' : '▾'}</span>
            </button>
            ${expanded ? `<div class="lvl-body">
              <div class="lvl-meta">How to do it, once:</div>
              <ol style="margin:0 0 10px;padding-left:20px">${pt.steps.map((x) => `<li style="margin:4px 0">${esc(x)}</li>`).join('')}</ol>
              ${[...new Map(pt.steps.flatMap((x) => termsIn(x, 2)).map((t) => [t.id, t])).values()].slice(0, 3).map((t) => `<details class="explain"><summary>${esc(t.q)}</summary><p>${esc(t.a)}</p></details>`).join('')}
              ${pt.link ? `<a class="btn primary" href="${u(pt.link.href)}">${esc(pt.link.label)} ›</a>${auth.done ? `<span class="small muted" style="margin-left:8px">${auth.done}/${auth.total} steps done</span>` : ''}` : ''}
              ${pt.stage ? `<div class="lvl-meta" style="margin-top:6px">Then tick each service as you do it:</div>
                ${list.map((m) => {
                  const on = stageDone(m.svc, pt.stage!);
                  return `<div class="step-row"><button class="step ${on ? 'on' : ''}" data-fix="${pt.id}" data-svc="${m.svc.id}" aria-pressed="${on}"><span class="box">✓</span><span class="txt" style="display:flex;gap:8px;align-items:center">${logoHex({ name: m.svc.name, icon: m.svc.icon, color: m.svc.color, size: 24 })}${esc(m.svc.name)}</span></button><a class="small" href="${u(`guide/${m.svc.id}/`)}">Steps ›</a></div>`;
                }).join('')}` : ''}
            </div>` : ''}
          </div>
        </section>`;
      }).join('')}`;
    app.querySelectorAll<HTMLButtonElement>('[data-toggle]').forEach((b) => (b.onclick = () => {
      const id = b.dataset.toggle!;
      if (open.has(id)) open.delete(id); else open.add(id);
      render();
    }));
    app.querySelectorAll<HTMLButtonElement>('[data-fix]').forEach((b) => (b.onclick = () => {
      const pt = PATTERNS.find((x) => x.id === b.dataset.fix)!;
      const svc = SERVICE_BY_ID.get(b.dataset.svc!)!;
      const stage = stagesOf(guideFor(svc.id, svc.name), 'personal').find((x) => x.id === pt.stage)!;
      const t = loadSteps(svc.id, 'personal');
      const all = stage.steps.every((_, i) => t.has(stepId(stage.id, i)));
      stage.steps.forEach((_, i) => (all ? t.delete(stepId(stage.id, i)) : t.add(stepId(stage.id, i))));
      saveSteps(svc.id, 'personal', t);
      if (!all) setInPlan(svc.id, true);
      render();
    }));
  };
  render();
}

function stageDone(svc: Service, stage: StageId): boolean {
  const st = stagesOf(guideFor(svc.id, svc.name), 'personal').find((x) => x.id === stage);
  if (!st) return false;
  const t = loadSteps(svc.id, 'personal');
  return st.steps.every((_, i) => t.has(stepId(stage, i)));
}

// ---------- Guides index (plain list, also what search engines see) ----------
function viewIndex() {
  setMeta('All guides | Plan B', 'Step-by-step guides to move each account off your email: banks, payments, shopping, work tools, social apps and more.');
  const cats = [...new Set(SERVICES.map((s) => s.category))];
  app.innerHTML = `<h1>All guides</h1>
    <p class="lede">Every service, grouped by type. Guides marked Sample are hand-written; the rest use general steps for now.</p>
    ${cats.map((c) => `<h2>${esc(CATEGORY_LABEL[c])}</h2><div class="list">${SERVICES.filter((s) => s.category === c).sort((a, b) => a.rank - b.rank).map((s) => `
      <a class="acct" href="${u(`guide/${s.id}/`)}" style="text-decoration:none;color:inherit;align-items:center">
        ${logoHex({ name: s.name, icon: s.icon, color: s.color })}
        <span><span class="name">${esc(s.name)}</span><span class="small muted" style="display:block">${GUIDE_BY_ID.has(s.id) ? 'Sample guide' : 'General steps'}${s.includes?.length ? ` · ${s.includes.length} products, one login` : ''}</span></span>
        <span class="go">Open ›</span></a>`).join('')}</div>`).join('')}`;
}

// ---------- About ----------
function viewHow() {
  setMeta('About Plan B | Plan B', 'Why one email account is a single point of failure for your logins, how Plan B works, and how it keeps your data private.');
  app.innerHTML = `<div class="prose">
    <h1>About ${esc(BRAND.product)}</h1>
    <p class="lede">A backup plan for the day you lose access to your main email.</p>
    <div class="card"><h3>Why this matters</h3><p class="muted" style="margin:4px 0 0">Banks, shops, work tools and social apps send password resets and sign-in codes to your email. Some let you sign in with it directly. If that one account is locked, hacked or closed, every account behind it is at risk. ${esc(BRAND.product)} helps you add a second way in, move the login to an address you control, and lock it down.</p></div>
    <div class="card"><h3>The five levels</h3><ul>
      <li><b>Check:</b> how you sign in today.</li>
      <li><b>Back up:</b> add a second way in before changing anything.</li>
      <li><b>Detach:</b> move the login off your main inbox.</li>
      <li><b>Harden:</b> add a passkey and drop weak recovery.</li>
      <li><b>Exit (optional):</b> take your data and close the account.</li></ul></div>
    <div class="card"><h3>Start here</h3><ul>
      <li><a href="${u('fixes/')}">Quick fixes</a>: the few fixes most accounts need, done once.</li>
      <li><a href="${u('authenticator/')}">Back up your authenticator codes</a>, if they sync to your old email account.</li>
      <li><a href="${u('guides/')}">All guides</a>, listed by type.</li></ul></div>
    <div class="card"><h3>Privacy</h3><ul>
      <li>The email scan runs on your device. No server, no analytics.</li>
      <li>Scan results disappear when you close the tab. Your ticks and plan stay on this device only.</li></ul></div>
    <div class="card"><h3>Install it</h3>
      <p class="muted" style="margin:0">On a phone, use your browser's <b>Add to Home Screen</b>. On a computer, use the install icon in the address bar. It then opens like an app and works offline.</p></div>
    <p class="small muted">Service logos come from Simple Icons (CC0) and are trademarks of their owners, shown only to identify each service. Services without a logo there are shown with their initials.</p>
  </div>`;
}

// Offline support on the real site; hosts that block service workers just skip it.
if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window) {
  navigator.serviceWorker.register(u('sw.js'), { scope: BASE }).catch(() => {});
}

// ---------- Pick: tick the apps you use, then see the report ----------
function viewPick() {
  setMeta('Tick the apps you use | Plan B', 'Tick the apps you use and see which ones would be lost with your email, and which have no way back.');
  const plan = loadPlan();
  let query = '';
  const render = () => {
    const q = query.trim().toLowerCase();
    const reg = loadRegion();
    const list = SERVICES.slice().sort((a, b) => regionOrder(a, reg) - regionOrder(b, reg)).filter((s) => (q ? s.name.toLowerCase().includes(q) || (s.includes ?? []).some((p) => p.name.toLowerCase().includes(q)) : plan.has(s.id) || inRegion(s, reg)));
    app.innerHTML = `
      <h1>Which of these do you use?</h1>
      <p class="lede">Tick every app you sign in to with your email. Nothing leaves this device.</p>
      <div style="margin:-4px 0 10px">${regionPickerHtml(reg, esc)}</div>
      <input class="search" id="q" type="search" placeholder="Search, for example Prime Video" value="${esc(query)}" autocomplete="off" aria-label="Search services">
      <div class="pick">${list.map((s) => `<button class="pk ${plan.has(s.id) ? 'on' : ''}" data-id="${s.id}" aria-pressed="${plan.has(s.id)}">${logoHex({ name: s.name, icon: s.icon, color: s.color, size: 34 })}<span>${esc(s.name)}</span><i>✓</i></button>`).join('')}</div>
      <div class="pick-bar"><span><b id="pc">${plan.size}</b> ticked</span><a class="btn primary" href="${u('plan/')}">See my report ›</a></div>`;
    app.querySelectorAll<HTMLButtonElement>('.pk').forEach((b) => (b.onclick = () => {
      const id = b.dataset.id!;
      const on = !plan.has(id);
      if (on) plan.add(id); else plan.delete(id);
      setInPlan(id, on);
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
      document.getElementById('pc')!.textContent = String(plan.size);
    }));
    const qi = document.getElementById('q') as HTMLInputElement;
    bindRegionPicker(app, render);
    qi.oninput = () => { query = qi.value; const pos = qi.selectionStart; render(); const n = document.getElementById('q') as HTMLInputElement; n.focus(); n.setSelectionRange(pos, pos); };
  };
  render();
}

// ---------- Locked out right now ----------
function viewLockedOut() { viewLockedOutPage(app, u, setMeta); }

route();
{ const rb = checkReminder(u); if (rb) app.insertAdjacentHTML('afterbegin', rb); }
