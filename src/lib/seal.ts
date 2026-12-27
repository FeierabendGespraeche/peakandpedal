/**
 * Locks a file with a password: AES-256-GCM, key from PBKDF2-SHA-256. Uses only the cryptography of the system.
 * Layout: "PPBACKUP" (8), version (1), rounds (4, big endian), salt (16), nonce (12), then the encrypted data with its 16 byte tag.
 * The first 41 bytes are authenticated too, so any change to the file is noticed.
 */
const MAGIC = new TextEncoder().encode('PPBACKUP'), HEAD = 41, ROUNDS = 600_000;
type Bytes = Uint8Array<ArrayBuffer>;
export const MIN_PASSWORD = 10;
export const locked = (b: ArrayBuffer) => { const u = new Uint8Array(b, 0, Math.min(8, b.byteLength)); return u.length === 8 && MAGIC.every((x, i) => u[i] === x); };
/** The same letter can be typed in two ways (ä as one or two characters). NFKC makes both the same on every phone. */
const keyOf = async (pw: string, salt: Bytes, rounds: number, use: KeyUsage) => {
  if (!globalThis.crypto?.subtle) throw new Error('backup.noCrypto');
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, raw, { name: 'AES-GCM', length: 256 }, false, [use]);
};
export async function seal(data: Bytes, pw: string): Promise<Blob> {
  if (pw.length < MIN_PASSWORD) throw new Error('backup.short');
  const head = new Uint8Array(HEAD); head.set(MAGIC); head[8] = 1; new DataView(head.buffer).setUint32(9, ROUNDS); crypto.getRandomValues(head.subarray(13));
  const key = await keyOf(pw, head.slice(13, 29), ROUNDS, 'encrypt'), body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: head.slice(29), additionalData: head }, key, data);
  return new Blob([head, body], { type: 'application/octet-stream' });
}
export async function unseal(b: ArrayBuffer, pw: string): Promise<ArrayBuffer> {
  if (!locked(b) || b.byteLength < HEAD + 16) throw new Error('backup.broken'); const head = new Uint8Array(b.slice(0, HEAD)), rounds = new DataView(b).getUint32(9);
  if (head[8] !== 1) throw new Error('backup.newer'); if (rounds < 100_000 || rounds > 10_000_000) throw new Error('backup.broken');
  const key = await keyOf(pw, head.slice(13, 29), rounds, 'decrypt');
  try { return await crypto.subtle.decrypt({ name: 'AES-GCM', iv: head.slice(29), additionalData: head }, key, new Uint8Array(b, HEAD)); } catch { throw new Error('backup.wrong'); }
}
