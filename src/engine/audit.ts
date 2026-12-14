// Runs the scan over one or more File objects. Used inside the Web Worker,
// and directly on the main thread when a host blocks workers.
//
// Accepted inputs, in any mix:
// - Takeout .zip files as downloaded (every .mbox inside is streamed out, nothing is unzipped to disk)
// - .mbox files
// - a saved-passwords .csv export (only site and username are read)
// - pasted names from the linked-apps page (opts.linkedApps)
import { MboxScanner } from './mbox';
import { classify, type ClassifyOptions } from './classify';
import { Aggregator, type AccountFinding, type AuditStats } from './aggregate';
import { listZip, openEntry, isMboxEntry, isCsvEntry, type ZipEntry } from './zip';
import { parseSavedLogins, parseLinkedApps, type SavedLogin } from './sources';

export interface Progress { bytes: number; total: number; messages: number }
export interface AuditResult { findings: AccountFinding[]; stats: AuditStats; ms: number; notes?: string[] }
export interface AuditOptions extends ClassifyOptions { linkedApps?: string }

type Job =
  | { kind: 'mbox'; size: number; open: () => Promise<ReadableStream<Uint8Array>> }
  | { kind: 'csv'; size: number; name: string; open: () => Promise<ReadableStream<Uint8Array>> };

const isZipName = (n: string) => /\.zip$/i.test(n);
const isCsvName = (n: string) => /\.csv$/i.test(n);

async function plan(files: File[], notes: string[]): Promise<Job[]> {
  const mail: Job[] = [];
  const csv: Job[] = [];
  for (const file of files) {
    if (isZipName(file.name)) {
      let entries: ZipEntry[];
      try { entries = await listZip(file); }
      catch (e) { throw new Error(`${file.name}: ${(e as Error).message}`); }
      const boxes = entries.filter(isMboxEntry);
      const csvs = entries.filter(isCsvEntry);
      if (!boxes.length && !csvs.length) {
        notes.push(`${file.name} has no mail in it. Takeout splits big exports into several zips; add the one with the Mail folder, or all of them.`);
      }
      for (const e of boxes) mail.push({ kind: 'mbox', size: e.size, open: () => openEntry(file, e) });
      for (const e of csvs) csv.push({ kind: 'csv', size: e.size, name: e.name, open: () => openEntry(file, e) });
    } else if (isCsvName(file.name)) {
      csv.push({ kind: 'csv', size: file.size, name: file.name, open: async () => file.stream() as ReadableStream<Uint8Array> });
    } else {
      mail.push({ kind: 'mbox', size: file.size, open: async () => file.stream() as ReadableStream<Uint8Array> });
    }
  }
  // Mail first, so the inbox's own address is known before saved logins are matched against it.
  return [...mail, ...csv];
}

export async function runAudit(
  files: File[], opts: AuditOptions, onProgress: (p: Progress) => void, signal?: { cancelled: boolean },
): Promise<AuditResult> {
  const t0 = performance.now();
  const agg = new Aggregator();
  const notes: string[] = [];
  const jobs = await plan(files, notes);
  const total = jobs.reduce((n, j) => n + j.size, 0);
  let bytes = 0;
  let lastTick = 0;
  const tick = (force = false) => {
    const now = performance.now();
    if (force || now - lastTick > 150) { lastTick = now; onProgress({ bytes, total, messages: agg.stats.scanned }); }
  };

  for (const job of jobs) {
    const reader = (await job.open()).getReader();
    // latin1-safe: headers are ASCII or RFC 2047 encoded, so a lossy UTF-8 decode is fine.
    const decoder = new TextDecoder('utf-8', { fatal: false });
    if (job.kind === 'mbox') {
      agg.stats.mailFiles++;
      const scanner = new MboxScanner((h) => { agg.noteDeliveredTo(h['delivered-to']); agg.add(classify(h, opts)); });
      for (;;) {
        if (signal?.cancelled) { reader.cancel().catch(() => {}); throw new Error('cancelled'); }
        const { value, done } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        scanner.push(decoder.decode(value, { stream: true }));
        tick();
      }
      scanner.push(decoder.decode());
      scanner.end();
    } else {
      // Password exports are small (a few MB at most), so they are read whole, parsed, and dropped.
      let text = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
      const parsed = parseSavedLogins(text);
      text = '';
      if (!parsed.recognised) notes.push(`${job.name} doesn't look like a saved-passwords export (no website column), so it was skipped.`);
      agg.stats.savedRows += parsed.rows;
      const owners = agg.ownerAddresses();
      parsed.logins.forEach((l: SavedLogin) => agg.addSaved(l, owners));
      tick(true);
    }
  }

  if (opts.linkedApps) for (const name of parseLinkedApps(opts.linkedApps)) agg.addLinked(name);

  agg.stats.bytes = bytes;
  onProgress({ bytes, total, messages: agg.stats.scanned });
  if (!jobs.length && !agg.stats.linkedApps) throw new Error(notes[0] ?? 'Nothing to read. Add your mail export, a saved-passwords file, or paste your linked apps.');
  return { findings: agg.results(), stats: agg.stats, ms: performance.now() - t0, notes };
}
