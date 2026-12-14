// Extra inputs beside the mail file: a saved-passwords CSV and a pasted list of apps that
// sign in with the mail account. Both are read in the browser and reduced at once to
// "site + which username". Password, note and TOTP columns are never read into memory
// past the row parser, never stored, never shown.

export interface SavedLogin { host: string; username: string }

const URL_COLS = ['url', 'login_uri', 'website', 'web site', 'login url', 'origin', 'origin_url', 'hostname', 'site'];
const USER_COLS = ['username', 'login_username', 'user name', 'login', 'email', 'login name', 'user'];

/** RFC 4180 CSV parser that hands each row to a callback, so the whole table is never kept. */
export function parseCsv(text: string, onRow: (cells: string[]) => void): void {
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  for (; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += c;
      continue;
    }
    if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      onRow(row); row = [];
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); onRow(row); }
}

function hostOf(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  // Android app entries look like android://hash@com.example.app/
  if (/^android:\/\//i.test(s)) {
    const pkg = s.split('@').pop()?.replace(/\/$/, '') ?? '';
    return pkg.split('.').reverse().join('.');
  }
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : 'https://' + s);
    return u.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * Reads a password-manager export (Chrome, Edge, Firefox, Safari/Apple Passwords, Bitwarden,
 * 1Password and others that name a URL and a username column). Returns only site and username.
 */
export function parseSavedLogins(text: string): { logins: SavedLogin[]; rows: number; recognised: boolean } {
  let urlCol = -1, userCol = -1, header = true, rows = 0;
  const seen = new Set<string>();
  const logins: SavedLogin[] = [];
  parseCsv(text, (cells) => {
    if (header) {
      header = false;
      const names = cells.map((c) => c.trim().toLowerCase());
      urlCol = names.findIndex((n) => URL_COLS.includes(n));
      userCol = names.findIndex((n) => USER_COLS.includes(n));
      return;
    }
    if (urlCol < 0) return;
    rows++;
    const host = hostOf(cells[urlCol] ?? '');
    if (!host || !host.includes('.')) return;
    const username = (userCol >= 0 ? cells[userCol] ?? '' : '').trim().toLowerCase();
    const k = host + '\n' + username;
    if (seen.has(k)) return;
    seen.add(k);
    logins.push({ host, username });
  });
  return { logins, rows, recognised: urlCol >= 0 };
}

const NOISE = /^(sign in with|signing in with|apps? (with|that)|third[- ]party|access to|has access|you gave|see details|remove access|delete all|manage|learn more|search|connections?|linked apps?|your connections|\d+ (apps?|services?)|since |on .*\d{4}|last used|.*\b(ago|yesterday|today)\b)/i;

/**
 * Turns pasted text (from the mail account's "apps with access" or "linked apps" page,
 * or a list typed by hand) into app names, one per line or comma-separated.
 */
export function parseLinkedApps(text: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of text.split(/[\n\r,;]+/)) {
    const name = part.replace(/^[\s•*\-–·\d.)]+/, '').replace(/\s+/g, ' ').trim();
    if (name.length < 2 || name.length > 50 || NOISE.test(name)) continue;
    if (/^(google|gmail|youtube|android)\b/i.test(name)) continue;
    const k = name.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(name);
  }
  return out;
}

const MAIL_PROVIDER_LOGIN = /@(gmail|googlemail)\.com$/;

/** True when a saved login's username is the mail address being audited. */
export function isMailLogin(username: string, owners: Set<string>): boolean {
  return owners.has(username) || MAIL_PROVIDER_LOGIN.test(username);
}
