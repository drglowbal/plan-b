# Hosting Plan B on ChatGPT Sites at plan-b.glowbal.in

Plan B is a static site. `npm run build` writes it to `dist/`: one prerendered `index.html` per page (`/guide/amazon/index.html`, `/locked-out/index.html` and so on), plus `sitemap.xml`, `robots.txt`, `llms.txt`, `sw.js` and the PWA manifest. It needs no server code and no rewrite rules.

Sites does not register domains. Each Site connects its own domain or subdomain, and you add the DNS records it shows at your DNS provider (Cloudflare for glowbal.in).

## Prompt 1: ChatGPT (deploy)

Paste into a new ChatGPT chat:

```
@Sites Deploy this existing project as a new website named "Plan B".

Source: GitHub repo https://github.com/drglowbal/plan-b, branch main.
It is a static Vite + TypeScript app with no server code.
- Build with Node 20 or newer: npm ci && npm run build
- Publish the dist/ folder as the site root, so dist/index.html is served at /
- Every page is a real folder with its own index.html (for example /guide/amazon/ and /locked-out/), so serve folders with their index.html and keep trailing slashes. No single-page rewrite is needed
- Serve robots.txt, sitemap.xml, llms.txt, sw.js and manifest.webmanifest from the root as they are
- Don't change the app's code. Don't add analytics, trackers, cookies, third-party scripts, a database or sign-in: the app promises users that nothing leaves their browser
- Make the site public

Before deploying, check that the home page asks "What would you lose if your email locked you out tomorrow?", that "Tick my apps" then "See my report" shows a lockout report, that /locked-out/ lists recovery pages, that "Scan my email" then "Try it with a sample inbox" finds accounts, and that the browser console has no errors. Save a version for my review before deploying.

After I approve and it is live, connect the custom domain plan-b.glowbal.in: open the site settings, choose Add domain, enter plan-b.glowbal.in, and show me the exact DNS records (type, name, value) to add at Cloudflare for glowbal.in.
```

## Prompt 2: Cloudflare (DNS)

Paste into Cloudflare's AI assistant on the glowbal.in zone, after filling in the values ChatGPT Sites shows you:

```
In my Cloudflare zone glowbal.in, add these two DNS records for my new site at plan-b.glowbal.in, which is hosted on ChatGPT Sites:

1. Type: <TYPE FROM SITES, e.g. CNAME>  Name: plan-b  Target/value: <VALUE FROM SITES>  Proxy status: DNS only (grey cloud)  TTL: Auto
2. Type: TXT  Name: <TXT NAME FROM SITES>  Content: <TXT VALUE FROM SITES>  TTL: Auto

Don't change or delete any other record, including the root glowbal.in, www and the MX/email records. If a record named plan-b already exists, show it to me and ask before replacing it. When done, list both records as saved.
```

Keep the first record on DNS only so ChatGPT Sites can issue its own certificate. If Sites says a proxied record is fine, you can switch it to proxied later.

## Then

Wait a few minutes and refresh the domain status in Sites. If it stays pending, compare both records again, character for character. For later updates, merge to `main` and ask the same ChatGPT chat to rebuild and redeploy from `main`.

## Prompt 3: ChatGPT (redeploy after a merge)

Paste into the same ChatGPT chat that deployed the site:

```
@Sites Rebuild and redeploy my "Plan B" site (plan-b.glowbal.in) from the latest main branch of https://github.com/drglowbal/plan-b.

Same settings as before: Node 20 or newer, npm ci && npm run build, publish dist/ as the site root, serve folders with their index.html, no rewrites. Don't change the app's code, and don't add analytics, trackers, cookies, third-party scripts, a database or sign-in.

Before going live, check these and show me a preview:
- /locked-out/ shows a grid of accounts. Picking one opens four tabs: Steps, Your case, Write to support, Ask AI. Typing a name in Write to support fills it into the message.
- /guide/apple/ shows one step at a time with "Done, next step", a "What's a Recovery Contact?" answer and a small drawing of where to tap.
- /fix/, /kit/, /vault/, /independence/ and /toolkit/ all load. Ticking apps on /pick/ makes /fix/ show a list.
- The browser console has no errors, and the network tab shows no requests to other sites.

Keep the custom domain plan-b.glowbal.in as it is. Don't change DNS.
```

Returning visitors get the new version on their next visit: the service worker cache name changes with each release.
