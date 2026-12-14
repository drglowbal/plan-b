// What happens to an account if you lose the email inbox it uses.
// Every fact here comes from the service's own help pages, linked in `sources`.
// 'unknown' means we have not confirmed it yet, never "no". Contributions with sources are welcome.

export type Fact = 'yes' | 'no' | 'unknown';

export interface Recovery {
  /** Another self-service way in without the inbox: phone number, trusted device, recovery method. */
  phone: Fact;
  /** Recovery codes, a recovery key or similar that you can keep offline. */
  codes: Fact;
  /** A person or ID check can get you back in (ID upload, video selfie, support review). */
  human: Fact;
  /** What the service says about its limits, in plain words. Shown as a warning. */
  limit?: string;
  /** What each "yes" means for this service, in its own words. */
  how: string[];
  /** The official page to start from when you are locked out. */
  recoverUrl: string;
  /** What to have ready before you start recovery. */
  ready?: string[];
  /** Two-step sign-in methods the service offers: 'sms', 'app', 'key', 'push', 'email', 'voice'. */
  twoFactor?: string[];
  sources: { label: string; url: string }[];
  checked: string; // YYYY-MM
}

import { RECOVERY_INTL } from './recovery-intl';

export const RECOVERY: Record<string, Recovery> = {
  apple: {
    phone: 'yes', codes: 'yes', human: 'yes',
    how: ['A trusted phone number or trusted device can reset the password.', 'A recovery key or a recovery contact can get you back in.', 'Apple account recovery can restore access after a waiting period of days or longer.'],
    recoverUrl: 'https://iforgot.apple.com',
    ready: ['A trusted iPhone, iPad or Mac if you have one', 'Your trusted phone number', 'Your recovery key, if you set one'],
    sources: [
      { label: 'Apple: forgot your password', url: 'https://support.apple.com/en-us/102656' },
      { label: 'Apple: what to expect during account recovery', url: 'https://support.apple.com/en-us/118574' },
    ],
    checked: '2026-12',
  },
  amazon: {
    phone: 'unknown', codes: 'unknown', human: 'yes',
    how: ['If two-step sign-in fails, Amazon can verify you with a government ID, usually within 1 to 2 days.'],
    recoverUrl: 'https://www.amazon.com/gp/help/customer/display.html?nodeId=GU3SL3GTHLHPDQ2H',
    ready: ['A government ID that shows your name and address'],
    sources: [{ label: 'Amazon: recover your account after two-step verification fails', url: 'https://www.amazon.com/gp/help/customer/display.html?nodeId=GU3SL3GTHLHPDQ2H' }],
    checked: '2026-12',
  },
  microsoft: {
    phone: 'yes', codes: 'yes', human: 'no',
    limit: 'With two-step sign-in on and no alternate method, Microsoft says it cannot help, and its support agents cannot send reset links.',
    how: ['An alternate email or phone can get a reset code.', 'A Microsoft recovery code can get you back in.'],
    recoverUrl: 'https://account.live.com/acsr',
    ready: ['Old passwords you used', 'Subjects of recent emails you sent', 'The device and place you usually sign in from'],
    sources: [
      { label: 'Microsoft: help with the account recovery form', url: 'https://support.microsoft.com/en-us/accounts-billing/manage/help-with-the-microsoft-account-recovery-form' },
      { label: 'Microsoft: I can\'t sign in', url: 'https://support.microsoft.com/en-us/accounts-billing/manage/i-can-t-sign-in-to-my-microsoft-account' },
    ],
    checked: '2026-12',
  },
  facebook: {
    phone: 'unknown', codes: 'unknown', human: 'yes',
    how: ['Facebook can confirm who you are with an ID upload or a video selfie.'],
    recoverUrl: 'https://www.facebook.com/recover/initiate',
    ready: ['A photo ID', 'A phone with a front camera for a video selfie'],
    sources: [
      { label: 'Facebook: confirm your identity', url: 'https://www.facebook.com/help/582999911881572' },
      { label: 'Facebook: video selfie verification', url: 'https://www.facebook.com/help/875662883106240' },
    ],
    checked: '2026-12',
  },
  instagram: {
    phone: 'yes', codes: 'unknown', human: 'yes',
    how: ['The phone number you signed up with can receive a security code.', 'Instagram can confirm who you are with a video selfie if the account has photos of you.'],
    recoverUrl: 'https://www.instagram.com/hacked/',
    ready: ['The email or phone you signed up with', 'The kind of device you signed up on', 'A phone with a front camera'],
    sources: [
      { label: 'Instagram: recover a hacked account', url: 'https://help.instagram.com/149494825257596' },
      { label: 'Instagram: why you might be asked for a video selfie', url: 'https://help.instagram.com/1053588012132894/' },
    ],
    checked: '2026-12',
  },
  linkedin: {
    phone: 'yes', codes: 'unknown', human: 'yes',
    how: ['A recovery method you added can sign you in without your main email.', 'LinkedIn can verify you with a government ID.'],
    recoverUrl: 'https://www.linkedin.com/help/linkedin/answer/a1342692',
    ready: ['A government ID'],
    sources: [
      { label: 'LinkedIn: no access to email address', url: 'https://www.linkedin.com/help/linkedin/answer/a1377116/no-access-to-email-address' },
      { label: 'LinkedIn: verify your identity to recover access', url: 'https://www.linkedin.com/help/linkedin/answer/a1342692' },
    ],
    checked: '2026-12',
  },
  github: {
    phone: 'unknown', codes: 'yes', human: 'no',
    limit: 'GitHub Support will not restore an account with two-step sign-in if you lose your codes and recovery methods. The account is lost for good.',
    how: ['Recovery codes you saved can get you back in.'],
    recoverUrl: 'https://docs.github.com/en/authentication/securing-your-account-with-two-factor-authentication-2fa/recovering-your-account-if-you-lose-your-2fa-credentials',
    ready: ['Your saved recovery codes', 'A security key or passkey, if you added one'],
    sources: [{ label: 'GitHub: account recovery policy', url: 'https://docs.github.com/en/site-policy/other-site-policies/github-account-recovery-policy' }],
    checked: '2026-12',
  },
  x: {
    phone: 'yes', codes: 'unknown', human: 'no',
    limit: 'Without the account\'s email or a verified phone number, X says it cannot continue troubleshooting.',
    how: ['A verified phone number can get a reset code by text.'],
    recoverUrl: 'https://help.x.com/en/forms/account-access/regain-access/forgot-password',
    sources: [{ label: 'X: help with email address access', url: 'https://help.x.com/en/managing-your-account/cant-access-my-accounts-email-address' }],
    checked: '2026-12',
  },
  netflix: {
    phone: 'yes', codes: 'unknown', human: 'yes',
    how: ['A phone number on the account can be used to sign in.', 'Netflix support can help if you lost both.'],
    recoverUrl: 'https://help.netflix.com/en/node/126425',
    ready: ['The card or payment method on the account'],
    sources: [{ label: 'Netflix: lost access to email or phone', url: 'https://help.netflix.com/en/node/126425' }],
    checked: '2026-12',
  },
  spotify: {
    phone: 'unknown', codes: 'unknown', human: 'yes',
    how: ['Spotify support can help restore an account you cannot get into.'],
    recoverUrl: 'https://support.spotify.com/us/article/cannot-remember-login/',
    sources: [{ label: 'Spotify: think your account\'s been hacked?', url: 'https://support.spotify.com/us/article/hacked-account-help/' }],
    checked: '2026-12',
  },
  dropbox: {
    phone: 'unknown', codes: 'unknown', human: 'no',
    limit: 'If you are signed out everywhere and lost the email, Dropbox says it cannot change the email for you. You may only be able to open a new account.',
    how: [],
    recoverUrl: 'https://help.dropbox.com/account-access/lost-email-access',
    ready: ['Any device still signed in to Dropbox. Change the email from there first.'],
    sources: [{ label: 'Dropbox: sign in without access to your email', url: 'https://help.dropbox.com/account-access/lost-email-access' }],
    checked: '2026-12',
  },
  discord: {
    phone: 'unknown', codes: 'yes', human: 'no',
    limit: 'If you lose your backup codes, Discord says its support team cannot remove two-step sign-in.',
    how: ['Backup codes you saved can get you back in.'],
    recoverUrl: 'https://support.discord.com/hc/en-us/articles/115001221072',
    ready: ['Your saved backup codes', 'Any device still signed in to Discord'],
    sources: [{ label: 'Discord: recover when locked out of MFA', url: 'https://support.discord.com/hc/en-us/articles/115001221072' }],
    checked: '2026-12',
  },
  coinbase: {
    phone: 'unknown', codes: 'unknown', human: 'yes',
    how: ['Coinbase account recovery verifies your ID and lets you reset the email.'],
    recoverUrl: 'https://login.coinbase.com/recovery',
    ready: ['The ID you verified with'],
    sources: [{ label: 'Coinbase: can\'t sign in', url: 'https://help.coinbase.com/coinbase/managing-my-account/get-back-into-my-account/account-access' }],
    checked: '2026-12',
  },
  paypal: {
    phone: 'yes', codes: 'unknown', human: 'unknown',
    how: ['A mobile number on the account can receive an access code.'],
    recoverUrl: 'https://www.paypal.com/us/cshelp/article/what-should-i-do-if-im-locked-out-of-my-account-help507',
    sources: [{ label: 'PayPal: locked out of my account', url: 'https://www.paypal.com/us/cshelp/article/what-should-i-do-if-im-locked-out-of-my-account-help507' }],
    checked: '2026-12',
  },
  cloudflare: {
    phone: 'unknown', codes: 'yes', human: 'yes',
    how: ['Backup codes you saved can get you past two-step sign-in.', 'Self-serve recovery can verify you with your email and billing details, or your device or a domain you own.'],
    limit: 'Cloudflare recovery restores two-step sign-in only. It does not reset your password or change your sign-in email, so you still need the inbox.',
    recoverUrl: 'https://developers.cloudflare.com/fundamentals/user-profiles/account-recovery/',
    ready: ['Your saved backup codes', 'Billing details for the account', 'Access to a domain on the account'],
    sources: [
      { label: 'Cloudflare: account recovery', url: 'https://developers.cloudflare.com/fundamentals/user-profiles/account-recovery/' },
      { label: 'Cloudflare: two-factor authentication', url: 'https://developers.cloudflare.com/fundamentals/user-profiles/2fa/' },
    ],
    checked: '2026-12',
  },
  godaddy: {
    phone: 'unknown', codes: 'unknown', human: 'yes',
    how: ['If you can\'t reach the account email, GoDaddy\'s account recovery form verifies your identity, including your full name and signature.'],
    recoverUrl: 'https://www.godaddy.com/help/regain-access-to-my-account-when-i-do-not-have-access-to-the-original-account-email-address-43013',
    ready: ['Your GoDaddy username or customer number', 'A photo ID'],
    sources: [{ label: 'GoDaddy: regain access without the original email', url: 'https://www.godaddy.com/help/regain-access-to-my-account-when-i-do-not-have-access-to-the-original-account-email-address-43013' }],
    checked: '2026-12',
  },
  namecheap: {
    phone: 'unknown', codes: 'unknown', human: 'yes',
    how: ['If the account email no longer works, Namecheap support can help you regain access.'],
    recoverUrl: 'https://www.namecheap.com/support/knowledgebase/article.aspx/300/44/',
    ready: ['Your username or a domain on the account'],
    sources: [{ label: 'Namecheap: can\'t use password reset', url: 'https://www.namecheap.com/support/knowledgebase/article.aspx/300/44/what-should-i-do-if-i-cant-use-the-password-reset-option-because-i-do-not-remember-my-usernamedomain-and-the-email-address-under-the-account-is-no-longer-valid/' }],
    checked: '2026-12',
  },
  stripe: {
    phone: 'unknown', codes: 'yes', human: 'unknown',
    how: ['The backup code Stripe showed when you turned on two-step sign-in removes it so you can sign in.'],
    recoverUrl: 'https://support.stripe.com/questions/can-t-complete-two-step-authentication',
    ready: ['Your Stripe backup code'],
    sources: [{ label: 'Stripe: can\'t complete two-step authentication', url: 'https://support.stripe.com/questions/can-t-complete-two-step-authentication' }],
    checked: '2026-12',
  },
  wise: {
    phone: 'unknown', codes: 'unknown', human: 'yes',
    how: ['If you\'re signed out and can\'t reach your email, Wise can change it after you upload a selfie with your ID.', 'If you lost both email and phone, Wise asks you to call them.'],
    recoverUrl: 'https://wise.com/help/articles/2554102/how-do-i-change-my-email-address',
    ready: ['The ID you verified with', 'A phone with a camera for the selfie'],
    sources: [{ label: 'Wise: how do I change my email address?', url: 'https://wise.com/help/articles/2554102/how-do-i-change-my-email-address' }],
    checked: '2026-12',
  },
  zerodha: {
    phone: 'yes', codes: 'unknown', human: 'yes',
    how: ['A reset can go to your registered mobile by SMS.', 'Without your old email or mobile, update your contact details online or offline first, then reset the password.'],
    recoverUrl: 'https://support.zerodha.com/category/console/profile/account/articles/reset-password-new-contact-details',
    ready: ['Your PAN and user ID'],
    sources: [{ label: 'Zerodha: reset the password without old contact details', url: 'https://support.zerodha.com/category/console/profile/account/articles/reset-password-new-contact-details' }],
    checked: '2026-12',
  },
  steam: {
    phone: 'yes', codes: 'unknown', human: 'yes',
    how: ['A phone number on the account makes recovery much easier, Valve says.', 'Without the email, a support ticket with proof of ownership, such as purchase details, can get you back in.'],
    recoverUrl: 'https://help.steampowered.com/en/faqs/view/3944-4D89-1B3E-27DE',
    ready: ['A receipt or the card you bought games with', 'Your account name'],
    sources: [
      { label: 'Steam: recovering a lost account', url: 'https://help.steampowered.com/en/faqs/view/3944-4D89-1B3E-27DE' },
      { label: 'Steam Guard Mobile Authenticator', url: 'https://help.steampowered.com/en/faqs/view/7EFD-3CAE-64D3-1C31' },
    ],
    checked: '2026-12',
  },
  reddit: {
    phone: 'unknown', codes: 'unknown', human: 'no',
    limit: 'Reddit says it can\'t verify your identity, so a password reset only goes to the account\'s email.',
    how: [],
    recoverUrl: 'https://support.reddithelp.com/hc/en-us/articles/205240005',
    sources: [{ label: 'Reddit: forgot my password', url: 'https://support.reddithelp.com/hc/en-us/articles/205240005-How-do-I-log-in-to-Reddit-if-I-forgot-my-password' }],
    checked: '2026-12',
  },
  ...RECOVERY_INTL,
};

