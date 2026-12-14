// Known-services list for sender matching and the honeycomb.
// rank: rough popularity order (1 = most common); it sets position in the honeycomb.
// tier: 1 money or identity, 2 work, 3 social, 4 everything else. Lower is riskier to lose.
// This hand-made list is a seed. It will grow from public sources such as the 2FA Directory domain lists.

export type Category =
  | 'money' | 'identity' | 'work' | 'social' | 'shopping'
  | 'entertainment' | 'travel' | 'government' | 'cloud' | 'developer' | 'food' | 'telecom';

/** Where a service is common: India, the US, Europe and the UK, or worldwide. */
export type Region = 'in' | 'us' | 'eu' | 'global';

/** A product that shares the parent service's login, such as Prime Video under Amazon. */
export interface Product {
  name: string;
  icon?: string;
  domains?: string[];
}

export interface Service {
  id: string;
  name: string;
  category: Category;
  tier: 1 | 2 | 3 | 4;
  rank: number;
  domains: string[];
  color: string;
  /** Official account or security settings page. */
  settingsUrl?: string;
  /** True when the service commonly offers "Sign in with Google". */
  googleSso?: boolean;
  /** Simple Icons slug for the logo, if one is bundled. */
  icon?: string;
  /** Other products reached with the same login. */
  includes?: Product[];
  /** A short note about what the login does and does not cover. */
  loginNote?: string;
  /** Popularity rank within each region where the service is common (1 = most common). */
  regions?: Partial<Record<Region, number>>;
}

export const TIER_LABEL: Record<number, string> = {
  1: 'Money and identity',
  2: 'Work',
  3: 'Social',
  4: 'Everything else',
};

export const CATEGORY_LABEL: Record<Category, string> = {
  money: 'Money', identity: 'Identity', work: 'Work', social: 'Social', shopping: 'Shopping',
  entertainment: 'Entertainment', travel: 'Travel', government: 'Government', cloud: 'Cloud',
  developer: 'Developer', food: 'Food', telecom: 'Phone carriers',
};

const s = (
  id: string, name: string, category: Category, tier: Service['tier'], rank: number,
  domains: string[], color: string, settingsUrl?: string, googleSso = false,
): Service => ({ id, name, category, tier, rank, domains, color, settingsUrl, googleSso });

import { SERVICES_INTL, REGION_RANK } from './services-intl';

