// Plain-language help for guide steps: what the words mean, and where to tap.
// Everything here is our own wording and our own drawings. We never copy a
// company's screenshots: they go stale and they are not ours to reuse. Each
// guide still links the official help page, which has the company's own pictures.

import type { StageId } from './guides';

export interface Term { id: string; match: RegExp; q: string; a: string }

// Each answer is written the way you'd explain it to a friend.
export const TERMS: Term[] = [
  { id: 'recovery-contact', match: /recovery contact/i, q: "What's a Recovery Contact?",
    a: "Someone you trust, like a family member, who can get a code for you if you're ever locked out. They can't see your data or sign in as you. They just help prove it's really you." },
  { id: 'recovery-key', match: /recovery key/i, q: "What's a Recovery Key?",
    a: "A long code that only you hold. It's a strong way back in, but it cuts both ways: if you lose the key and your devices, even the company can't let you back in. Print it or write it down, and keep it somewhere safe at home." },
  { id: 'trusted-phone', match: /trusted (phone )?number|trusted phone|phone number is current|mobile number/i, q: 'Why does the phone number matter?',
    a: "If you forget your password, the code often goes to this number. An old number, or one that belongs to a SIM you no longer have, means the code goes nowhere. A second number you control, like a family member's, is a good backup." },
  { id: '2fa', match: /two-factor|2-step|two-step|2fa\b|2-factor/i, q: 'What is two-step sign-in?',
    a: "After your password, the site asks for a second thing, usually a 6-digit code. Even if someone steals your password, they still can't get in without that code." },
  { id: 'authenticator', match: /authenticator/i, q: "What's an authenticator app?",
    a: "A free app on your phone that shows a fresh 6-digit code every 30 seconds. It's safer than codes by text message, because a SIM swap can't steal it. Pick one that doesn't depend on your old mail account. Our toolkit lists a few." },
  { id: 'recovery-codes', match: /recovery codes?|backup codes?|recovery code/i, q: 'What are recovery codes?',
    a: "A short list of one-time codes the site gives you, for the day your phone is lost. Each one works once. Print them, or keep them in your Plan B vault, but never only in your inbox." },
  { id: 'passkey', match: /passkey|passwordless/i, q: "What's a passkey?",
    a: "A way to sign in with your face, fingerprint or phone lock instead of a password. There's nothing to type, so there's nothing to phish. It lives on your device, not in your email." },
  { id: 'security-key', match: /security keys?/i, q: "What's a security key?",
    a: "A small USB or tap-to-phone key, like a house key for your account. It's the strongest option. Buy two, so the spare can let you in if one is lost." },
  { id: 'primary', match: /primary( email| alias| address)?|alias/i, q: 'What does "primary" mean here?',
    a: "It's the address the site treats as yours: where password resets and alerts go, and often what you type to sign in. Moving it is the step that really cuts the tie to your old inbox." },
  { id: 'backup-email', match: /backup (email|method)|rescue email|recovery email/i, q: "What's a backup email?",
    a: "A second address the site can write to if the main one stops working. Make it an address that isn't with the same mail provider, otherwise one lockout takes out both." },
  { id: 'plan-b-address', match: /plan b address|new address|new email/i, q: 'Which new address should I use?',
    a: "One that doesn't depend on your current inbox. A different provider, or better, an address on a domain you own, so you can move it any time. The Independence page walks you through it." },
  { id: 'verify', match: /confirm it|verify it|code sent|enter the code|confirm (it )?from/i, q: 'Why do I need to confirm it?',
    a: "The site sends a code or link to the new address to make sure it's really yours and you typed it right. Check spam if it doesn't show up in a minute." },
  { id: 'sessions', match: /signed in|logged in|sessions|sign out of|log out of|devices/i, q: 'Why sign out of old devices?',
    a: "Every phone, laptop or browser still signed in is a door into your account. An old phone you sold or a shared computer is one you can't see. Signing them out closes those doors." },
  { id: 'connected', match: /connected (sign-in|mail account)|continue with|sign in with your/i, q: 'What is a connected sign-in?',
    a: 'When you tapped "Continue with" another account instead of making a password. It\'s handy, but if that other account goes, this one goes with it. Setting your own password here breaks that link.' },
  { id: 'accounts-center', match: /accounts center/i, q: "What's Accounts Center?",
    a: "Meta's single settings area for Facebook, Instagram and their other apps. You'll find it near the bottom of Settings in any of them." },
  { id: 'export', match: /copy of your (data|information)|download your information|request your information|export|takeout/i, q: 'Why download my data first?',
    a: "Closing an account usually deletes everything in it, often for good. The export gives you a copy of your photos, messages and history. It can take a few hours to a few days to arrive." },
  { id: 'owner-admin', match: /owner|super admin|admin rights|second admin|second user/i, q: 'Why a second admin?',
    a: "If the only person with full control leaves, gets locked out or is unreachable, nobody can fix anything. Two people with admin rights means the business never depends on one inbox." },
  { id: 'role-address', match: /role address/i, q: "What's a role address?",
    a: "An address for a job, not a person, like billing@ or admin@ on your own domain. When people change, the address stays, and you just change who reads it." },
  { id: 'tokens', match: /api credentials|tokens|deploy keys|third-party app/i, q: 'What are tokens and connected apps?',
    a: "Keys that let other apps act on your account without a password. Old ones you've forgotten are a quiet way in. Remove any you don't recognise or no longer use." },
  { id: 'sms', match: /\bsms\b|text message/i, q: "What's wrong with codes by text?",
    a: "Text codes are better than nothing, but someone can talk your carrier into moving your number to their SIM. An app, passkey or security key can't be moved that way." },
];

