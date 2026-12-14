import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MboxScanner, decodeWords } from '../src/engine/mbox';
import { runAudit } from '../src/engine/audit';
import { classify, registrableDomain } from '../src/engine/classify';

describe('mbox scanner', () => {
  it('splits messages, ignores body lines that start with From, survives tiny chunks', () => {
    const text = readFileSync('public/sample-inbox.txt', 'utf8');
    const whole: string[] = [];
    const a = new MboxScanner((h) => whole.push(h.subject));
    a.push(text); a.end();
    const chunked: string[] = [];
    const b = new MboxScanner((h) => chunked.push(h.subject));
    for (let i = 0; i < text.length; i += 7) b.push(text.slice(i, i + 7));
    b.end();
    expect(whole.length).toBe(1500);
    expect(chunked).toEqual(whole);
  });
  it('unfolds headers and decodes encoded words', () => {
    expect(decodeWords('=?UTF-8?B?U3BvdGlmeQ==?=')).toBe('Spotify');
    expect(decodeWords('=?utf-8?Q?Caf=C3=A9_menu?=')).toBe('Café menu');
    const got: Record<string, string>[] = [];
    const s = new MboxScanner((h) => got.push(h));
    s.push('From 1@xxx Mon Jan 01 10:00:00 +0000 2024\nSubject: long\n  subject line\nFrom: A <a@b.com>\n\nbody\n');
    s.end();
    expect(got[0].subject).toBe('long subject line');
  });
});

describe('classifier', () => {
  it('handles two-level suffixes', () => {
    expect(registrableDomain('alerts.irctc.co.in')).toBe('irctc.co.in');
    expect(registrableDomain('mail.notion.so')).toBe('notion.so');
  });
  it('skips spam and reads provider SSO alerts', () => {
    expect(classify({ 'x-gmail-labels': 'Spam', from: 'x@y.com' }, { skipPromotions: true })).toMatchObject({ skipped: true, reason: 'spam' });
    expect(classify({ from: 'Google <no-reply@accounts.google.com>', subject: 'Notion was granted access to your Google Account' }, { skipPromotions: true }))
      .toMatchObject({ signal: 'sso', ssoApp: 'Notion' });
  });
});

describe('full audit', () => {
  it('finds the expected accounts from the sample', async () => {
    const buf = readFileSync('public/sample-inbox.txt');
    const file = new File([buf], 'sample.mbox');
    const { findings, stats } = await runAudit([file], { skipPromotions: true }, () => {});
    const names = findings.map((f) => f.name);
    for (const n of ['HDFC Bank', 'PayPal', 'GitHub', 'Zerodha', 'Notion', 'Canva', 'Fancy Notes App', 'Little Tea Shop', 'Acme CRM', 'Old Forum', 'Spotify'])
      expect(names).toContain(n);
    expect(names).not.toContain('Lottery');
    expect(names).not.toContain('Dealsdaily');
    expect(stats.skipped.spam).toBeGreaterThan(0);
    expect(findings[0].tier).toBe(1);
    console.log(findings.map((f) => `${f.tier} ${f.name} risk=${f.risk} ${f.confidence} ${JSON.stringify(f.signals)}`).join('\n'));
    console.log(stats);
  });
});

describe('subject rules', () => {
  const sig = (subject: string) => (classify({ from: 'X <a@example.com>', subject }, { skipPromotions: true }) as { signal: string }).signal;
  it.each([
    ['Your Stripe account is ready', 'welcome'],
    ['[Cloudflare] Email address verification', 'verify'],
    ['[GitHub] Please verify your device', 'signin'],
    ['Your Swiggy order summary', 'receipt'],
    ['Your Amazon.in order #403-1234567 has been placed', 'receipt'],
    ['You have done a UPI txn. Check details!', 'receipt'],
    ['Amazon password assistance', 'reset'],
    ['Kite login from a new device', 'signin'],
    ['Here is your LinkedIn verification code', 'otp'],
    ['Dinner on Saturday?', 'mail'],
  ])('%s -> %s', (subject, expected) => expect(sig(subject)).toBe(expected));
});

describe('product families', () => {
  it('files Prime Video mail under Amazon and names the product', async () => {
    const mbox = [
      'From 1@xxx Mon Jan 01 10:00:00 +0000 2024', 'From: Prime Video <no-reply@primevideo.com>', 'Subject: Your Prime Video receipt', 'Date: Mon, 01 Jan 2024 10:00:00 +0000', '', 'x',
      'From 2@xxx Mon Jan 01 10:00:00 +0000 2024', 'From: Friend <friend@outlook.com>', 'Subject: Welcome to my party', 'Date: Mon, 01 Jan 2024 10:00:00 +0000', '', 'x', '',
    ].join('\n');
    const { findings } = await runAudit([new File([mbox], 'a.mbox')], { skipPromotions: true }, () => {});
    expect(findings.map((f) => f.name)).toEqual(['Amazon']);
    expect(findings[0].products).toEqual(['Prime Video']);
  });
});
