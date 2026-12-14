import { describe, it, expect } from 'vitest';
import { RECOVERY, verdictFor, waysBack } from '../src/data/recovery';
import { SERVICE_BY_ID } from '../src/data/services';

describe('recovery facts', () => {
  it('every fact names a known service and has a source', () => {
    for (const [id, r] of Object.entries(RECOVERY)) {
      expect(SERVICE_BY_ID.has(id)).toBe(true);
      expect(r.sources.length).toBeGreaterThan(0);
      for (const s of r.sources) expect(s.url).toMatch(/^https:\/\//);
    }
  });
  it('sorts accounts into verdicts', () => {
    expect(verdictFor('notion', true)).toBe('gone');
    expect(verdictFor('github', false)).toBe('deadend');
    expect(verdictFor('apple', false)).toBe('ifsetup');
    expect(verdictFor('coinbase', false)).toBe('human');
    expect(verdictFor('hdfc', false)).toBe('unknown');
    expect(waysBack(RECOVERY.apple)).toBe(3);
  });
});
