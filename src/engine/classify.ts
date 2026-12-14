import { decodeWords, type RawHeaders } from './mbox';
import { SERVICE_BY_DOMAIN, PRODUCT_BY_DOMAIN, type Service } from '../data/services';

export type Signal =
  | 'signin'   // new sign-in or security alert
  | 'reset'    // password reset or change
  | 'verify'   // confirm or verify email address
  | 'welcome'  // welcome or account created
  | 'otp'      // one-time code
  | 'receipt'  // order, receipt, invoice, payment
  | 'billing'  // subscription, renewal, trial ending
  | 'sso'      // third-party app given access through the mail provider's own sign-in
  | 'login'    // saved password whose username is this mail address
  | 'saved'    // saved password under another username
  | 'recovery' // recovery email or phone added or changed
  | 'twofa'    // two-step sign-in or passkey turned on, off or changed
  | 'mail';    // any other message from this sender

export const SIGNAL_LABEL: Record<Signal, string> = {
  signin: 'Sign-in alert', reset: 'Password reset', verify: 'Email verification', welcome: 'Welcome',
  otp: 'One-time code', receipt: 'Receipt', billing: 'Billing', sso: 'Signed in with your mail account',
  login: 'Saved login uses this email', saved: 'Saved password', mail: 'Other mail',
  recovery: 'Recovery details changed', twofa: '2-step or passkey change',
};

export const SIGNAL_WEIGHT: Record<Signal, number> = {
  signin: 5, reset: 5, sso: 5, login: 5, recovery: 5, twofa: 5, saved: 3, verify: 4, welcome: 4, otp: 4, receipt: 3, billing: 3, mail: 0.2,
};

// Order matters: the first match wins.
const RULES: [Signal, RegExp][] = [
  ['recovery', /\b(recovery|backup|secondary|alternate) (email|e-mail|phone|number|address)\b.{0,40}\b(added|changed|updated|removed|verified)\b|\b(email|e-mail) address (was |has been )?(changed|updated)\b|\b(phone|mobile) number (was |has been )?(added|changed|updated|removed)\b|\bchange (to|of) your (email|e-mail|phone)\b/i],
  ['twofa', /\b(two[- ]?(step|factor)|2[- ]?(step|fa|sv)|multi[- ]?factor|mfa|authenticator app|security key|passkey)\b.{0,40}\b(on|enabled|turned on|turned off|disabled|added|removed|set up|activated|created|registered)\b|\b(turned on|enabled|disabled|added|created) .{0,20}\b(two[- ]?(step|factor)|2[- ]?(step|fa)|passkey|security key)\b|\bbackup codes\b.{0,30}\b(generated|created|used|viewed)\b/i],
  ['reset', /\b(reset|recover|forgot|change[d]?)\b.{0,30}\bpassword\b|\bpassword\b.{0,30}\b(reset|changed|updated|recovery|assistance)\b/i],
  ['signin', /\bnew (sign[- ]?in|login|log[- ]in|device)\b|\bsecurity alert\b|\bsign[- ]?in (attempt|from|on)\b|\blog[- ]?in (alert|attempt|from|detected)\b|\bunusual (sign|log|activity)|\bverify (your|this) (device|browser|login)\b|\bnew (ssh|gpg|api|security) key\b|\bkey was added\b|\bfrom a new (device|browser|location)\b/i],
  ['otp', /\b(one[- ]time|verification|security|login|sign[- ]?in|access) (code|pin|password)\b|\bOTP\b|\b\d{4,8} is your\b|\byour (\w+ )?(code|pin)\b/i],
  ['verify', /\b(verify|confirm|activate|validate)\b.{0,30}\b(email|e-mail|address|account|registration)\b|\b(email|e-mail)( address)? (verification|confirmation)\b/i],
  ['welcome', /\bwelcome to\b|\bwelcome aboard\b|\bthanks for (signing up|joining|registering)\b|\byour (\S+ ){0,2}account (is ready|is now active|has been created|was created)\b|\baccount created\b|\bis now active on\b/i],
  ['billing', /\b(subscription|renew(al|s|ed)?|trial (ends|is ending|expir)|membership|auto[- ]?pay|plan (renew|change))\b/i],
  ['receipt', /\b(receipt|invoice|payment (received|confirm|success|of|to)|transaction|txn|booking confirm|e-?ticket|e-?statement|statement|credit card|debit card|contract note)\b|\border\b.{0,25}\b(placed|confirm|summary|delivered|shipped|dispatched|#)|\byour (\S+ ){0,2}order\b|\bpackage (was )?delivered\b/i],
];

/** "Acme was granted access to your Google Account" style alerts name the third-party app in the subject. */
const SSO_SUBJECT = /^(.{2,60}?) (was granted access to|has access to|connected to|signed in (to|with)) your .{0,20}account/i;
/** Other sign-in providers' alerts, such as "You used your Apple ID to sign in to Acme" or "You signed in to Acme with Facebook". */
const SSO_OTHER = /\b(?:used your (?:apple id|apple account|microsoft account|facebook account) to sign in to|signed in to|sign in to) (.{2,50}?) (?:with|using) (?:your )?(?:apple|microsoft|facebook|google|github)\b|\b(?:sign in with apple|continue with (?:apple|facebook|microsoft)) (?:is now set up|was used) (?:for|on) (.{2,50}?)(?:$|[.!])/i;
/** Exported for the extension and tests: the provider names "Continue with" buttons use. */
export const SSO_PROVIDERS = ['Google', 'Apple', 'Microsoft', 'Facebook', 'GitHub', 'X'];

export const PROVIDER_DOMAINS = new Set(['google.com', 'accounts.google.com', 'youtube.com', 'googlemail.com', 'gmail.com']);
export const FREEMAIL = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.in', 'yahoo.co.uk', 'hotmail.com', 'outlook.com', 'live.com',
  'icloud.com', 'me.com', 'aol.com', 'proton.me', 'protonmail.com', 'rediffmail.com', 'zoho.com', 'gmx.com', 'yandex.com',
]);
const TWO_LEVEL = new Set([
  'co.in', 'gov.in', 'ac.in', 'org.in', 'net.in', 'firm.in', 'gen.in', 'ind.in', 'co.uk', 'org.uk', 'gov.uk', 'ac.uk',
  'com.au', 'net.au', 'com.br', 'com.sg', 'com.my', 'co.za', 'co.jp', 'com.mx', 'com.tr', 'co.nz', 'com.om', 'co.om',
  'gov.om', 'com.sa', 'com.ae', 'co.ae', 'com.pk', 'com.bd', 'com.hk', 'com.cn',
]);

