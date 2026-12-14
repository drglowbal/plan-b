import { describe, it, expect } from 'vitest';
import { SERVICES, SERVICE_BY_ID, CATEGORY_LABEL } from '../src/data/services';
import { RECOVERY_INTL, PASSKEYS_INTL } from '../src/data/recovery-intl';

describe('US, EU and global services', () => {
  it('has unique ids and labelled categories', () => {
    expect(new Set(SERVICES.map((s) => s.id)).size).toBe(SERVICES.length);
    for (const s of SERVICES) expect(CATEGORY_LABEL[s.category]).toBeTruthy();
  });
  it('tags every service with at least one region', () => {
    for (const s of SERVICES) expect(Object.keys(s.regions ?? {}).length, s.id).toBeGreaterThan(0);
  });
  it('cites official https sources for every new recovery fact', () => {
    for (const [id, r] of Object.entries(RECOVERY_INTL)) {
      expect(SERVICE_BY_ID.has(id), id).toBe(true);
      expect(r.recoverUrl).toMatch(/^https:\/\//);
      expect(r.sources.length, id).toBeGreaterThan(0);
    }
    for (const id of Object.keys(PASSKEYS_INTL)) expect(SERVICE_BY_ID.has(id), id).toBe(true);
  });
  it('covers the main US and EU services', () => {
    for (const id of ['chase', 'venmo', 'logingov', 'irs', 'verizon', 'revolut', 'monzo', 'n26', 'govuk', 'digid']) expect(RECOVERY_INTL[id], id).toBeTruthy();
  });
});
