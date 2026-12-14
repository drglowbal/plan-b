import { describe, it, expect } from 'vitest';
import { classify } from '../src/engine/classify';
import { createVault, seal, unseal, passphraseProblem } from '../src/engine/vault';
import { buildActions, accountFixed, riskOf, addSnapshot, riskReduced, type AccountRef } from '../src/data/actions';
import { SERVICE_BY_ID } from '../src/data/services';
import { PASSKEYS } from '../src/data/passkeys';

const sig = (subject: string, from = 'X <a@example.com>') => (classify({ from, subject }, { skipPromotions: true }) as { signal: string }).signal;
const u = (p: string) => '/' + p;
const acc = (id: string, viaSso = false): AccountRef => { const s = SERVICE_BY_ID.get(id)!; return { id, name: s.name, service: s, viaSso, tier: s.tier }; };

describe('smarter scan signals', () => {
  it('spots recovery and 2-step changes', () => {
    expect(sig('Your recovery email was changed')).toBe('recovery');
    expect(sig('Your phone number has been updated')).toBe('recovery');
    expect(sig('Two-factor authentication is now enabled')).toBe('twofa');
    expect(sig('A passkey was added to your account')).toBe('twofa');
    expect(sig('Your order has shipped')).toBe('receipt');
  });
  it('spots other providers\' sign-in alerts', () => {
    const m = classify({ from: 'Apple <noreply@email.apple.com>', subject: 'You used your Apple ID to sign in to Acme Notes with Apple' }, { skipPromotions: true }) as { signal: string; ssoApp?: string };
    expect(m.signal).toBe('sso');
    expect(m.ssoApp).toBe('Acme Notes');
  });
});

describe('fix it', () => {
  it('puts the inbox first and riskiest accounts next', () => {
    const acts = buildActions([acc('netflix'), acc('github'), acc('notion', true)], u);
    expect(acts[0].account).toBe('_inbox');
    const order = [...new Set(acts.map((a) => a.account))].filter((x) => x !== '_inbox');
    expect(order[0]).toBe('notion'); // signs in with the mail account
    expect(order[1]).toBe('github'); // dead end without a backup
    expect(acts.some((a) => a.key === 'notion:sso')).toBe(true);
    expect(acts.some((a) => a.key === 'github:codes')).toBe(true);
  });
  it('only suggests passkeys where the directory lists them', () => {
    const keys = buildActions([acc('github'), acc('irctc')], u).map((a) => a.key);
    expect(keys).toContain('github:passkey');
    expect(keys).not.toContain('irctc:passkey');
    for (const id of Object.keys(PASSKEYS)) expect(SERVICE_BY_ID.has(id)).toBe(true);
  });
  it('scores progress and history', () => {
    const accs = [acc('github'), acc('netflix')];
    const before = riskOf(accs, () => false);
    const done = new Set(buildActions([accs[0]], u).map((a) => a.key));
    const after = riskOf(accs, (a) => accountFixed(a, done, u));
    expect(after.risk).toBeLessThan(before.risk);
    expect(after.deadEnds).toBe(before.deadEnds - 1);
    let h = addSnapshot([], { date: '2026-12-01', total: 2, deadEnds: before.deadEnds, risk: before.risk, maxRisk: before.maxRisk });
    h = addSnapshot(h, { date: '2026-12-14', total: 2, deadEnds: after.deadEnds, risk: after.risk, maxRisk: after.maxRisk });
    h = addSnapshot(h, { date: '2026-12-14', total: 2, deadEnds: after.deadEnds, risk: after.risk, maxRisk: after.maxRisk });
    expect(h).toHaveLength(2);
    expect(riskReduced(h)).toBeGreaterThan(0);
  });
});

describe('vault', () => {
  it('round-trips and rejects a wrong passphrase', async () => {
    const v = await createVault('correct horse battery', 1000);
    v.entries.push({ id: '1', label: 'Test', secret: 'code-1 code-2', updated: '2026-12-14' });
    const sealed = await seal(v);
    expect(JSON.stringify(sealed)).not.toContain('code-1');
    const back = await unseal(sealed, 'correct horse battery');
    expect(back.entries[0].secret).toBe('code-1 code-2');
    await expect(unseal(sealed, 'wrong passphrase!!')).rejects.toThrow(/Wrong passphrase/);
  });
  it('asks for a long passphrase', () => {
    expect(passphraseProblem('short')).toBeTruthy();
    expect(passphraseProblem('four random words here')).toBeNull();
  });
});
