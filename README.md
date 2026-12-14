# Plan B

**What would you lose if your email locked you out tomorrow?**

Most apps reset your password by email. Lose that inbox and you can lose your bank, your phone backups and your work tools with it, and some services say plainly that they can't help you without it. Plan B shows you which of your accounts depend on your inbox, which have no way back, and how to fix each one.

Live at [plan-b.glowbal.in](https://plan-b.glowbal.in). Made by Glowbal.

## What it does

- **Lockout report.** Tick the apps you use, or scan a copy of your mail. Plan B counts the accounts that depend on your inbox and groups them by what happens if you lose it: gone with the inbox, dead end without a backup, way back if set up, or ID check possible.
- **Recovery facts.** Each service's ways back (phone or device, recovery codes, ID or support review) and its stated limits, taken from its own help pages and linked. Anything we haven't confirmed shows as "not checked yet".
- **Hidden chains.** Accounts that hold the keys to others, such as authenticator codes synced to your mail account, or the domain registrar behind your email.
- **Locked out right now.** The official recovery page for each service, what to have ready, and what it says it can't do.
- **Guides and quick fixes.** Step-by-step moves for each service (check, back up, detach, harden, exit), with Personal and Business tracks.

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
