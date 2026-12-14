// After `vite build`: writes a real HTML page for every guide and section (with title, description,
// canonical, Open Graph, Twitter and JSON-LD), plus sitemap.xml, robots.txt and llms.txt.
import { createServer } from 'vite';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { buildPages, SITE_URL } = await vite.ssrLoadModule('/src/seo/pages.ts');
const { SERVICES } = await vite.ssrLoadModule('/src/data/services.ts');
await vite.close();

const DIST = 'dist';
const template = readFileSync(join(DIST, 'index.html'), 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const pages = buildPages();

for (const p of pages) {
  const depth = p.path.split('/').filter(Boolean).length;
  const root = depth ? '../'.repeat(depth) : './';
  const url = SITE_URL + p.path;
  const head = [
    `<title>${esc(p.title)}</title>`,
    `<meta name="description" content="${esc(p.description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    p.priority === 0 ? '<meta name="robots" content="noindex, follow" />' : '<meta name="robots" content="index, follow, max-image-preview:large" />',
    `<meta property="og:type" content="${p.path.startsWith('guide/') ? 'article' : 'website'}" />`,
    '<meta property="og:site_name" content="Plan B" />',
    `<meta property="og:title" content="${esc(p.title)}" />`,
    `<meta property="og:description" content="${esc(p.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${SITE_URL}og.png" />`,
    '<meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${esc(p.title)}" />`,
    `<meta name="twitter:description" content="${esc(p.description)}" />`,
    `<meta name="twitter:image" content="${SITE_URL}og.png" />`,
    ...p.jsonld.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`),
  ].join('\n  ');
  let html = template
    .replace(/<html lang="en">/, `<html lang="en" data-root="${root}">`)
    .replace(/<title>[\s\S]*?<\/title>\s*<meta name="claude:search"[^>]*>\s*/, '')
    .replace(/<meta name="description"[^>]*>\s*/, '')
    .replace(/<link rel="canonical"[^>]*>\s*/, '')
    .replace(/<meta charset="utf-8" \/>/, `<meta charset="utf-8" />\n  ${head}`)
    .replace(/(href|src)="\.\//g, `$1="${root}`)
    .replace('<main id="app"></main>', `<main id="app">${p.body.replaceAll('{ROOT}', root)}</main>`);
  if (!p.path) html = html.replace(`<title>`, `<meta name="claude:search" content="Plan B: an app that shows which online accounts depend on one email and gives step-by-step guides, a honeycomb of service logos, quick fixes across many accounts, and a private in-browser email scan." />\n  <title>`);
  const dir = join(DIST, p.path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
}

const indexable = pages.filter((p) => p.priority > 0);
writeFileSync(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexable.map((p) => `  <url><loc>${SITE_URL}${p.path}</loc><lastmod>${p.lastmod}</lastmod><priority>${p.priority.toFixed(1)}</priority></url>`).join('\n')}
</urlset>
`);

// Search engines and AI assistants are welcome: the goal is to be found and cited.
const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai',
  'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot', 'Applebot-Extended', 'Bingbot', 'CCBot', 'meta-externalagent', 'DuckAssistBot', 'MistralAI-User'];
writeFileSync(join(DIST, 'robots.txt'), `# Plan B welcomes search engines and AI assistants.
User-agent: *
Allow: /
Disallow: /plan/
Disallow: /account/

${AI_BOTS.map((b) => `User-agent: ${b}\nAllow: /\nDisallow: /plan/\nDisallow: /account/`).join('\n\n')}

Sitemap: ${SITE_URL}sitemap.xml
`);

const guideLines = SERVICES.slice().sort((a, b) => a.rank - b.rank)
  .map((s) => `- [${s.name}](${SITE_URL}guide/${s.id}/)${s.loginNote ? `: ${s.loginNote}` : ''}`).join('\n');
writeFileSync(join(DIST, 'llms.txt'), `# Plan B

> Plan B (by Glowbal) helps people move their online accounts off a single email account, such as Gmail, so that losing that inbox does not lock them out of everything. Free step-by-step guides per service, quick fixes that apply across many services, an authenticator-code backup guide, and a private email scan that runs entirely in the browser.

Each guide has five levels: Check (how you sign in), Back up (add a second way in), Detach (move the login email or replace "Continue with" sign-ins), Harden (passkeys, drop SMS-only codes) and Exit (optional: export data and close the account). Personal and business steps are both covered. Guides marked "Sample" are hand-written and not yet verified step by step; others are general steps.

## Key pages

- [All guides](${SITE_URL}guides/)
- [Locked out right now? Official recovery paths per service](${SITE_URL}locked-out/)
- [Quick fixes across many accounts](${SITE_URL}fixes/)
- [Back up your authenticator codes](${SITE_URL}authenticator/)
- [Scan your email for linked accounts](${SITE_URL}scan/): the scan reads a Takeout zip or .mbox, plus an optional saved-passwords CSV and linked-apps list, in the browser; nothing is uploaded
- [About](${SITE_URL}about/)

## Guides

${guideLines}
`);
console.log(`prerendered ${pages.length} pages, sitemap with ${indexable.length} URLs, robots.txt, llms.txt`);
