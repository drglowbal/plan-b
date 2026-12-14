// "Locked out right now?": pick the account, then three tabs.
// Steps: the official route, one card at a time.
// Message to support: copy-ready emails, filled from a few answers.
// Ask your AI: a prompt you can paste into any assistant.
// Nothing typed here is saved or sent anywhere.
import { SERVICE_BY_ID } from '../data/services';
import { RECOVERY, INBOX_RECOVERY, waysBack } from '../data/recovery';
import { esc, logoHex } from './util';
import { loadRegion, regionOrder, inRegion } from '../data/region';

type Tab = 'steps' | 'case' | 'message' | 'ai';
interface Pick { id: string; name: string; url: string; ready: string[]; how: string[]; limit?: string; sources: { label: string; url: string }[]; icon?: string; color?: string; score?: number; local?: boolean }

const REASONS: Record<string, string> = {
  email: "I can't get into the email address on the account any more",
  hacked: 'Someone else changed my password or email',
  phone: 'I lost my phone, so I have no two-step codes',
  forgot: 'I forgot my password and the reset email never arrives',
  disabled: 'The account was suspended or disabled',
};
const HAVES: Record<string, string> = {
  device: 'A phone or computer that is still signed in',
  phone: 'The phone number on the account',
  codes: 'Recovery codes or a recovery key',
  id: 'A government ID with my name',
  receipts: 'Receipts, order numbers or card details from purchases',
  oldpass: 'An old password I used on it',
};


// General advice, true across the services we checked. Each service's own list
// of what to have ready (from its help pages) is shown first.
const EVIDENCE = [
  ['The device you usually use', 'Recovery works best from a phone or laptop that has signed in before, on your usual Wi-Fi. Services treat a familiar device as strong proof.'],
  ['Old passwords', "Even a password from years ago helps. Many forms ask for the last one you remember, so jot down any you can recall."],
  ['Payment proof', 'The last 4 digits of a card you paid with, an order number, or a receipt email. Screenshot them from your bank app if the inbox is gone.'],
  ['Sign-up details', 'Roughly when you opened the account, the name and birthday on it, and any old phone numbers or addresses you used.'],
  ['A government ID', 'Some services ask for a photo of ID or a video selfie. Only upload it on the official site, never by email or chat to someone who contacted you.'],
  ['Screenshots of what happened', 'Security alert emails, texts with codes you didn\'t ask for, or the error you see. Save them with dates.'],
];
const MISTAKES = [
  ['Starting over and over', "Each new recovery request can restart a waiting period. Submit once, carefully, then wait the time the service gives you."],
  ['Switching devices or using a VPN', 'A new phone, a friend\'s laptop or a VPN looks like a stranger. Stick to the device and place you normally use.'],
  ['Guessing wildly', "Answer as well as you can, but don't spray guesses. Leave a field blank or say you don't remember rather than invent details."],
  ['Replying to "support" that finds you', 'Real support never messages you first on social media or WhatsApp, and never asks for a fee. Anyone who does is a scammer.'],
  ['Making a new account on the same email', 'It can confuse matters and, on some services, make the old account harder to reclaim. Wait until recovery is settled.'],
];
const WAITING = [
  ['Change shared passwords', 'If this password is used anywhere else, change it there now, starting with your bank and your email.'],
  ['Check what resets through it', 'Accounts that send their reset link to this account are at risk too. Your Plan B report lists them.'],
  ['Tell your bank if cards are saved', 'If someone else got in, ask your bank to watch for or block payments to this service.'],
  ['Warn your contacts', 'If it was hacked, tell friends and family not to trust messages from it, especially requests for money or codes.'],
  ['Keep a simple log', 'Write down the date of each attempt, any case or ticket number, and what they asked for. It makes follow-ups and appeals much easier.'],
];

const INBOX_ICON = `<span class="mini-hex" style="width:40px;height:44px;background:var(--accent)"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2"><rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/></svg></span>`;

