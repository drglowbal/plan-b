// Static HTML for every public page, written into dist/ by scripts/prerender.mjs.
// Search engines and AI crawlers read this; the app replaces it when JavaScript runs.
import { BRAND } from '../config';
import { SERVICES, SERVICE_BY_ID, TIER_LABEL, CATEGORY_LABEL } from '../data/services';
import { GUIDES, GUIDE_BY_ID, STAGE_META, type Guide, type Stage } from '../data/guides';
import { PATTERNS } from '../data/patterns';
import { RECOVERY, INBOX_RECOVERY, waysBack } from '../data/recovery';
import { termsIn, TERMS } from '../data/explain';

export interface StaticPage {
  path: string;            // '' for home, 'guide/amazon/' etc.
  title: string;
  description: string;
  body: string;            // HTML placed inside <main id="app">
  jsonld: object[];
  lastmod: string;
  priority: number;
}

const SITE = `https://${BRAND.domain}/`;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const today = new Date().toISOString().slice(0, 10);

const ORG = { '@type': 'Organization', name: BRAND.name, url: `https://${BRAND.domain.replace(/^plan-b\./, '')}/` };
const crumbs = (items: [string, string][]) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })),
});

function genericStages(name: string): Stage[] {
  return [
    { id: 'check', minutes: 2, difficulty: 'Easy', steps: [`Sign in to ${name} and open the account or security settings.`, 'Note the login email, and whether you use a password or a "Continue with" button.'] },
    { id: 'backup', minutes: 5, difficulty: 'Easy', steps: ['Set a password if you only sign in with your mail account.', 'Turn on two-step sign-in with an authenticator app and save the recovery codes.'] },
    { id: 'detach', minutes: 5, difficulty: 'Easy', steps: ['Change the login email to an address you control and confirm it.', 'Disconnect the "Continue with" sign-in once a password or passkey works.'] },
    { id: 'harden', minutes: 3, difficulty: 'Easy', steps: ['Add a passkey if offered.', 'Remove SMS as the only second step where you can.'] },
    { id: 'exit', minutes: 10, difficulty: 'Medium', steps: ['Download your data if there is an export.', 'Delete the account if you no longer use it.'] },
  ];
}

const stagesHtml = (stages: Stage[]) => stages.map((s, i) => `
  <section><h3>${i + 1}. ${esc(STAGE_META[s.id].title)}: ${esc(STAGE_META[s.id].goal)}</h3>
  <p>About ${s.minutes} minutes · ${s.difficulty}${s.source ? ` · <a href="${esc(s.source)}" rel="noopener">Official help</a>` : ''}</p>
  <ol>${s.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>${s.note ? `<p><em>${esc(s.note)}</em></p>` : ''}</section>`).join('');

const howTo = (name: string, url: string, desc: string, stages: Stage[]) => ({
  '@context': 'https://schema.org', '@type': 'HowTo', name, description: desc, url,
  totalTime: `PT${stages.filter((s) => s.id !== 'exit').reduce((n, s) => n + s.minutes, 0)}M`,
  step: stages.map((s, i) => ({
    '@type': 'HowToSection', position: i + 1, name: STAGE_META[s.id].title,
    itemListElement: s.steps.map((t, j) => ({ '@type': 'HowToStep', position: j + 1, text: t, ...(s.source ? { url: s.source } : {}) })),
  })),
  publisher: ORG,
});

const nav = `<nav aria-label="Site"><a href="{ROOT}">Services</a> · <a href="{ROOT}guides/">All guides</a> · <a href="{ROOT}fixes/">Quick fixes</a> · <a href="{ROOT}authenticator/">Authenticator backup</a> · <a href="{ROOT}scan/">Scan your email</a> · <a href="{ROOT}locked-out/">Locked out?</a> · <a href="{ROOT}fix/">Fix it</a> · <a href="{ROOT}kit/">Emergency kit</a> · <a href="{ROOT}toolkit/">Toolkit</a> · <a href="{ROOT}independence/">Independent email</a> · <a href="{ROOT}about/">About</a></nav>`;