export const SERVICES: Service[] = [
  s('amazon', 'Amazon', 'shopping', 1, 1, ['amazon.com', 'amazon.in', 'amazon.co.uk', 'amazon.ae', 'amazon.de', 'amazon.ca'], '#ff9900', 'https://www.amazon.com/gp/css/homepage.html'),
  s('apple', 'Apple Account', 'identity', 1, 2, ['apple.com', 'id.apple.com', 'email.apple.com'], '#555555', 'https://account.apple.com'),
  s('microsoft', 'Microsoft', 'identity', 1, 3, ['microsoft.com', 'accountprotection.microsoft.com'], '#00a4ef', 'https://account.microsoft.com/security'),
  s('facebook', 'Facebook', 'social', 3, 4, ['facebook.com', 'facebookmail.com', 'fb.com', 'meta.com'], '#1877f2', 'https://accountscenter.facebook.com', true),
  s('instagram', 'Instagram', 'social', 3, 5, ['instagram.com', 'mail.instagram.com'], '#e1306c', 'https://accountscenter.instagram.com'),
  s('whatsapp', 'WhatsApp', 'social', 3, 6, ['whatsapp.com'], '#25d366'),
  s('paypal', 'PayPal', 'money', 1, 7, ['paypal.com', 'paypal.in', 'paypal.co.uk'], '#003087', 'https://www.paypal.com/myaccount/settings/'),
  s('netflix', 'Netflix', 'entertainment', 4, 8, ['netflix.com', 'mailer.netflix.com'], '#e50914', 'https://www.netflix.com/account'),
  s('linkedin', 'LinkedIn', 'work', 2, 9, ['linkedin.com', 'e.linkedin.com'], '#0a66c2', 'https://www.linkedin.com/mypreferences/d/categories/account', true),
  s('x', 'X (Twitter)', 'social', 3, 10, ['x.com', 'twitter.com'], '#111111', 'https://x.com/settings/account', true),
  s('spotify', 'Spotify', 'entertainment', 4, 11, ['spotify.com'], '#1db954', 'https://www.spotify.com/account/overview/', true),
  s('github', 'GitHub', 'developer', 2, 12, ['github.com'], '#24292f', 'https://github.com/settings/emails', true),
  s('dropbox', 'Dropbox', 'cloud', 2, 13, ['dropbox.com', 'dropboxmail.com'], '#0061ff', 'https://www.dropbox.com/account', true),
  s('zoom', 'Zoom', 'work', 2, 14, ['zoom.us', 'zoom.com'], '#2d8cff', 'https://zoom.us/profile', true),
  s('slack', 'Slack', 'work', 2, 15, ['slack.com', 'slackbot.com'], '#4a154b', 'https://slack.com/account/settings', true),
  s('flipkart', 'Flipkart', 'shopping', 4, 16, ['flipkart.com', 'nct.flipkart.com'], '#2874f0'),
  s('paytm', 'Paytm', 'money', 1, 17, ['paytm.com', 'paytmbank.com', 'paytm.in'], '#00baf2'),
  s('phonepe', 'PhonePe', 'money', 1, 18, ['phonepe.com'], '#5f259f'),
  s('stripe', 'Stripe', 'money', 1, 19, ['stripe.com'], '#635bff', 'https://dashboard.stripe.com/settings/user', true),
  s('uber', 'Uber', 'travel', 4, 20, ['uber.com'], '#000000', 'https://account.uber.com', true),
  s('airbnb', 'Airbnb', 'travel', 4, 21, ['airbnb.com', 'airbnb.co.in'], '#ff5a5f', 'https://www.airbnb.com/account-settings', true),
  s('booking', 'Booking.com', 'travel', 4, 22, ['booking.com'], '#003580', undefined, true),
  s('notion', 'Notion', 'work', 2, 23, ['notion.so', 'mail.notion.so', 'makenotion.com'], '#000000', undefined, true),
  s('canva', 'Canva', 'work', 2, 24, ['canva.com', 'engage.canva.com'], '#00c4cc', undefined, true),
  s('adobe', 'Adobe', 'work', 2, 25, ['adobe.com', 'mail.adobe.com'], '#fa0f00', 'https://account.adobe.com', true),
  s('shopify', 'Shopify', 'money', 1, 26, ['shopify.com'], '#96bf48', undefined, true),
  s('zomato', 'Zomato', 'food', 4, 27, ['zomato.com'], '#e23744', undefined, true),
  s('swiggy', 'Swiggy', 'food', 4, 28, ['swiggy.in', 'swiggy.com'], '#fc8019', undefined, true),
  s('irctc', 'IRCTC', 'travel', 4, 29, ['irctc.co.in'], '#1d3f8f'),
  s('digilocker', 'DigiLocker', 'government', 1, 30, ['digilocker.gov.in'], '#2b6cb0'),
  s('incometax', 'Income Tax e-filing', 'government', 1, 31, ['incometax.gov.in'], '#7b341e'),
  s('hdfc', 'HDFC Bank', 'money', 1, 32, ['hdfcbank.com', 'hdfcbank.net'], '#004c8f'),
  s('icici', 'ICICI Bank', 'money', 1, 33, ['icicibank.com'], '#ae282e'),
  s('sbi', 'SBI', 'money', 1, 34, ['sbi.co.in', 'onlinesbi.sbi', 'alerts.sbi.co.in'], '#22409a'),
  s('zerodha', 'Zerodha', 'money', 1, 35, ['zerodha.com', 'zerodha.net'], '#387ed1'),
  s('groww', 'Groww', 'money', 1, 36, ['groww.in'], '#00d09c', undefined, true),
  s('wise', 'Wise', 'money', 1, 37, ['wise.com', 'transferwise.com'], '#9fe870', undefined, true),
  s('revolut', 'Revolut', 'money', 1, 38, ['revolut.com'], '#191c1f'),
  s('coinbase', 'Coinbase', 'money', 1, 39, ['coinbase.com'], '#0052ff', undefined, true),
  s('binance', 'Binance', 'money', 1, 40, ['binance.com'], '#f0b90b'),
  s('openai', 'ChatGPT', 'work', 2, 41, ['openai.com', 'tm.openai.com'], '#10a37f', undefined, true),
  s('anthropic', 'Claude', 'work', 2, 42, ['anthropic.com', 'mail.anthropic.com'], '#d97757', undefined, true),
  s('figma', 'Figma', 'work', 2, 43, ['figma.com'], '#a259ff', undefined, true),
  s('atlassian', 'Atlassian', 'work', 2, 44, ['atlassian.com', 'atlassian.net'], '#0052cc', undefined, true),
  s('hubspot', 'HubSpot', 'work', 2, 45, ['hubspot.com'], '#ff7a59', undefined, true),
  s('godaddy', 'GoDaddy', 'work', 1, 46, ['godaddy.com'], '#1bdbdb'),
  s('cloudflare', 'Cloudflare', 'developer', 1, 47, ['cloudflare.com', 'notify.cloudflare.com'], '#f38020', undefined, true),
  s('namecheap', 'Namecheap', 'developer', 1, 48, ['namecheap.com'], '#de3723'),
  s('vercel', 'Vercel', 'developer', 2, 49, ['vercel.com'], '#000000', undefined, true),
  s('aws', 'AWS', 'developer', 1, 50, ['amazonaws.com', 'aws.amazon.com', 'signin.aws'], '#ff9900'),
  s('discord', 'Discord', 'social', 3, 51, ['discord.com', 'discordapp.com'], '#5865f2'),
  s('reddit', 'Reddit', 'social', 3, 52, ['reddit.com', 'redditmail.com'], '#ff4500', undefined, true),
  s('pinterest', 'Pinterest', 'social', 3, 53, ['pinterest.com'], '#e60023', undefined, true),
  s('telegram', 'Telegram', 'social', 3, 54, ['telegram.org'], '#26a5e4'),
  s('snapchat', 'Snapchat', 'social', 3, 55, ['snapchat.com'], '#fffc00'),
  s('tiktok', 'TikTok', 'social', 3, 56, ['tiktok.com'], '#000000', undefined, true),
  s('quora', 'Quora', 'social', 3, 57, ['quora.com', 'quoramail.com'], '#b92b27', undefined, true),
  s('medium', 'Medium', 'social', 3, 58, ['medium.com'], '#000000', undefined, true),
  s('hotstar', 'JioHotstar', 'entertainment', 4, 59, ['hotstar.com', 'jiohotstar.com'], '#0f1014'),
  s('disney', 'Disney+', 'entertainment', 4, 61, ['disneyplus.com'], '#113ccf'),
  s('steam', 'Steam', 'entertainment', 4, 62, ['steampowered.com'], '#171a21'),
  s('ebay', 'eBay', 'shopping', 4, 63, ['ebay.com', 'ebay.in'], '#e53238'),
  s('myntra', 'Myntra', 'shopping', 4, 64, ['myntra.com'], '#ff3f6c'),
  s('nykaa', 'Nykaa', 'shopping', 4, 65, ['nykaa.com'], '#fc2779'),
  s('makemytrip', 'MakeMyTrip', 'travel', 4, 66, ['makemytrip.com'], '#e7322a', undefined, true),
  s('emirates', 'Emirates', 'travel', 4, 67, ['emirates.com'], '#d71921'),
  s('indigo', 'IndiGo', 'travel', 4, 68, ['goindigo.in'], '#001b94'),
  s('upwork', 'Upwork', 'work', 2, 69, ['upwork.com'], '#14a800', undefined, true),
  s('fiverr', 'Fiverr', 'work', 2, 70, ['fiverr.com'], '#1dbf73', undefined, true),
  s('calendly', 'Calendly', 'work', 2, 71, ['calendly.com'], '#006bff', undefined, true),
  s('mailchimp', 'Mailchimp', 'work', 2, 72, ['mailchimp.com', 'intuit.com'], '#ffe01b', undefined, true),
  s('razorpay', 'Razorpay', 'money', 1, 73, ['razorpay.com'], '#0c2451', undefined, true),
  s('cred', 'CRED', 'money', 1, 74, ['cred.club'], '#1b1b1b'),
  s('linktree', 'Linktree', 'social', 3, 75, ['linktr.ee'], '#43e660', undefined, true),
  ...SERVICES_INTL,
];

