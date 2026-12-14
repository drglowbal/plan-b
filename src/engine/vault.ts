// Encrypted local vault for backup and recovery codes.
// The passphrase never leaves this function's caller: a key is derived with PBKDF2-SHA-256 and
// the entries are sealed with AES-GCM using the browser's built-in WebCrypto. Nothing is sent anywhere.

export interface VaultEntry { id: string; label: string; secret: string; note?: string; updated: string }
export interface SealedVault { v: 1; kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string }; iv: string; ct: string }

export const ITERATIONS = 600_000;
const enc = new TextEncoder();
const dec = new TextDecoder();

const b64 = (b: ArrayBuffer | Uint8Array): string => {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = '';
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s);
};
const unb64 = (s: string): Uint8Array<ArrayBuffer> => {
  const bin = atob(s);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

export async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>, iterations = ITERATIONS): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export interface OpenVault { key: CryptoKey; salt: Uint8Array<ArrayBuffer>; iterations: number; entries: VaultEntry[] }

export async function createVault(passphrase: string, iterations = ITERATIONS): Promise<OpenVault> {
  const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  return { key: await deriveKey(passphrase, salt, iterations), salt, iterations, entries: [] };
}

export async function seal(v: OpenVault): Promise<SealedVault> {
  const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, v.key, enc.encode(JSON.stringify({ entries: v.entries })));
  return { v: 1, kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: v.iterations, salt: b64(v.salt) }, iv: b64(iv), ct: b64(ct) };
}

/** Throws if the passphrase is wrong or the data was changed. */
export async function unseal(s: SealedVault, passphrase: string): Promise<OpenVault> {
  if (s?.v !== 1 || s.kdf?.name !== 'PBKDF2') throw new Error('Not a Plan B vault file.');
  const salt = unb64(s.kdf.salt);
  const key = await deriveKey(passphrase, salt, s.kdf.iterations);
  let plain: ArrayBuffer;
  try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(s.iv) }, key, unb64(s.ct)); }
  catch { throw new Error('Wrong passphrase, or the vault was changed.'); }
  const data = JSON.parse(dec.decode(plain)) as { entries: VaultEntry[] };
  return { key, salt, iterations: s.kdf.iterations, entries: Array.isArray(data.entries) ? data.entries : [] };
}

/** A rough strength check: length matters most for a passphrase. */
export function passphraseProblem(p: string): string | null {
  if (p.length < 12) return 'Use at least 12 characters. Four or five random words work well.';
  if (/^(.)\1+$/.test(p)) return 'Avoid repeating one character.';
  if (/^(password|qwerty|123456)/i.test(p)) return 'Avoid common passwords.';
  return null;
}

const STORE_KEY = 'vault.v1';
export const loadSealed = (): SealedVault | null => { try { return JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null'); } catch { return null; } };
export const saveSealed = (s: SealedVault) => localStorage.setItem(STORE_KEY, JSON.stringify(s));
export const deleteSealed = () => localStorage.removeItem(STORE_KEY);