export interface ParsedMessage {
  domain: string;          // registrable domain of the sender
  fromName: string;
  service?: Service;
  product?: string;        // an included product, e.g. "Prime Video" under Amazon
  signal: Signal;
  subject: string;
  date: number;            // ms since epoch, 0 if unknown
  ssoApp?: string;         // for provider sso alerts, the app name
}

export interface SkipReason { skipped: true; reason: 'spam' | 'trash' | 'promotions' | 'sent' | 'personal' | 'nosender' }

export function registrableDomain(host: string): string {
  const parts = host.toLowerCase().replace(/\.$/, '').split('.');
  if (parts.length <= 2) return parts.join('.');
  const last2 = parts.slice(-2).join('.');
  return TWO_LEVEL.has(last2) ? parts.slice(-3).join('.') : last2;
}

export function matchService(host: string): Service | undefined {
  return matchServiceProduct(host).service;
}

export function matchServiceProduct(host: string): { service?: Service; product?: string } {
  const parts = host.toLowerCase().split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    const d = parts.slice(i).join('.');
    const svc = SERVICE_BY_DOMAIN.get(d);
    if (svc) return { service: svc, product: PRODUCT_BY_DOMAIN.get(d) };
  }
  return {};
}

export function parseFrom(from: string): { name: string; email: string } {
  const decoded = decodeWords(from);
  const m = decoded.match(/<([^>]+)>/);
  const email = (m ? m[1] : decoded.match(/[^\s<>"]+@[^\s<>"]+/)?.[0] ?? '').trim().toLowerCase();
  const name = (m ? decoded.slice(0, m.index) : '').replace(/["']/g, '').trim();
  return { name, email };
}

export interface ClassifyOptions { skipPromotions: boolean }

export function classify(h: RawHeaders, opts: ClassifyOptions): ParsedMessage | SkipReason {
  const labels = (h['x-gmail-labels'] ?? '').toLowerCase();
  if (labels) {
    const set = labels.split(',').map((x) => x.trim());
    if (set.includes('spam')) return { skipped: true, reason: 'spam' };
    if (set.includes('trash')) return { skipped: true, reason: 'trash' };
    if (set.includes('sent')) return { skipped: true, reason: 'sent' };
    if (opts.skipPromotions && set.includes('category promotions')) return { skipped: true, reason: 'promotions' };
  }
  const { name, email } = parseFrom(h['from'] ?? h['sender'] ?? '');
  const at = email.lastIndexOf('@');
  if (at < 0) return { skipped: true, reason: 'nosender' };
  const host = email.slice(at + 1);
  const domain = registrableDomain(host);
  const subject = decodeWords(h['subject'] ?? '').replace(/\s+/g, ' ').trim();
  const parsedDate = Date.parse(h['date'] ?? '');
  const date = Number.isFinite(parsedDate) ? parsedDate : 0;

  if (PROVIDER_DOMAINS.has(domain) || PROVIDER_DOMAINS.has(host)) {
    const m = subject.match(SSO_SUBJECT);
    if (m) return { domain: 'sso', fromName: name, signal: 'sso', subject, date, ssoApp: m[1].trim() };
    return { skipped: true, reason: 'personal' };
  }
  const { service, product } = matchServiceProduct(host);
  const other = subject.match(SSO_OTHER);
  if (other && (service?.id === 'apple' || service?.id === 'microsoft' || service?.id === 'facebook')) {
    return { domain: 'sso', fromName: name, signal: 'sso', subject, date, ssoApp: (other[1] ?? other[2]).trim() };
  }
  if (!service && FREEMAIL.has(domain)) return { skipped: true, reason: 'personal' };

  let signal: Signal = 'mail';
  for (const [sig, re] of RULES) if (re.test(subject)) { signal = sig; break; }
  return { domain, fromName: name, service, product, signal, subject, date };
}
