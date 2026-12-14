// Streaming mbox scanner. Reads only each message's header block; bodies are skipped
// without being stored, so memory stays flat for multi-GB Takeout exports.

export interface RawHeaders {
  [name: string]: string;
}

const KEEP = new Set(['from', 'subject', 'date', 'x-gmail-labels', 'list-unsubscribe', 'reply-to', 'sender', 'delivered-to']);
const MAX_HEADER_CHARS = 64 * 1024;
// "From <sender> Wed Jan 05 10:20:30 +0000 2022" (asctime date). Strict so body text starting with "From " is not a split.
const SEPARATOR = /^From \S+ +(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) +\d{1,2} \d{1,2}:\d{2}:\d{2}/;

export class MboxScanner {
  private buf = '';
  private state: 'start' | 'headers' | 'body' = 'start';
  private headerLines: string[] = [];
  private headerChars = 0;
  messages = 0;

  constructor(private onMessage: (h: RawHeaders) => void) {}

  push(text: string): void {
    this.buf += text;
    this.drain(false);
  }

  end(): void {
    this.buf += '\n';
    this.drain(true);
    if (this.state === 'headers' || this.state === 'body') this.finishMessage();
    this.buf = '';
  }

  private drain(final: boolean): void {
    const buf = this.buf;
    let pos = 0;
    for (;;) {
      if (this.state === 'body') {
        // Find the next line starting with "From " (mboxrd escapes body lines as ">From ").
        let searchFrom = pos === 0 ? 0 : pos - 1;
        let found = -1;
        for (;;) {
          const idx = buf.indexOf('\nFrom ', searchFrom);
          if (idx === -1) break;
          const lineEnd = buf.indexOf('\n', idx + 1);
          if (lineEnd === -1) { found = -2; pos = idx; break; } // incomplete line, wait for more
          const line = buf.slice(idx + 1, lineEnd).replace(/\r$/, '');
          if (SEPARATOR.test(line)) { found = lineEnd + 1; break; }
          searchFrom = idx + 1;
        }
        if (found === -1) {
          // Keep a short tail so a separator split across chunks is still found.
          pos = Math.max(pos, buf.length - 6);
          break;
        }
        if (found === -2) break;
        this.finishMessage();
        this.state = 'headers';
        pos = found;
        continue;
      }

      const nl = buf.indexOf('\n', pos);
      if (nl === -1) break;
      let line = buf.slice(pos, nl);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      pos = nl + 1;

      if (this.state === 'start') {
        if (SEPARATOR.test(line)) this.state = 'headers';
        continue;
      }
      // headers
      if (line === '') {
        this.state = 'body';
        // An empty body followed directly by the next separator.
        if (buf.startsWith('From ', pos)) {
          const end = buf.indexOf('\n', pos);
          if (end !== -1 && SEPARATOR.test(buf.slice(pos, end))) {
            this.finishMessage();
            this.state = 'headers';
            pos = end + 1;
          }
        }
        continue;
      }
      if (this.headerChars < MAX_HEADER_CHARS) {
        this.headerLines.push(line);
        this.headerChars += line.length;
      }
    }
    this.buf = final ? '' : buf.slice(pos);
  }

  private finishMessage(): void {
    if (this.headerLines.length === 0) return;
    const h: RawHeaders = {};
    let name = '';
    for (const line of this.headerLines) {
      if ((line[0] === ' ' || line[0] === '\t') && name) {
        if (KEEP.has(name)) h[name] += ' ' + line.trim();
        continue;
      }
      const colon = line.indexOf(':');
      if (colon <= 0) { name = ''; continue; }
      name = line.slice(0, colon).trim().toLowerCase();
      if (KEEP.has(name) && !(name in h)) h[name] = line.slice(colon + 1).trim();
      else if (!KEEP.has(name)) continue;
    }
    this.headerLines = [];
    this.headerChars = 0;
    this.messages++;
    this.onMessage(h);
  }
}

/** Decode RFC 2047 encoded words such as =?UTF-8?B?...?= and =?utf-8?Q?...?=. */
export function decodeWords(input: string): string {
  if (!input.includes('=?')) return input;
  return input
    .replace(/\?=\s+=\?/g, '?==?')
    .replace(/=\?([^?]+)\?([bBqQ])\?([^?]*)\?=/g, (_m, charset: string, enc: string, data: string) => {
      try {
        let bytes: Uint8Array;
        if (enc.toUpperCase() === 'B') {
          const bin = atob(data);
          bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        } else {
          const str = data.replace(/_/g, ' ');
          const out: number[] = [];
          for (let i = 0; i < str.length; i++) {
            if (str[i] === '=' && /^[0-9a-fA-F]{2}$/.test(str.slice(i + 1, i + 3))) {
              out.push(parseInt(str.slice(i + 1, i + 3), 16));
              i += 2;
            } else out.push(str.charCodeAt(i));
          }
          bytes = Uint8Array.from(out);
        }
        return new TextDecoder(charset.toLowerCase(), { fatal: false }).decode(bytes);
      } catch {
        return data;
      }
    });
}
