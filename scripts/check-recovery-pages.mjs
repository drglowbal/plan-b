#!/usr/bin/env node
// Checks whether the official help pages behind our recovery facts have changed.
// Run it on your own computer: `npm run check:recovery` (add `-- --update` to save the new fingerprints).
// It only reads public help pages. It never edits recovery.ts: a person reads the
// report, checks the page, and updates the facts by hand with a source.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const SRC = new URL('../src/data/recovery.ts', import.meta.url);
const STORE = new URL('../src/data/recovery-pages.json', import.meta.url);
const REPORT = new URL('../recovery-report.md', import.meta.url);
const REPORT_JSON = new URL('../recovery-report.json', import.meta.url);
const results = [];
const update = process.argv.includes('--update');

const urls = [...new Set([...readFileSync(SRC, 'utf8').matchAll(/(?:url|recoverUrl):\s*'(https:\/\/[^']+)'/g)].map((m) => m[1]))];
const store = existsSync(STORE) ? JSON.parse(readFileSync(STORE, 'utf8')) : {};
const KEYWORDS = /\b(recover|recovery|verify|verification|identity|government id|photo id|selfie|backup code|recovery key|trusted|phone number|waiting period|days|can't|cannot|unable)\b/i;

const text = (html) => html
  .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<nav[\s\S]*?<\/nav>|<header[\s\S]*?<\/header>|<footer[\s\S]*?<\/footer>/gi, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"')
  .replace(/\s+/g, ' ').trim();

const lines = [`# Recovery page check, ${new Date().toISOString().slice(0, 10)}`, '', 'Pages marked CHANGED need a person to read them and compare with src/data/recovery.ts.', ''];
let changed = 0, failed = 0;
for (const url of urls) {
  try {
    const res = await fetch(url, { headers: { 'user-agent': 'plan-b-recovery-check (open source; reads public help pages)' }, redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = text(await res.text());
    const hash = createHash('sha256').update(body).digest('hex').slice(0, 16);
    const before = store[url]?.hash;
    const status = !before ? 'NEW' : before === hash ? 'same' : 'CHANGED';
    if (status !== 'same') {
      changed++;
      const hints = body.split(/(?<=[.!?])\s+/).filter((s) => s.length < 300 && KEYWORDS.test(s)).slice(0, 8);
      lines.push(`## ${status}: ${url}`, '', ...hints.map((h) => `- ${h}`), '');
      results.push({ url, status, hash, hints });
    }
    if (update) store[url] = { hash, checked: new Date().toISOString().slice(0, 10) };
    console.log(`${status.padEnd(7)} ${url}`);
  } catch (e) {
    failed++;
    lines.push(`## COULD NOT LOAD: ${url}`, '', `- ${e.message}. Open it in a browser and check by hand.`, '');
    results.push({ url, status: 'failed', error: e.message });
    console.log(`failed  ${url} (${e.message})`);
  }
}
writeFileSync(REPORT, lines.join('\n'));
writeFileSync(REPORT_JSON, JSON.stringify({ checked: new Date().toISOString(), pages: urls.length, results }, null, 2) + '\n');
if (update) writeFileSync(STORE, JSON.stringify(store, null, 2) + '\n');
console.log(`\n${urls.length} pages, ${changed} new or changed, ${failed} failed. Report: recovery-report.md and recovery-report.json${update ? '. Fingerprints saved.' : ''}`);