export function buildPages(): StaticPage[] {
  const pages: StaticPage[] = [];
  const allLinks = SERVICES.slice().sort((a, b) => a.rank - b.rank)
    .map((s) => `<li><a href="{ROOT}guide/${s.id}/">${esc(s.name)}</a></li>`).join('');

  pages.push({
    path: '', priority: 1, lastmod: today,
    title: 'Plan B: what would you lose if your email locked you out?',
    description: 'See which of your accounts depend on your Gmail, which have no way back without it, and the hidden chains that link them. Private, in your browser, with step-by-step fixes.',
    body: `<h1>What would you lose if your email locked you out tomorrow?</h1>
      <p>Your inbox resets the passwords for your bank, your phone backups and your work tools. Some services say they cannot help you at all without it. Plan B builds a private lockout report from the apps you use or a scan of your mail, shows which accounts could be gone for good, and gives step-by-step guides to add a way back.</p>
      ${nav}<h2>Guides</h2><ul>${allLinks}</ul>`,
    jsonld: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Plan B', url: SITE, description: 'Guides to move your online accounts off a single email account.', publisher: ORG }],
  });

  const cats = [...new Set(SERVICES.map((s) => s.category))];
  pages.push({
    path: 'guides/', priority: 0.9, lastmod: today,
    title: 'All guides | Plan B',
    description: 'Step-by-step guides to move each account off your email: banks, payments, shopping, work tools, social apps and more.',
    body: `<h1>All guides</h1>${nav}${cats.map((c) => `<h2>${esc(CATEGORY_LABEL[c])}</h2><ul>${SERVICES.filter((s) => s.category === c)
      .map((s) => `<li><a href="{ROOT}guide/${s.id}/">${esc(s.name)}</a>${s.includes?.length ? `: ${esc(s.includes.map((p) => p.name).join(', '))}` : ''}</li>`).join('')}</ul>`).join('')}`,
    jsonld: [crumbs([['Plan B', ''], ['All guides', 'guides/']]), {
      '@context': 'https://schema.org', '@type': 'ItemList',
      itemListElement: SERVICES.map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}guide/${s.id}/`, name: s.name })),
    }],
  });

  for (const s of SERVICES) {
    const g: Guide | undefined = GUIDE_BY_ID.get(s.id);
    const personal = g?.personal ?? genericStages(s.name);
    const business = g?.business;
    const path = `guide/${s.id}/`;
    const products = s.includes?.map((p) => p.name) ?? [];
    const desc = `How to move ${s.name} off your Gmail or other email: check how you sign in, add a backup, change the login email, add a passkey${products.length ? `. Covers ${products.slice(0, 4).join(', ')}` : ''}.`;
    const related = SERVICES.filter((x) => x.category === s.category && x.id !== s.id).slice(0, 8);
    pages.push({
      path, priority: g ? 0.8 : 0.6, lastmod: g?.lastChecked || today,
      title: `How to move ${s.name} off your email | Plan B`,
      description: desc.slice(0, 300),
      body: `<p><a href="{ROOT}guides/">All guides</a> › ${esc(s.name)}</p>
        <h1>How to move ${esc(s.name)} off your email</h1>
        <p>${esc(TIER_LABEL[s.tier])} · ${g ? `Sample guide, checked ${esc(g.lastChecked)}` : 'General steps'}${s.settingsUrl ? ` · <a href="${esc(s.settingsUrl)}" rel="noopener">${esc(s.name)} account settings</a>` : ''}</p>
        ${s.loginNote ? `<p>${esc(s.loginNote)}</p>` : products.length ? `<p>One login covers: ${esc(products.join(', '))}.</p>` : ''}
        ${RECOVERY[s.id] ? (() => { const r = RECOVERY[s.id]; const f = (x: string) => (x === 'yes' ? 'Yes' : x === 'no' ? 'No' : 'Not confirmed'); return `<h2>If you lose your email</h2>
        <ul><li>Phone or trusted device: ${f(r.phone)}</li><li>Recovery codes or key: ${f(r.codes)}</li><li>ID check or support review: ${f(r.human)}</li></ul>
        ${r.how.length ? `<p>${esc(r.how.join(' '))}</p>` : ''}${r.limit ? `<p><strong>Limit:</strong> ${esc(r.limit)}</p>` : ''}
        <p>Sources: ${r.sources.map((x) => `<a href="${esc(x.url)}" rel="noopener">${esc(x.label)}</a>`).join(', ')}. <a href="{ROOT}locked-out/">Locked out now?</a></p>`; })() : ''}
        <h2>Personal account</h2>${stagesHtml(personal)}
        ${(() => { const ts = [...new Map(personal.flatMap((st) => st.steps.flatMap((x) => termsIn(x))).map((t) => [t.id, t])).values()]; return ts.length ? `<h2>Good to know</h2>${ts.map((t) => `<h3>${esc(t.q)}</h3><p>${esc(t.a)}</p>`).join('')}` : ''; })()}
        ${business ? `<h2>Business account</h2>${stagesHtml(business)}` : ''}
        <h2>Related guides</h2><ul>${related.map((x) => `<li><a href="{ROOT}guide/${x.id}/">${esc(x.name)}</a></li>`).join('')}</ul>${nav}`,
      jsonld: [howTo(`How to move ${s.name} off your email`, SITE + path, desc, personal), crumbs([['Plan B', ''], ['All guides', 'guides/'], [s.name, path]])],
    });
  }

  const auth = GUIDES.find((g) => g.serviceId === 'authenticator')!;
  pages.push({
    path: 'authenticator/', priority: 0.9, lastmod: auth.lastChecked,
    title: 'Back up your authenticator codes | Plan B',
    description: 'If your two-step codes sync to your old email account, losing it can lock you out of everything. Move them to an app with its own backup, test them, and keep recovery codes offline.',
    body: `<h1>Back up your authenticator codes</h1><p>If your codes sync to your old email account, losing it can lock you out of everything at once.</p>${stagesHtml(auth.personal)}<h2>For businesses</h2>${stagesHtml(auth.business)}${nav}`,
    jsonld: [howTo('Back up your authenticator codes', SITE + 'authenticator/', 'Move two-step codes to an authenticator with its own backup.', auth.personal), crumbs([['Plan B', ''], ['Authenticator backup', 'authenticator/']])],
  });

  {
    const card = (name: string, url: string, ready: string[] | undefined, lines: string[], limit: string | undefined, sources: { label: string; url: string }[]) => `
      <section><h2>${esc(name)}</h2><ol><li>Start at the <a href="${esc(url)}" rel="noopener">official recovery page</a>.</li>
      ${ready?.length ? `<li>Have these ready: ${ready.map(esc).join('; ')}.</li>` : ''}${lines.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
      ${limit ? `<p><strong>Limit:</strong> ${esc(limit)}</p>` : ''}<p>Sources: ${sources.map((x) => `<a href="${esc(x.url)}" rel="noopener">${esc(x.label)}</a>`).join(', ')}</p></section>`;
    pages.push({
      path: 'locked-out/', priority: 0.9, lastmod: today,
      title: 'Locked out of your account? Real recovery paths | Plan B',
      description: 'Locked out of your email, Apple, Microsoft, Amazon, Facebook, Instagram or another account? The official recovery page, what to have ready, a message to support you can copy, and a prompt for your AI assistant.',
      body: `<h1>Locked out right now?</h1><p>Start with your email account, because most other accounts send their reset link there. Each section links to the service's own recovery page. In the app, every account also has a ready-to-copy message to support, an appeal for suspended accounts, a follow-up, a checklist of what proves the account is yours, and a prompt you can paste into your own AI assistant.</p>
        ${card(INBOX_RECOVERY.name, INBOX_RECOVERY.recoverUrl, INBOX_RECOVERY.ready, INBOX_RECOVERY.tips, INBOX_RECOVERY.limit, INBOX_RECOVERY.sources)}
        ${Object.entries(RECOVERY).map(([id, r]) => card(`${SERVICE_BY_ID.get(id)?.name ?? id} (${waysBack(r)} of 3 ways back)`, r.recoverUrl, r.ready, r.how, r.limit, r.sources)).join('')}${nav}`,
      jsonld: [crumbs([['Plan B', ''], ['Locked out', 'locked-out/']])],
    });
  }

  pages.push({
    path: 'fixes/', priority: 0.9, lastmod: today,
    title: 'Quick fixes: do one fix across all your accounts | Plan B',
    description: 'Most accounts need the same few fixes. Learn each one once, then tick it off for every service: backups, replacing "Continue with Google", changing the login email, passkeys.',
    body: `<h1>Quick fixes</h1><p>Most accounts need the same few fixes. Learn each one once, then apply it to every service you use.</p>
      ${PATTERNS.map((p, i) => `<section><h2>${i + 1}. ${esc(p.title)}</h2><p>${esc(p.why)}</p><ol>${p.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></section>`).join('')}${nav}`,
    jsonld: [crumbs([['Plan B', ''], ['Quick fixes', 'fixes/']])],
  });

  pages.push({
    path: 'scan/', priority: 0.7, lastmod: today,
    title: 'Find every account linked to your email | Plan B',
    description: 'Scan a copy of your mail in your browser to list the accounts tied to your email, riskiest first. Nothing is uploaded.',
    body: `<h1>Find every account linked to your email</h1><p>Download a copy of your mail, add the Takeout zip as it is (or the .mbox inside it), and Plan B lists the accounts it finds, riskiest first. The file is read inside your browser and never uploaded. Only sender, subject and date are looked at.</p>
      <h2>How to download your mail from Gmail</h2><ol><li>Open takeout.google.com and choose Deselect all.</li><li>Tick Mail, then Next step.</li><li>Pick Export once, .zip, and the largest file size.</li><li>Wait for the email, download the zip, and add it as it is. No need to unzip.</li></ol><h2>Optional: saved passwords and linked apps</h2><p>Add a saved-passwords export (.csv) to find sites you rarely get mail from; only the website and username columns are read. Paste the list of apps that sign in with your mail account to see which break first.</p>${nav}`,
    jsonld: [crumbs([['Plan B', ''], ['Scan your email', 'scan/']])],
  });

  const simple = (path: string, title: string, description: string, body: string, label: string) =>
    pages.push({ path, priority: 0.7, lastmod: today, title, description, body: body + nav, jsonld: [crumbs([['Plan B', ''], [label, path]])] });
  simple('fix/', 'Fix it: your lockout fixes, riskiest first | Plan B',
    'A ranked to-do list for the accounts that depend on your email: recovery details, backup codes, passkeys and replacing "Continue with" sign-ins. Ticks stay on your device.',
    `<h1>Fix it</h1><p>Plan B turns your report into a short to-do list, riskiest first. Start with your email account itself, then the accounts you sign in to with it, then the ones with no way back. Each fix links to the official settings page or a step-by-step guide, and your ticks are saved only on this device.</p><h2>What's on the list</h2><ul><li>Add a recovery phone and a backup email to your email account.</li><li>Save backup codes away from your inbox.</li><li>Replace "Continue with" sign-ins with a password and a passkey.</li><li>Move each login to an address you control.</li></ul>`, 'Fix it');
  simple('kit/', 'Emergency kit: a printable page for the day you are locked out | Plan B',
    'Print or save a one-page emergency kit: recovery pages, your accounts riskiest first, and space for backup codes. Made in your browser, nothing uploaded.',
    `<h1>Emergency kit</h1><p>A single printable page with everything you'd need if your email locked you out: the official recovery pages, which of your accounts to rescue first, who can help, and blank lines for backup codes. It's made in your browser from your own report. Print it, or save it as a PDF and keep it offline.</p>`, 'Emergency kit');
  simple('vault/', 'Recovery code vault: encrypted, on your device only | Plan B',
    'Keep backup codes and recovery keys in an encrypted vault that never leaves your device. Your passphrase is never stored; lose it and the vault cannot be opened.',
    `<h1>Recovery code vault</h1><p>Store backup codes and recovery keys encrypted with a passphrase only you know (AES-256 with a key derived by PBKDF2, 600,000 rounds). Nothing is uploaded and the passphrase is never stored, so nobody, including us, can open it without you. Export an encrypted copy and print a paper backup too.</p>`, 'Vault');
  simple('independence/', 'Get an email address you control | Plan B',
    'Move your logins to an address that does not depend on one inbox: your own domain or an independent provider, with a checklist for banks, UPI apps, tax and government accounts, and letters you can copy.',
    `<h1>Get an email address you control</h1><p>The safest login email is one you can move: an address on your own domain, forwarded to any inbox. An independent provider is the next best thing. Plan B walks you through setting it up, then gives you a checklist of accounts to move, including banks, UPI apps, Income Tax e-filing, DigiLocker, IRCTC and demat accounts, with letters you can copy for your bank and for support.</p>`, 'Independent email');
  simple('toolkit/', 'Your toolkit: the tools that keep you from being locked out | Plan B',
    'Independent recovery email, a password manager, passkeys and security keys, an authenticator that does not sync to your mail account, an offline vault and local backups. Plain links, no affiliate links.',
    `<h1>Your toolkit</h1><p>A few tools do most of the work. Plain links, no affiliate links.</p><ol><li>An independent recovery email.</li><li>A password manager.</li><li>Passkeys and two security keys.</li><li>An authenticator app that doesn't sync to your mail account.</li><li>An offline vault for recovery codes.</li><li>Local backups of your mail, photos and files.</li></ol><h2>Words worth knowing</h2>${TERMS.slice(0, 10).map((t) => `<h3>${esc(t.q)}</h3><p>${esc(t.a)}</p>`).join('')}`, 'Toolkit');

  pages.push({
    path: 'about/', priority: 0.6, lastmod: today,
    title: 'About Plan B | Plan B',
    description: 'Why one email account is a single point of failure for your logins, how Plan B works, and how it keeps your data private.',
    body: `<h1>About Plan B</h1><p>Banks, shops, work tools and social apps send password resets and sign-in codes to your email. If that one account is locked, hacked or closed, every account behind it is at risk. Plan B helps you add a second way in, move each login to an address you control, and lock it down.</p>
      <h2>The five levels</h2><ol>${(['check', 'backup', 'detach', 'harden', 'exit'] as const).map((id) => `<li>${esc(STAGE_META[id].title)}: ${esc(STAGE_META[id].goal)}</li>`).join('')}</ol>
      <h2>Privacy</h2><p>The email scan runs on your device. There is no server and no analytics. Plan B is made by ${esc(BRAND.name)} and is not affiliated with any email provider.</p>${nav}`,
    jsonld: [{ '@context': 'https://schema.org', '@type': 'AboutPage', name: 'About Plan B', url: SITE + 'about/', publisher: ORG }],
  });

  // App-only pages: real files so deep links work, but kept out of search.
  for (const path of ['plan/', 'account/']) pages.push({ path, priority: 0, lastmod: today, title: 'My report | Plan B', description: 'Your private lockout report, stored on this device.', body: `<h1>My report</h1>${nav}`, jsonld: [] });
  pages.push({ path: 'pick/', priority: 0.5, lastmod: today, title: 'Tick the apps you use | Plan B', description: 'Tick the apps you use and see which would be lost with your email, and which have no way back.', body: `<h1>Which of these do you use?</h1><ul>${allLinks}</ul>${nav}`, jsonld: [] });
  return pages;
}

export const SITE_URL = SITE;
export { SERVICE_BY_ID };