function picks(): Pick[] {
  const reg = loadRegion();
  const inbox: Pick = { id: 'inbox', name: INBOX_RECOVERY.name, url: INBOX_RECOVERY.recoverUrl, ready: INBOX_RECOVERY.ready, how: INBOX_RECOVERY.tips, limit: INBOX_RECOVERY.limit, sources: INBOX_RECOVERY.sources };
  const rest = Object.keys(RECOVERY)
    .sort((a, b) => regionOrder(SERVICE_BY_ID.get(a) ?? { rank: 99 }, reg) - regionOrder(SERVICE_BY_ID.get(b) ?? { rank: 99 }, reg))
    .map((id) => {
      const s = SERVICE_BY_ID.get(id)!;
      const r = RECOVERY[id];
      return { id, name: s.name, url: r.recoverUrl, ready: r.ready ?? [], how: r.how, limit: r.limit, sources: r.sources, icon: s.icon, color: s.color, score: waysBack(r), local: inRegion(s, reg) };
    });
  return [inbox, ...rest];
}

const logoOf = (p: Pick, size = 40) => (p.id === 'inbox' ? INBOX_ICON : logoHex({ name: p.name, icon: p.icon, color: p.color, size }));

export function messages(p: Pick, f: { name: string; email: string; reason: string; haves: string[]; since: string }) {
  const who = f.name.trim() || '[your full name]';
  const addr = f.email.trim() || '[the email address on the account]';
  const since = f.since.trim() || '[roughly when you last signed in, and on which device]';
  const reason = REASONS[f.reason] ?? REASONS.email;
  const have = f.haves.length ? f.haves.map((h) => `- ${HAVES[h]}`).join('\n') : '- [anything that proves the account is yours: old receipts, the phone number on it, an ID]';
  const svc = p.id === 'inbox' ? 'my email provider' : p.name;
  return [
    { id: 'help', title: 'Ask support to help you recover the account', when: 'Use this first, through the contact form on the official help page.',
      subject: `Can't sign in to my ${svc} account: please help me recover it`,
      body: `Hello ${svc} support,

${reason}, and I can't sign in to my account.

The account is: ${addr}
I last signed in: ${since}

To show it's my account, I can provide:
${have}

Please tell me what you need from me to verify my identity, and which official page I should use. I haven't shared my password or codes with anyone, and I'll only use your official recovery process.

Thank you,
${who}` },
    { id: 'hacked', title: 'Report that someone took over your account', when: 'Use this if your password, email or phone was changed by someone else.',
      subject: `My ${svc} account was taken over: please lock it and help me recover it`,
      body: `Hello ${svc} support,

I believe someone else has taken over my account. My sign-in details were changed without my permission and I can no longer sign in.

The account is: ${addr}
I last signed in myself: ${since}

Please:
1. Stop any changes to the email, phone or password on the account until I'm verified.
2. Tell me how to prove the account is mine.
3. Let me know if any payments, messages or posts were made from it.

I can provide:
${have}

Thank you,
${who}` },
    { id: 'appeal', title: 'Appeal a suspended or disabled account', when: 'Use this on the appeal or review form if the account was locked by the service itself.',
      subject: `Appeal: please review the suspension of my ${svc} account`,
      body: `Hello ${svc} team,

My account (${addr}) has been suspended or disabled, and I'd like to ask for a review.

I believe this is a mistake. As far as I know I haven't broken your rules. [If you think something triggered it, such as a login from a new country or a payment problem, say so briefly here.]

I'm the owner of the account and I can confirm it with:
${have}

I'm happy to complete an ID check or answer any questions. Please let me know what you need, or how long a review usually takes.

Thank you for looking into this,
${who}` },
    { id: 'followup', title: 'Follow up when nobody replies', when: 'Send after 3 to 5 working days, as a reply to your first message so it stays in one thread.',
      subject: `Follow-up: account recovery for ${addr}`,
      body: `Hello again,

I wrote on [date of your first message] about recovering my ${svc} account (${addr}). My reference number is [case or ticket number, if you got one].

I still can't sign in. Could you let me know where my request stands and whether you need anything else from me? I'm ready to complete an ID check.

Thank you,
${who}` },
  ];
}

export function aiPrompt(p: Pick, f: { reason: string; haves: string[] }) {
  const svc = p.id === 'inbox' ? 'my email account' : `my ${p.name} account`;
  const reason = REASONS[f.reason] ?? REASONS.email;
  const have = f.haves.length ? f.haves.map((h) => HAVES[h].toLowerCase()).join('; ') : 'not sure yet';
  const pages = [p.url, ...p.sources.map((s) => s.url)].filter((x, i, a) => a.indexOf(x) === i);
  return `I'm locked out of ${svc} and I'd like a calm, step-by-step plan to get back in.

My situation: ${reason}.
What I still have: ${have}.

Please use only the official help pages. Start here:
${pages.map((x) => `- ${x}`).join('\n')}

What I'd like you to do:
1. Tell me which official recovery route fits my situation, and why.
2. List exactly what I should have ready before I start.
3. Walk me through it one step at a time. Wait for me to say "done" before the next step.
4. If the official route fails, tell me how to reach real support at this company, and what to write.
5. Tell me how long each step usually takes, so I know when to wait and when to try again.

Ground rules:
- Never suggest paid "account recovery" services or people who contact me first. They are scams.
- Never ask me for my password, codes or ID. I'll only enter those on the official site.
- If the official pages don't say something, tell me you're not sure instead of guessing.`;
}

