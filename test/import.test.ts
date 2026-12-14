import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { deflateRawSync, crc32 } from 'node:zlib';
import { runAudit } from '../src/engine/audit';
import { listZip } from '../src/engine/zip';
import { parseCsv, parseSavedLogins, parseLinkedApps } from '../src/engine/sources';

// Tiny zip writer for tests. zip64: true writes ZIP64 extra fields and end records,
// the way Takeout does for exports over 4 GB.
function makeZip(files: { name: string; data: Buffer; store?: boolean }[], zip64 = false): Buffer {
  const locals: Buffer[] = [];
  const cens: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, 'utf8');
    const body = f.store ? f.data : deflateRawSync(f.data);
    const method = f.store ? 0 : 8;
    const crc = crc32(f.data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(zip64 ? 45 : 20, 4); lh.writeUInt16LE(0x800, 6);
    lh.writeUInt16LE(method, 8); lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(zip64 ? 0xffffffff : body.length, 18); lh.writeUInt32LE(zip64 ? 0xffffffff : f.data.length, 22);
    lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
    locals.push(lh, name, body);
    const extra = zip64 ? Buffer.alloc(4 + 24) : Buffer.alloc(0);
    if (zip64) {
      extra.writeUInt16LE(1, 0); extra.writeUInt16LE(24, 2);
      extra.writeBigUInt64LE(BigInt(f.data.length), 4); extra.writeBigUInt64LE(BigInt(body.length), 12); extra.writeBigUInt64LE(BigInt(offset), 20);
    }
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(45, 4); ch.writeUInt16LE(zip64 ? 45 : 20, 6); ch.writeUInt16LE(0x800, 8);
    ch.writeUInt16LE(method, 10); ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(zip64 ? 0xffffffff : body.length, 20); ch.writeUInt32LE(zip64 ? 0xffffffff : f.data.length, 24);
    ch.writeUInt16LE(name.length, 28); ch.writeUInt16LE(extra.length, 30);
    ch.writeUInt32LE(zip64 ? 0xffffffff : offset, 42);
    cens.push(ch, name, extra);
    offset += 30 + name.length + body.length;
  }
  const cd = Buffer.concat(cens);
  const end: Buffer[] = [];
  if (zip64) {
    const z = Buffer.alloc(56);
    z.writeUInt32LE(0x06064b50, 0); z.writeBigUInt64LE(44n, 4); z.writeUInt16LE(45, 12); z.writeUInt16LE(45, 14);
    z.writeBigUInt64LE(BigInt(files.length), 24); z.writeBigUInt64LE(BigInt(files.length), 32);
    z.writeBigUInt64LE(BigInt(cd.length), 40); z.writeBigUInt64LE(BigInt(offset), 48);
    const loc = Buffer.alloc(20);
    loc.writeUInt32LE(0x07064b50, 0); loc.writeBigUInt64LE(BigInt(offset + cd.length), 8); loc.writeUInt32LE(1, 16);
    end.push(z, loc);
  }
  const e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0);
  e.writeUInt16LE(zip64 ? 0xffff : files.length, 8); e.writeUInt16LE(zip64 ? 0xffff : files.length, 10);
  e.writeUInt32LE(zip64 ? 0xffffffff : cd.length, 12); e.writeUInt32LE(zip64 ? 0xffffffff : offset, 16);
  return Buffer.concat([...locals, cd, ...end, e]);
}

const sample = readFileSync('public/sample-inbox.txt');
const opts = { skipPromotions: true };
const summary = (fs: { name: string; tier: number; confidence: string }[]) => fs.map((f) => `${f.tier}|${f.name}|${f.confidence}`);

describe('Takeout zip import', () => {
  it('reads the mbox straight out of a Takeout zip and matches a plain mbox scan', async () => {
    const plain = await runAudit([new File([sample], 'All mail.mbox')], opts, () => {});
    const zip = makeZip([
      { name: 'Takeout/archive_browser.html', data: Buffer.from('<html></html>'), store: true },
      { name: 'Takeout/Mail/All mail Including Spam and Trash.mbox', data: sample },
      { name: 'Takeout/Mail/User Settings/Filters.xml', data: Buffer.from('<feed/>') },
    ]);
    const fromZip = await runAudit([new File([zip], 'takeout-20261213T000000Z-001.zip')], opts, () => {});
    expect(fromZip.stats.scanned).toBe(1500);
    expect(fromZip.stats.mailFiles).toBe(1);
    expect(summary(fromZip.findings)).toEqual(summary(plain.findings));
  });

  it('handles ZIP64 records and stored entries', async () => {
    const zip = makeZip([{ name: 'Takeout/Mail/Inbox.mbox', data: sample, store: true }], true);
    const entries = await listZip(new File([zip], 'a.zip'));
    expect(entries[0]).toMatchObject({ name: 'Takeout/Mail/Inbox.mbox', size: sample.length, method: 0 });
    const r = await runAudit([new File([zip], 'takeout-002.zip')], opts, () => {});
    expect(r.stats.scanned).toBe(1500);
  });

  it('notes a split zip without mail and rejects a broken zip clearly', async () => {
    const photos = makeZip([{ name: 'Takeout/Google Photos/a.json', data: Buffer.from('{}') }]);
    const mail = makeZip([{ name: 'Takeout/Mail/All mail.mbox', data: sample }]);
    const r = await runAudit([new File([photos], 'takeout-001.zip'), new File([mail], 'takeout-002.zip')], opts, () => {});
    expect(r.notes?.[0]).toMatch(/takeout-001\.zip has no mail/);
    expect(r.stats.scanned).toBe(1500);
    await expect(runAudit([new File([Buffer.from('not a zip at all')], 'half.zip')], opts, () => {})).rejects.toThrow(/complete zip/);
  });

  it('reports progress up to the uncompressed total', async () => {
    const zip = makeZip([{ name: 'Takeout/Mail/All mail.mbox', data: sample }]);
    let last = { bytes: 0, total: 0 };
    await runAudit([new File([zip], 't.zip')], opts, (p) => { last = p; });
    expect(last.total).toBe(sample.length);
    expect(last.bytes).toBe(sample.length);
  });
});