// Logos available in src/data/icons.ts (Simple Icons). Services not listed here show a monogram,
// usually because the brand asked Simple Icons not to carry its logo.
const ICON_SLUG: Record<string, string> = {
  apple: 'apple', facebook: 'facebook', instagram: 'instagram', whatsapp: 'whatsapp', paypal: 'paypal', netflix: 'netflix',
  x: 'x', spotify: 'spotify', github: 'github', dropbox: 'dropbox', zoom: 'zoom', paytm: 'paytm', phonepe: 'phonepe',
  stripe: 'stripe', uber: 'uber', airbnb: 'airbnb', booking: 'bookingdotcom', notion: 'notion', shopify: 'shopify',
  zomato: 'zomato', swiggy: 'swiggy', hdfc: 'hdfcbank', icici: 'icicibank', zerodha: 'zerodha', wise: 'wise',
  revolut: 'revolut', coinbase: 'coinbase', binance: 'binance', anthropic: 'claude', figma: 'figma', atlassian: 'atlassian',
  hubspot: 'hubspot', godaddy: 'godaddy', cloudflare: 'cloudflare', namecheap: 'namecheap', vercel: 'vercel',
  discord: 'discord', reddit: 'reddit', pinterest: 'pinterest', telegram: 'telegram', snapchat: 'snapchat', tiktok: 'tiktok',
  quora: 'quora', medium: 'medium', steam: 'steam', ebay: 'ebay', emirates: 'emirates', indigo: 'indigo', upwork: 'upwork',
  fiverr: 'fiverr', calendly: 'calendly', mailchimp: 'mailchimp', razorpay: 'razorpay', linktree: 'linktree',
};