// A friendly line for each level, used when a step has no special terms.
export const STAGE_WHY: Record<StageId, string> = {
  check: "You're only looking here. Nothing changes yet. Jot down what you see, because you'll need it in the next steps.",
  backup: "Before moving anything, add a second way in. That way, if something goes wrong halfway, you can still get back.",
  detach: "This is the step that actually cuts the tie to your old inbox. Keep the old address until you've signed in once with the new one.",
  harden: "Now that the account is yours, make it harder to steal and easier to recover.",
  exit: "Only if you're leaving for good. Save what you want first, because closing usually can't be undone.",
};

export function termsIn(text: string, max = 3): Term[] {
  const out: Term[] = [];
  for (const t of TERMS) {
    if (out.length >= max) break;
    if (t.match.test(text)) out.push(t);
  }
  return out;
}

export interface MenuPath { place: string; kind: 'phone' | 'web' | 'app'; crumbs: string[] }

const clean = (s: string) => s.replace(/^(then|tap|open|choose|select|click|go to)\s+/i, '').replace(/\.$/, '').trim();

// Reads "Open Settings, then Emails" style steps into a tap path.
export function menuPathOf(step: string, serviceName = 'the app or website'): MenuPath | null {
  let text = step.trim();
  let place = serviceName;
  let kind: MenuPath['kind'] = 'app';
  const on = text.match(/^On (iPhone|iPad|Android|your phone|[a-z0-9.-]+\.[a-z]{2,}(?:\/\S*)?),\s*/i);
  if (on) {
    place = on[1];
    kind = /\./.test(on[1]) ? 'web' : 'phone';
    text = text.slice(on[0].length);
  }
  const at = text.match(/^Sign in at ([a-z0-9.-]+\.[a-z]{2,}) and /i);
  if (at) { place = at[1]; kind = 'web'; text = text.slice(at[0].length); }
  const lead = text.match(/^(open|in|under|go to)\s+/i);
  if (!lead) return null;
  text = text.slice(lead[0].length);
  const parts = text.split(/,\s*/);
  const crumbs: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const head = p.split(/\s+(?:and\s+(?:note|look|enter|make|add|turn|select|confirm)|next to)\b/i)[0].replace(/\s+from\s+.+\s+settings$/i, '');
    if (i === 0 || /^(then|tap|open|choose|select|click)\s/i.test(p)) crumbs.push(clean(head));
    else break;
    if (head !== p) break;
  }
  const good = crumbs.map((c) => (/^the menu$/i.test(c) ? 'Menu ⋮' : c)).filter((c) => c && c.split(' ').length <= 6);
  if (good.length < 2) return null;
  return { place, kind, crumbs: good };
}

const e = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

// Our own drawing of the tap path: one small screen per tap, with the next thing to tap highlighted.
export function menuMockHtml(m: MenuPath): string {
  const screens = m.crumbs.map((c, i) => {
    const title = i === 0 ? (m.kind === 'phone' ? 'Home screen' : m.place) : m.crumbs[i - 1];
    const rows = [`<div class="mk-row ghost"></div>`, `<div class="mk-row hit"><span>${e(c === 'your name' ? 'Your name' : c)}</span><b>›</b></div>`, `<div class="mk-row ghost short"></div>`];
    return `<div class="mk-screen ${m.kind}">
      <div class="mk-top">${m.kind === 'web' && i === 0 ? `<span class="mk-url">${e(m.place)}</span>` : `<span>${e(title === 'your name' ? 'Your name' : title)}</span>`}</div>
      ${rows.join('')}
      <div class="mk-n">${i + 1}</div>
    </div>`;
  });
  return `<figure class="mk" aria-label="Where to tap: ${e(m.crumbs.join(', then '))}">
    <div class="mk-crumbs">${m.kind === 'web' ? `<span class="mk-place">${e(m.place)}</span>` : m.kind === 'phone' ? `<span class="mk-place">${e(m.place)}</span>` : ''}${m.crumbs.map((c) => `<span>${e(c)}</span>`).join('<i>›</i>')}</div>
    <div class="mk-strip">${screens.join('<div class="mk-arrow">→</div>')}</div>
    <figcaption>A simple drawing of where to tap, not a real screenshot. Labels can differ a little on your device.</figcaption>
  </figure>`;
}