describe('saved passwords CSV', () => {
  const chrome = [
    'name,url,username,password,note',
    'github.com,https://github.com/session,someone@gmail.com,hunter2,',
    '"Bank, main",https://netbanking.hdfcbank.com/login,cust123,"p,a""ss",',
    'tea,https://www.littleteashop.example/account,someone@gmail.com,x,',
    'mail,https://accounts.google.com/,someone@gmail.com,x,',
    'app,android://abc==@com.zerodha.kite/,someone@gmail.com,x,',
    'dup,https://github.com/login,someone@gmail.com,y,',
  ].join('\r\n');

  it('parses quoted CSV fields', () => {
    const rows: string[][] = [];
    parseCsv('a,"b,c","d""e"\n1,2,3', (r) => rows.push(r));
    expect(rows).toEqual([['a', 'b,c', 'd"e'], ['1', '2', '3']]);
  });

  it('keeps only site and username', () => {
    const { logins, rows, recognised } = parseSavedLogins(chrome);
    expect(recognised).toBe(true);
    expect(rows).toBe(6);
    for (const l of logins) expect(Object.keys(l).sort()).toEqual(['host', 'username']);
    expect(JSON.stringify(logins)).not.toMatch(/hunter2|p,a/);
    expect(logins.map((l) => l.host)).toContain('kite.zerodha.com');
  });

  it('reads Bitwarden-style headers', () => {
    const bw = 'folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp\n,,login,Notion,,,0,https://www.notion.so,me@example.com,pw,';
    expect(parseSavedLogins(bw).logins).toEqual([{ host: 'notion.so', username: 'me@example.com' }]);
  });

  it('adds saved logins to the audit and marks ones that use this inbox', async () => {
    const r = await runAudit([new File([chrome], 'Chrome Passwords.csv'), new File([sample], 'mail.mbox')], opts, () => {});
    const gh = r.findings.find((f) => f.name === 'GitHub')!;
    expect(gh.signals.login).toBe(1);
    expect(gh.sources).toEqual(['mail', 'passwords']);
    const bank = r.findings.find((f) => f.name === 'HDFC Bank')!;
    expect(bank.signals.saved).toBe(1);
    expect(r.findings.some((f) => /google/i.test(f.name))).toBe(false);
    expect(r.stats.savedRows).toBe(6);
  });

  it('works with a passwords file alone', async () => {
    const r = await runAudit([new File([chrome], 'passwords.csv')], opts, () => {});
    expect(r.findings.map((f) => f.name)).toEqual(expect.arrayContaining(['GitHub', 'HDFC Bank']));
    expect(r.findings.every((f) => f.sources.includes('passwords'))).toBe(true);
  });

  it('skips a CSV that is not a password export', async () => {
    const r = await runAudit([new File(['a,b\n1,2'], 'contacts.csv'), new File([sample], 'm.mbox')], opts, () => {});
    expect(r.notes?.join(' ')).toMatch(/contacts\.csv doesn't look like/);
  });
});

describe('linked apps paste', () => {
  const pasted = `Apps with access to your account
Notion
Has access to some account info
Canva
Signing in with Google
Some Indie Tool
Since 3 March 2024
Google Drive
notion`;

  it('pulls app names out of pasted page text', () => {
    expect(parseLinkedApps(pasted)).toEqual(['Notion', 'Canva', 'Some Indie Tool']);
  });

  it('adds them as mail sign-in accounts', async () => {
    const r = await runAudit([], { ...opts, linkedApps: pasted }, () => {});
    const names = r.findings.map((f) => f.name);
    expect(names).toEqual(expect.arrayContaining(['Notion', 'Canva', 'Some Indie Tool']));
    expect(r.findings.every((f) => f.viaSso && f.sources.includes('linked'))).toBe(true);
  });

  it('refuses an empty run', async () => {
    await expect(runAudit([], opts, () => {})).rejects.toThrow(/Nothing to read/);
  });
});