// Products that share one login with their parent.
const FAMILY: Record<string, { includes: Product[]; loginNote?: string }> = {
  amazon: {
    includes: [
      { name: 'Amazon shopping' }, { name: 'Prime Video', domains: ['primevideo.com'] },
      { name: 'Audible', icon: 'audible', domains: ['audible.com', 'audible.in', 'audible.co.uk'] },
      { name: 'Kindle' }, { name: 'Alexa' }, { name: 'Amazon Music' }, { name: 'Amazon Pay' },
    ],
    loginNote: 'One Amazon login covers shopping, Prime Video, Audible, Kindle, Alexa and Music. AWS is a separate login.',
  },
  apple: {
    includes: [{ name: 'iCloud', icon: 'icloud' }, { name: 'App Store', icon: 'appstore' }, { name: 'Apple Music', icon: 'applemusic' }, { name: 'Apple TV+' }, { name: 'Find My' }],
    loginNote: 'Your Apple Account is behind iCloud, the App Store, Apple Music, TV+ and Find My.',
  },
  microsoft: {
    includes: [{ name: 'Outlook.com' }, { name: 'OneDrive' }, { name: 'Xbox', domains: ['xbox.com'] }, { name: 'Microsoft 365' }, { name: 'Teams (personal)' }],
    loginNote: 'One Microsoft account covers Outlook.com, OneDrive, Xbox and Microsoft 365. Work or school accounts are separate.',
  },
  facebook: {
    includes: [{ name: 'Messenger', icon: 'messenger' }],
    loginNote: 'Facebook and Messenger share a login. Instagram and WhatsApp are separate, even when linked in Accounts Center.',
  },
  instagram: { includes: [{ name: 'Threads', icon: 'threads', domains: ['threads.net', 'threads.com'] }], loginNote: 'Threads signs in with your Instagram account.' },
  atlassian: { includes: [{ name: 'Jira' }, { name: 'Confluence' }, { name: 'Trello', icon: 'trello', domains: ['trello.com'] }], loginNote: 'One Atlassian account covers Jira, Confluence and Trello.' },
  adobe: { includes: [{ name: 'Acrobat' }, { name: 'Photoshop' }, { name: 'Lightroom' }, { name: 'Behance', icon: 'behance', domains: ['behance.net'] }], loginNote: 'One Adobe account covers Creative Cloud, Acrobat and Behance.' },
  uber: { includes: [{ name: 'Uber rides' }, { name: 'Uber Eats', domains: ['ubereats.com'] }], loginNote: 'Uber and Uber Eats use the same account.' },
  swiggy: { includes: [{ name: 'Food' }, { name: 'Instamart' }, { name: 'Dineout' }] },
  openai: { includes: [{ name: 'ChatGPT' }, { name: 'Sora' }, { name: 'API platform' }] },
  anthropic: { includes: [{ name: 'Claude apps' }, { name: 'Claude Console' }] },
  linkedin: { includes: [{ name: 'LinkedIn' }, { name: 'LinkedIn Learning' }, { name: 'Sales Navigator' }] },
  paytm: { includes: [{ name: 'Paytm UPI' }, { name: 'Paytm Money', domains: ['paytmmoney.com'] }] },
};

for (const svc of SERVICES) {
  svc.icon = ICON_SLUG[svc.id];
  const fam = FAMILY[svc.id];
  if (fam) { svc.includes = fam.includes; svc.loginNote = fam.loginNote; }
  svc.regions = REGION_RANK[svc.id];
}

export const SERVICE_BY_ID = new Map(SERVICES.map((x) => [x.id, x]));

/** Exact domain → service, used with suffix walking in the matcher. */
export const SERVICE_BY_DOMAIN = new Map<string, Service>();
/** Domain of an included product → that product's name, so the audit can say "Prime Video" under Amazon. */
export const PRODUCT_BY_DOMAIN = new Map<string, string>();
for (const svc of SERVICES) {
  for (const d of svc.domains) SERVICE_BY_DOMAIN.set(d, svc);
  for (const p of svc.includes ?? []) for (const d of p.domains ?? []) { SERVICE_BY_DOMAIN.set(d, svc); PRODUCT_BY_DOMAIN.set(d, p.name); }
}