/** The email account itself. Shown first in "Locked out right now". */
export const INBOX_RECOVERY = {
  name: 'Your email account',
  recoverUrl: 'https://accounts.google.com/signin/recovery',
  limit: 'You can\'t call for help to sign in. Recovery is a self-service form, and changes to your recovery phone or email can take up to 7 days to count.',
  ready: ['A recovery phone number or recovery email you can still reach', 'Backup codes, if you saved them', 'The device and place you usually sign in from'],
  tips: ['Wrong guesses won\'t end the process, so answer as best you can.', 'If you changed recovery info recently, try again in a few days.'],
  sources: [{ label: 'Google Account Help: how to recover your account', url: 'https://support.google.com/accounts/answer/7682439' }],
};

/** Authenticator codes that sync to the same email account. */
export const AUTH_SYNC_SOURCE = { label: 'Google Account Help: Authenticator syncs codes to your Google Account', url: 'https://support.google.com/accounts/answer/1066447' };

export type Verdict = 'gone' | 'deadend' | 'ifsetup' | 'human' | 'unknown';

export const VERDICT: Record<Verdict, { label: string; tone: string; text: string }> = {
  gone: { label: 'Goes with the inbox', tone: 't1', text: 'You sign in with your mail account, so losing it locks this out at once.' },
  deadend: { label: 'Dead end without a backup', tone: 't1', text: 'The service says it can\'t help if the email and your backups are gone.' },
  ifsetup: { label: 'Way back if set up', tone: 't3', text: 'There is another way in, but only if you added it before you need it.' },
  human: { label: 'ID check possible', tone: 't4', text: 'The service can verify you another way, but it can take days.' },
  unknown: { label: 'Not checked yet', tone: '', text: 'We haven\'t confirmed this service\'s recovery options. Most fall back to email.' },
};

/** How many of the three ways back a service offers (0 to 3), counting only confirmed ones. */
export const waysBack = (r?: Recovery): number => (r ? [r.phone, r.codes, r.human].filter((x) => x === 'yes').length : 0);

export function verdictFor(serviceId: string | undefined, viaSso: boolean): Verdict {
  if (viaSso) return 'gone';
  const r = serviceId ? RECOVERY[serviceId] : undefined;
  if (!r) return 'unknown';
  if (r.human === 'no' && r.limit) return 'deadend';
  if (r.phone === 'yes' || r.codes === 'yes') return 'ifsetup';
  if (r.human === 'yes') return 'human';
  return 'unknown';
}
