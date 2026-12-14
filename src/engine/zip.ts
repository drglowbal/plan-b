// Minimal streaming zip reader for Takeout exports, so people can add the zip as downloaded.
// Reads the central directory with File.slice, then streams one entry at a time through
// DecompressionStream('deflate-raw'). Nothing is held in memory beyond one chunk, so a
// 50 GB Takeout zip works. Supports ZIP64 (Takeout zips over 4 GB use it). No dependencies.

export interface ZipEntry {
  name: string;
  method: number;           // 0 stored, 8 deflate
  compressedSize: number;
  size: number;             // uncompressed
  localOffset: number;
  encrypted: boolean;
}

const EOCD_SIG = 0x06054b50;
const ZIP64_LOCATOR_SIG = 0x07064b50;
const ZIP64_EOCD_SIG = 0x06064b50;
const CEN_SIG = 0x02014b50;
const LOC_SIG = 0x04034b50;
const U32_MAX = 0xffffffff;

async function bytes(file: Blob, start: number, end: number): Promise<DataView> {
  const buf = await file.slice(start, end).arrayBuffer();
  return new DataView(buf);
}

const u64 = (v: DataView, o: number): number => v.getUint32(o, true) + v.getUint32(o + 4, true) * 2 ** 32;

/** Lists the entries of a zip file. Throws a readable error when the file is not a zip. */
export async function listZip(file: Blob): Promise<ZipEntry[]> {
  const tailLen = Math.min(file.size, 22 + 65535 + 20);
  const tailStart = file.size - tailLen;
  const tail = await bytes(file, tailStart, file.size);
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (tail.getUint32(i, true) === EOCD_SIG) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('This does not look like a complete zip file. If it is still downloading, wait for it to finish.');

  let count = tail.getUint16(eocd + 10, true);
  let cdSize = tail.getUint32(eocd + 12, true);
  let cdOffset = tail.getUint32(eocd + 16, true);

  const loc = eocd - 20;
  if (loc >= 0 && tail.getUint32(loc, true) === ZIP64_LOCATOR_SIG) {
    const z64Offset = u64(tail, loc + 8);
    const z = await bytes(file, z64Offset, z64Offset + 56);
    if (z.getUint32(0, true) !== ZIP64_EOCD_SIG) throw new Error('Damaged zip file (bad ZIP64 record).');
    count = u64(z, 32);
    cdSize = u64(z, 40);
    cdOffset = u64(z, 48);
  }

  const cd = await bytes(file, cdOffset, cdOffset + cdSize);
  const entries: ZipEntry[] = [];
  const utf8 = new TextDecoder('utf-8');
  const latin = new TextDecoder('latin1');
  let p = 0;
  for (let n = 0; n < count && p + 46 <= cd.byteLength; n++) {
    if (cd.getUint32(p, true) !== CEN_SIG) throw new Error('Damaged zip file (bad directory entry).');
    const flags = cd.getUint16(p + 8, true);
    const method = cd.getUint16(p + 10, true);
    let compressedSize = cd.getUint32(p + 20, true);
    let size = cd.getUint32(p + 24, true);
    const nameLen = cd.getUint16(p + 28, true);
    const extraLen = cd.getUint16(p + 30, true);
    const commentLen = cd.getUint16(p + 32, true);
    let localOffset = cd.getUint32(p + 42, true);
    const nameBytes = new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen);
    const name = (flags & 0x800 ? utf8 : latin).decode(nameBytes);

    // ZIP64 extra field: only the fields that are 0xffffffff in the fixed record appear, in this order.
    let e = p + 46 + nameLen;
    const eEnd = e + extraLen;
    while (e + 4 <= eEnd) {
      const id = cd.getUint16(e, true);
      const len = cd.getUint16(e + 2, true);
      if (id === 0x0001) {
        let q = e + 4;
        if (size === U32_MAX) { size = u64(cd, q); q += 8; }
        if (compressedSize === U32_MAX) { compressedSize = u64(cd, q); q += 8; }
        if (localOffset === U32_MAX) { localOffset = u64(cd, q); q += 8; }
      }
      e += 4 + len;
    }
    entries.push({ name, method, compressedSize, size, localOffset, encrypted: (flags & 1) === 1 });
    p = eEnd + commentLen;
  }
  return entries;
}

/** Streams one entry's uncompressed bytes. */
export async function openEntry(file: Blob, entry: ZipEntry): Promise<ReadableStream<Uint8Array>> {
  if (entry.encrypted) throw new Error(`${entry.name} is password-protected.`);
  const lh = await bytes(file, entry.localOffset, entry.localOffset + 30);
  if (lh.getUint32(0, true) !== LOC_SIG) throw new Error('Damaged zip file (bad file header).');
  const start = entry.localOffset + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
  const raw = file.slice(start, start + entry.compressedSize).stream() as ReadableStream<Uint8Array>;
  if (entry.method === 0) return raw;
  if (entry.method === 8) return raw.pipeThrough(new DecompressionStream('deflate-raw') as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  throw new Error(`${entry.name} uses a zip compression this page can't read (method ${entry.method}). Unzip it and add the .mbox file instead.`);
}

const base = (name: string) => name.slice(name.lastIndexOf('/') + 1);

/** Mail files inside a Takeout zip: every .mbox. */
export const isMboxEntry = (e: ZipEntry) => /\.mbox$/i.test(e.name) && !base(e.name).startsWith('._');

/** Saved-password exports that someone zipped up with the rest. */
export const isCsvEntry = (e: ZipEntry) => /\.csv$/i.test(e.name) && !base(e.name).startsWith('._') && /password/i.test(base(e.name));
