import { describe, expect, it } from 'vitest';
import { menuPathOf, termsIn } from '../src/data/explain';
import { messages, aiPrompt } from '../src/ui/lockedout';

describe('step help', () => {
  it('reads a tap path from a step', () => {
    expect(menuPathOf('On iPhone, open Settings, tap your name, then Sign-In & Security.')).toMatchObject({ kind: 'phone', crumbs: ['Settings', 'your name', 'Sign-In & Security'] });
    expect(menuPathOf('Sign in at account.microsoft.com and open Your info, then Account info.')).toMatchObject({ kind: 'web', place: 'account.microsoft.com', crumbs: ['Your info', 'Account info'] });
    expect(menuPathOf('In Accounts Center, choose Your information and permissions, then Download your information.')?.crumbs).toEqual(['Accounts Center', 'Your information and permissions', 'Download your information']);
    expect(menuPathOf('Withdraw any balance to your bank.')).toBeNull();
  });
  it('explains the words people may not know', () => {
    expect(termsIn('Set up a Recovery Contact, or a Recovery Key if you prefer.').map((t) => t.id)).toEqual(['recovery-contact', 'recovery-key']);
    expect(termsIn('Add a passkey').map((t) => t.id)).toContain('passkey');
  });
});

describe('locked out helpers', () => {
  const p = { id: 'apple', name: 'Apple Account', url: 'https://iforgot.apple.com', ready: [], how: [], sources: [{ label: 'x', url: 'https://support.apple.com/en-us/102656' }] };
  it('fills the support message from the answers', () => {
    const m = messages(p, { name: 'Sam', email: 'sam@example.com', reason: 'hacked', haves: ['id'], since: 'Monday' });
    expect(m[0].body).toContain('Someone else changed my password or email');
    expect(m[0].body).toContain('A government ID');
    expect(m.map((x) => x.id)).toEqual(['help', 'hacked', 'appeal', 'followup']);
  });
  it('leaves brackets when answers are empty', () => {
    expect(messages(p, { name: '', email: '', reason: 'email', haves: [], since: '' })[0].body).toContain('[your full name]');
  });
  it('keeps the AI prompt free of personal details and points to official pages', () => {
    const a = aiPrompt(p, { reason: 'phone', haves: ['device'] });
    expect(a).toContain('https://iforgot.apple.com');
    expect(a).not.toContain('@');
  });
});

import { detectRegion, regionOrder } from '../src/data/region';
describe('region order', () => {
  it('reads the region from time zone, then language', () => {
    expect(detectRegion('Asia/Kolkata', [])).toBe('in');
    expect(detectRegion('Europe/Berlin', [])).toBe('eu');
    expect(detectRegion('America/New_York', [])).toBe('us');
    expect(detectRegion('Asia/Dubai', ['en-GB'])).toBe('eu');
    expect(detectRegion('Asia/Dubai', ['ar'])).toBe('global');
  });
  it('puts services popular in the region first and keeps the old order without data', () => {
    expect(regionOrder({ rank: 7 }, 'in')).toBe(7);
    expect(regionOrder({ rank: 7, regions: { in: 2 } }, 'in')).toBe(2);
    expect(regionOrder({ rank: 7, regions: { us: 1 } }, 'in')).toBeGreaterThan(100);
  });
});

import { inRegion } from '../src/data/region';
describe('region filter', () => {
  it('hides services tagged only for other regions', () => {
    expect(inRegion({ regions: { in: 13 } }, 'eu')).toBe(false);
    expect(inRegion({ regions: { in: 13 } }, 'in')).toBe(true);
    expect(inRegion({ regions: { in: 13 } }, 'global')).toBe(true);
    expect(inRegion({ regions: { global: 1 } }, 'us')).toBe(true);
    expect(inRegion({}, 'us')).toBe(true);
  });
});