export function viewLockedOut(app: HTMLElement, u: (p: string) => string, setMeta: (t: string, d?: string) => void) {
  setMeta('Locked out of your account? Real recovery paths | Plan B', 'Locked out of your email, Apple, Microsoft, Amazon, Facebook, Instagram or another account? The official recovery page for each, what to have ready, a message to support you can copy, and a prompt for your AI assistant.');
  const all = picks();
  const hash = location.hash.slice(1);
  let sel: Pick | null = all.find((p) => p.id === hash) ?? null;
  let tab: Tab = 'steps';
  let query = '';
  const form = { name: '', email: '', reason: 'email', since: '', haves: [] as string[] };
  const ready = new Set<number>();

  const tile = (p: Pick) => `<button class="lo-tile ${sel?.id === p.id ? 'on' : ''} ${p.id === 'inbox' ? 'first' : ''}" data-pick="${p.id}" data-name="${esc(p.name.toLowerCase())}" data-local="${p.local === false ? '0' : '1'}">
      ${logoOf(p, 34)}<span>${esc(p.id === 'inbox' ? 'My email' : p.name)}</span>${p.id === 'inbox' ? '<em>Start here</em>' : ''}</button>`;

  const stepsTab = (p: Pick) => `
    <ol class="lo-flow">
      <li><div class="lo-n">1</div><div><b>Go to the official recovery page</b>
        <p>Use a phone or computer you've signed in from before, on your usual Wi-Fi. It helps the service recognise you.</p>
        <a class="btn primary" href="${esc(p.url)}" target="_blank" rel="noopener">Open ${esc(p.id === 'inbox' ? 'account recovery' : `${p.name} recovery`)} ↗</a></div></li>
      ${p.ready.length ? `<li><div class="lo-n">2</div><div><b>Gather what you'll need</b><p>Tick what you have. Even one of these makes recovery much easier.</p>
        <div class="lo-ready">${p.ready.map((r, i) => `<button class="lo-chip ${ready.has(i) ? 'on' : ''}" data-ready="${i}" aria-pressed="${ready.has(i)}"><span class="box">✓</span>${esc(r)}</button>`).join('')}</div></div></li>` : ''}
      <li><div class="lo-n">${p.ready.length ? 3 : 2}</div><div><b>What can get you back in</b>
        <ul class="lo-how">${p.how.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        ${p.limit ? `<p class="lo-limit"><b>Good to know:</b> ${esc(p.limit)}</p>` : ''}</div></li>
      <li><div class="lo-n">${p.ready.length ? 4 : 3}</div><div><b>Still stuck? Ask a person</b>
        <p>Write to support with the ready-made message, or let your AI assistant guide you through the official pages.</p>
        <div class="row"><button class="btn" data-tab="case">Build your case</button><button class="btn" data-tab="message">Message to support</button><button class="btn" data-tab="ai">Ask your AI</button></div></div></li>
    </ol>
    <p class="lo-scam">🛡️ Never pay a "recovery service", and never share codes with anyone who contacts you. Real recovery only happens on the official page.</p>
    <p class="small muted">From ${p.sources.map((s) => `<a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.label)}</a>`).join(', ')}.</p>`;


  const caseTab = (p: Pick) => `
    <p class="lo-intro">Services get you back in when they're sure it's you. These make your case stronger.</p>
    <h3 class="lo-h">What to gather</h3>
    ${p.ready.length ? `<div class="lo-official"><b>${esc(p.id === 'inbox' ? 'Your email provider' : p.name)} asks for</b><ul>${p.ready.map((r) => `<li>${esc(r)}</li>`).join('')}</ul><span class="small muted">From its official help pages.</span></div>` : ''}
    <div class="lo-cards">${EVIDENCE.map(([t, d]) => `<div class="lo-card"><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join('')}</div>
    <h3 class="lo-h">Mistakes that hurt your chances</h3>
    <div class="lo-cards">${MISTAKES.map(([t, d]) => `<div class="lo-card bad"><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join('')}</div>
    <h3 class="lo-h">Protect yourself while you wait</h3>
    <div class="lo-cards">${WAITING.map(([t, d]) => `<div class="lo-card good"><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join('')}</div>
    <div class="row" style="margin-top:12px"><button class="btn primary" data-tab="message">Write to support</button><button class="btn" data-tab="ai">Ask your AI</button></div>
    <p class="small muted">General advice, gathered from the recovery help of the services listed here. The service's own pages always win.</p>`;

  const formHtml = (withPersonal: boolean) => `
    <div class="lo-form">
      <label>What happened?<select id="lo-reason">${Object.entries(REASONS).map(([k, v]) => `<option value="${k}" ${form.reason === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
      ${withPersonal ? `<div class="lo-two"><label>Your name<input id="lo-name" value="${esc(form.name)}" autocomplete="off" placeholder="As on the account"></label>
      <label>Email on the account<input id="lo-email" value="${esc(form.email)}" autocomplete="off" placeholder="you@example.com"></label></div>
      <label>When did you last sign in?<input id="lo-since" value="${esc(form.since)}" autocomplete="off" placeholder="e.g. last Tuesday, on my iPhone"></label>` : ''}
      <fieldset><legend>What do you still have?</legend><div class="lo-ready">${Object.entries(HAVES).map(([k, v]) => `<button class="lo-chip ${form.haves.includes(k) ? 'on' : ''}" data-have="${k}" aria-pressed="${form.haves.includes(k)}"><span class="box">✓</span>${esc(v)}</button>`).join('')}</div></fieldset>
      <p class="small muted">🔒 What you type stays on this page. It isn't saved or sent anywhere.</p>
    </div>`;

  const messageTab = (p: Pick) => `
    <p class="lo-intro">Answer a few questions and we'll fill in the message. Then copy it into the support form or email${p.id === 'inbox' ? '' : ` on ${esc(p.name)}'s help page`}.</p>
    ${formHtml(true)}
    ${messages(p, form).map((m, i) => `<details class="lo-msg" ${i === 0 ? 'open' : ''}><summary><b>${esc(m.title)}</b><span class="small muted">${esc(m.when)}</span></summary>
      <div class="lo-subj"><span class="small muted">Subject</span><span class="lo-subj-t">${esc(m.subject)}</span><button class="btn ghost sm" data-copytext="s${i}">Copy</button></div>
      <pre class="lo-body" id="lo-s${i}" hidden>${esc(m.subject)}</pre>
      <pre class="lo-body" id="lo-b${i}">${esc(m.body)}</pre>
      <button class="btn" data-copytext="b${i}">Copy message</button></details>`).join('')}
    <p class="small muted">Fill in anything in [brackets] before you send. Never include passwords or codes in a message.</p>`;

  const aiTab = (p: Pick) => `
    <p class="lo-intro">Paste this into the AI assistant you already use. It tells the assistant where to look and to take you through it one step at a time.</p>
    ${formHtml(false)}
    <pre class="lo-body lo-ai" id="lo-ai">${esc(aiPrompt(p, form))}</pre>
    <button class="btn primary" data-copytext="ai">Copy prompt</button>
    <p class="small muted">The prompt has no personal details in it, and that's on purpose. Don't paste passwords, codes or ID photos into any AI chat.</p>`;

  const panel = (p: Pick) => `
    <section class="lo-panel card" id="lo-panel">
      <div class="lo-head">${logoOf(p, 44)}<div><h2>${esc(p.name)}</h2>${p.score !== undefined ? `<span class="rscore s${p.score}">${p.score} of 3 ways back</span>` : '<span class="small muted">Get this back first. Most other resets go here.</span>'}</div></div>
      <div class="lo-tabs" role="tablist">
        ${(['steps', 'case', 'message', 'ai'] as Tab[]).map((t) => `<button role="tab" class="${tab === t ? 'on' : ''}" data-tab="${t}" aria-selected="${tab === t}">${{ steps: 'Steps', case: 'Your case', message: 'Write to support', ai: 'Ask AI' }[t]}</button>`).join('')}
      </div>
      <div class="lo-tabbody">${tab === 'steps' ? stepsTab(p) : tab === 'case' ? caseTab(p) : tab === 'message' ? messageTab(p) : aiTab(p)}</div>
    </section>`;

  const render = (scroll = false) => {
    app.innerHTML = `
      <h1>Locked out right now?</h1>
      <p class="lede">Take a breath. Start with your email account, because most other accounts send their reset link there. Then pick each account you need back.</p>
      <ol class="lo-road"><li class="${sel?.id === 'inbox' ? 'cur' : ''}"><b>1</b>Get your email back</li><li class="${sel && sel.id !== 'inbox' ? 'cur' : ''}"><b>2</b>Then each account</li><li><b>3</b><a href="${u('pick/')}">Make sure it can't happen again</a></li></ol>
      <div class="lo-search"><input id="lo-q" type="search" placeholder="Find an account, e.g. Instagram" value="${esc(query)}" aria-label="Find an account"></div>
      <div class="lo-grid ${sel ? 'compact' : ''}">${all.map(tile).join('')}</div>
      ${sel ? panel(sel) : '<p class="muted small" style="text-align:center;margin:18px 0">Tap an account above to see how to get it back.</p>'}
      <p class="small muted">Not listed? Search the service's help pages for "account recovery" or "can't access email", or use the "Ask your AI" tab on any account above and change the name. Once you're back in, <a href="${u('pick/')}">build your report</a> so it doesn't happen again.</p>`;
    bind();
    if (sel) app.querySelector('.lo-tile.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    if (scroll) document.getElementById('lo-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const filter = () => app.querySelectorAll<HTMLElement>('.lo-tile').forEach((t) => {
    t.hidden = query ? !t.dataset.name!.includes(query.toLowerCase()) : t.dataset.local === '0' && !t.classList.contains('on');
  });
  const copy = async (b: HTMLButtonElement, text: string) => {
    try { await navigator.clipboard.writeText(text); b.textContent = 'Copied ✓'; } catch { b.textContent = 'Select and copy'; }
    setTimeout(() => (b.textContent = b.dataset.copytext === 'ai' ? 'Copy prompt' : b.dataset.copytext!.startsWith('b') ? 'Copy message' : 'Copy'), 1800);
  };
  const refreshText = () => {
    if (!sel) return;
    if (tab === 'message') messages(sel, form).forEach((m, i) => {
      const b = document.getElementById(`lo-b${i}`); if (b) b.textContent = m.body;
      const s = document.getElementById(`lo-s${i}`); if (s) s.textContent = m.subject;
    });
    if (tab === 'ai') { const a = document.getElementById('lo-ai'); if (a) a.textContent = aiPrompt(sel, form); }
  };

  function bind() {
    filter();
    const q = document.getElementById('lo-q') as HTMLInputElement;
    q.oninput = () => { query = q.value; filter(); };
    app.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) => (b.onclick = () => {
      sel = all.find((p) => p.id === b.dataset.pick)!; tab = 'steps'; ready.clear();
      history.replaceState(null, '', `#${sel.id}`);
      render(true);
    }));
    app.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab as Tab; render(); document.getElementById('lo-panel')?.scrollIntoView({ block: 'start' }); }));
    app.querySelectorAll<HTMLButtonElement>('[data-ready]').forEach((b) => (b.onclick = () => {
      const i = Number(b.dataset.ready); if (ready.has(i)) ready.delete(i); else ready.add(i);
      b.classList.toggle('on'); b.setAttribute('aria-pressed', String(ready.has(i)));
    }));
    app.querySelectorAll<HTMLButtonElement>('[data-have]').forEach((b) => (b.onclick = () => {
      const k = b.dataset.have!; form.haves = form.haves.includes(k) ? form.haves.filter((x) => x !== k) : [...form.haves, k];
      b.classList.toggle('on'); b.setAttribute('aria-pressed', String(form.haves.includes(k))); refreshText();
    }));
    const bindInput = (id: string, k: 'name' | 'email' | 'since' | 'reason') => {
      const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
      if (el) el.oninput = () => { form[k] = el.value; refreshText(); };
    };
    bindInput('lo-name', 'name'); bindInput('lo-email', 'email'); bindInput('lo-since', 'since'); bindInput('lo-reason', 'reason');
    app.querySelectorAll<HTMLButtonElement>('[data-copytext]').forEach((b) => (b.onclick = () => copy(b, document.getElementById(`lo-${b.dataset.copytext}`)?.textContent ?? '')));
  }

  render(!!sel);
}
