// Services that offer passkey sign-in, from passkeys.directory (a community index run by 1Password), checked 2026-12.
// "mfa" means the passkey can also be used as a second step. Contributions welcome: link the service's own help page.
export const PASSKEY_SOURCE = { label: 'passkeys.directory', url: 'https://passkeys.directory/' };
export const PASSKEYS: Record<string, { mfa?: boolean }> = {
  amazon: {}, apple: {}, microsoft: { mfa: true }, facebook: {}, whatsapp: {}, paypal: {}, linkedin: {}, x: {},
  github: { mfa: true }, dropbox: { mfa: true }, stripe: { mfa: true }, uber: {}, notion: {}, canva: {}, adobe: {},
  shopify: {}, wise: { mfa: true }, coinbase: { mfa: true }, binance: {}, atlassian: {}, hubspot: {}, vercel: {},
  discord: { mfa: true }, reddit: {}, tiktok: {}, ebay: {}, snapchat: {},
};
