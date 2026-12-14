# Plan B

**What would you lose if your email locked you out tomorrow?**

Most apps reset your password by email. Lose that inbox and you can lose your bank, your phone backups and your work tools with it, and some services say plainly that they can't help you without it. Plan B shows you which of your accounts depend on your inbox, which have no way back, and how to fix each one.

Live at [plan-b.glowbal.in](https://plan-b.glowbal.in). Made by Glowbal.

## What it does

- **Lockout report.** Tick the apps you use, or scan a copy of your mail. Plan B counts the accounts that depend on your inbox and groups them by what happens if you lose it: gone with the inbox, dead end without a backup, way back if set up, or ID check possible.
- **Recovery facts.** Each service's ways back (phone or device, recovery codes, ID or support review) and its stated limits, taken from its own help pages and linked. Anything we haven't confirmed shows as "not checked yet".
- **Hidden chains.** Accounts that hold the keys to others, such as authenticator codes synced to your mail account, or the domain registrar behind your email.
- **Locked out right now.** Pick the account and get four tabs: the official steps, what strengthens your case (and mistakes to avoid), copy-ready messages to support (help, hacked, appeal, follow-up), and a prompt to paste into your own AI assistant. Nothing you type is saved or sent.
- **Guided steps.** Each guide goes one step at a time, with plain-language "What's this?" help (Recovery Contact, passkey, recovery codes and more) and a simple drawing of where to tap. No copied screenshots.
- **Fix it.** Your report as a to-do list, riskiest first, with ticks and a "risk reduced" score kept on your device.
- **Emergency kit.** One printable page (or PDF) with recovery pages, your accounts and space for codes.
- **Vault.** Backup codes encrypted in the browser (AES-256, PBKDF2 600k), never uploaded. Lose the passphrase and it can't be opened.
- **Independent email.** Set up an address you control, then tick off moving each account, with letters to copy.
- **Your toolkit.** Password manager, passkeys and security keys, an authenticator that doesn't sync to your mail, backups. Plain links, no affiliates.
- **Your region first.** Popular services for your region come first, worked out from the browser's time zone. You can change it.
- **Browser extension** (`extension/`). Marks "Continue with" buttons so you notice new dependencies.

## Private by design

Everything runs in your browser. The mail scan reads a Takeout `.zip` or `.mbox` file locally, looks only at the sender, subject and date of each message, and never uploads anything. There is no server, no account, no analytics and no third-party script, and the page's security policy blocks connections to any other site. No mail-provider API is used.

## Run it

```bash
npm install
npm run dev     # local dev server
npm test        # engine and data tests
npm run build   # static site in dist/
```

`dist/` is a plain static site with one prerendered page per route, plus `sitemap.xml`, `robots.txt` and `llms.txt`. Host it anywhere. See `docs/hosting-chatgpt-sites.md` for the setup we use.

## Help wanted

The most useful contribution is a **recovery fact**: what a service lets you do if you lose access to your email, with a link to its own help page. Open an issue with the "Recovery fact" form, or edit `src/data/recovery.ts` and send a pull request. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Layout

| Path | What it is |
| --- | --- |
| `src/config.ts` | Brand name, domain, tagline, disclaimer. |
| `src/data/recovery.ts` | Sourced recovery facts per service. |
| `src/data/services.ts` | Known services, their domains, category and risk tier. |
| `src/data/guides.ts`, `patterns.ts` | Step-by-step guides and quick fixes shared across services. |
| `src/engine/` | Streaming zip and mbox reader, classifier, scoring. Runs in a Web Worker. |
| `src/ui/` | Report, honeycomb and shared UI. |
| `src/seo/pages.ts`, `scripts/prerender.mjs` | Static pages for search engines. |
| `scripts/make-sample-mbox.mjs` | Generates the synthetic sample inbox. It contains no real mail. |

## Licence

Code: [AGPL-3.0](LICENSE). The names "Plan B by Glowbal" and "Glowbal" and the Plan B logo are not covered by the licence; please use your own name and logo for a fork. Service logos come from [Simple Icons](https://simpleicons.org) (CC0) and remain trademarks of their owners. Plan B is independent and not affiliated with or endorsed by any service it describes.
