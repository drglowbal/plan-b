// The "Fix it" plan: concrete actions per account, ranked by how badly the account depends on the inbox.
// Pure logic, no DOM, so it can be tested. Ticks are kept on this device only (see ui/store.ts).
import type { Service } from './services';
import { RECOVERY, INBOX_RECOVERY, verdictFor, type Verdict } from './recovery';
import { PASSKEYS, PASSKEY_SOURCE } from './passkeys';

export type ActionKind = 'inbox-recovery' | 'inbox-codes' | 'inbox-auth' | 'inbox-new' | 'sso' | 'codes' | 'phone' | 'email' | 'passkey';

export interface AccountRef { id: string; name: string; service?: Service; viaSso: boolean; tier: number }

export interface Action {
  key: string;          // stable id for the tick, e.g. "amazon:email"
  account: string;      // account id, "_inbox" for the mail account itself
  accountName: string;
  kind: ActionKind;
  title: string;
  why: string;
  link?: { label: string; href: string; external: boolean };
  minutes: number;
}

export const VERDICT_WEIGHT: Record<Verdict, number> = { gone: 6, deadend: 5, unknown: 3, ifsetup: 2, human: 1 };

/** Higher means fix sooner. */
export const accountScore = (a: AccountRef): number => VERDICT_WEIGHT[verdictFor(a.service?.id, a.viaSso)] * 10 + (5 - a.tier);

export function inboxActions(u: (p: string) => string): Action[] {
  const base = { account: '_inbox', accountName: 'Your email account' };
  return [
    { ...base, key: '_inbox:recovery', kind: 'inbox-recovery', minutes: 5,
      title: 'Add a recovery phone and a second recovery email to your mail account',
      why: 'Everything else resets through this inbox. Recovery is self-service only, and new recovery details can take up to 7 days to count, so add them before you need them.',
      link: { label: 'Official recovery help', href: INBOX_RECOVERY.sources[0].url, external: true } },
    { ...base, key: '_inbox:codes', kind: 'inbox-codes', minutes: 5,
      title: 'Print or save your mail account\'s backup codes',
      why: 'Backup codes still work when your phone is lost. Keep them on paper, away from your devices.',
      link: { label: 'Make my emergency kit', href: u('kit/'), external: false } },
    { ...base, key: '_inbox:auth', kind: 'inbox-auth', minutes: 15,
      title: 'Move your authenticator codes off your mail account',
      why: 'If your 2-step codes sync to the same account, losing it takes the codes for every other account too.',
      link: { label: 'Authenticator backup guide', href: u('authenticator/'), external: false } },
    { ...base, key: '_inbox:new', kind: 'inbox-new', minutes: 15,
      title: 'Set up an independent recovery email',
      why: 'A second address with a different company (or on your own domain) gives every other account a way back.',
      link: { label: 'Independent email helper', href: u('independence/'), external: false } },
  ];
}

export function accountActions(a: AccountRef, u: (p: string) => string): Action[] {
  const svc = a.service;
  const r = svc ? RECOVERY[svc.id] : undefined;
  const guide = svc ? u(`guide/${svc.id}/`) : u(`account/?name=${encodeURIComponent(a.name)}`);
  const settings = svc?.settingsUrl
    ? { label: `Open ${a.name} settings`, href: svc.settingsUrl, external: true }
    : { label: 'Step-by-step guide', href: guide, external: false };
  const out: Action[] = [];
  const add = (kind: ActionKind, title: string, why: string, minutes: number, link = settings) =>
    out.push({ key: `${a.id}:${kind}`, account: a.id, accountName: a.name, kind, title, why, link, minutes });

  if (a.viaSso) add('sso', `Set a password for ${a.name}, then stop using "Continue with" your mail account`,
    'Right now this account opens only while your mail account works. A password or passkey of its own breaks that link.', 5);
  if (r?.codes === 'yes') add('codes', `Save ${a.name}'s recovery codes`,
    r.limit ? `${r.limit} Saved codes are your way back.` : 'Recovery codes get you in when the email and phone both fail. Put them in your kit or vault.', 3);
  if (r?.phone !== 'no') add('phone', r?.phone === 'yes' ? `Add a phone number or trusted device to ${a.name}` : `Add a phone number to ${a.name} if it offers one`,
    r?.phone === 'yes' ? `${a.name} can let you back in with a phone or device, but only if it's set up first.` : 'A second way in, other than email, is the simplest backup.', 3);
  add('email', `Change ${a.name}'s login or recovery email to your independent address`,
    'Once the reset link goes somewhere else, losing your main inbox no longer locks this account.', 5, { label: 'How to change it', href: guide, external: false });
  if (svc && PASSKEYS[svc.id]) add('passkey', `Add a passkey to ${a.name}`,
    `${a.name} supports passkeys (per ${PASSKEY_SOURCE.label}). A passkey can't be phished and signs you in without your inbox.`, 3);
  return out;
}

/** Every action for these accounts, inbox first, then accounts riskiest first. */
export function buildActions(accounts: AccountRef[], u: (p: string) => string): Action[] {
  const sorted = accounts.slice().sort((x, y) => accountScore(y) - accountScore(x));
  return [...inboxActions(u), ...sorted.flatMap((a) => accountActions(a, u))];
}

/** An account counts as fixed once all its actions are ticked, or its own guide is finished. */
export function accountFixed(a: AccountRef, done: Set<string>, u: (p: string) => string, guideComplete = false): boolean {
  if (guideComplete) return true;
  const acts = accountActions(a, u);
  return acts.length > 0 && acts.every((x) => done.has(x.key));
}

export interface Snapshot { date: string; total: number; deadEnds: number; risk: number; maxRisk: number }

/** Risk points still open, and the most there could be. */
export function riskOf(accounts: AccountRef[], isFixed: (a: AccountRef) => boolean): { risk: number; maxRisk: number; deadEnds: number } {
  let risk = 0, maxRisk = 0, deadEnds = 0;
  for (const a of accounts) {
    const v = verdictFor(a.service?.id, a.viaSso);
    const w = VERDICT_WEIGHT[v] * (a.tier === 1 ? 2 : 1);
    maxRisk += w;
    if (!isFixed(a)) { risk += w; if (v === 'gone' || v === 'deadend') deadEnds++; }
  }
  return { risk, maxRisk, deadEnds };
}

/** Keep one snapshot per day, newest last, at most 90. */
export function addSnapshot(history: Snapshot[], s: Snapshot): Snapshot[] {
  const out = history.filter((h) => h.date !== s.date);
  out.push(s);
  out.sort((a, b) => a.date.localeCompare(b.date));
  return out.slice(-90);
}

/** Percent of risk removed since the first snapshot (or since the worst case if there is only one). */
export function riskReduced(history: Snapshot[]): number {
  if (!history.length) return 0;
  const last = history[history.length - 1];
  const base = history.length > 1 ? Math.max(history[0].risk, last.maxRisk === 0 ? 0 : history[0].risk) : last.maxRisk;
  if (!base) return 0;
  return Math.max(0, Math.round(100 * (1 - last.risk / base)));
}
