import crypto from 'node:crypto';

export interface NonceStore {
  issue(address: string): Promise<string> | string;
  consume(address: string, nonce: string): Promise<boolean> | boolean;
}

/**
 * In-memory, single-use nonce store with TTL. Swap for a Redis-backed
 * implementation of the same two methods in production / multi-instance setups.
 */
export class MemoryNonceStore implements NonceStore {
  private map = new Map<string, { nonce: string; exp: number }>();

  constructor(
    private ttlMs: number,
    private now: () => number = () => Date.now(),
  ) {}

  private key(address: string): string {
    return address.toLowerCase();
  }

  issue(address: string): string {
    const nonce = crypto.randomBytes(16).toString('hex');
    this.map.set(this.key(address), { nonce, exp: this.now() + this.ttlMs });
    return nonce;
  }

  consume(address: string, nonce: string): boolean {
    const k = this.key(address);
    const rec = this.map.get(k);
    if (!rec) return false;
    this.map.delete(k); // single-use, even on a miss
    if (rec.exp < this.now()) return false;
    return crypto.timingSafeEqual(Buffer.from(rec.nonce), Buffer.from(nonce));
  }
}

/** The exact human-readable message the wallet is asked to sign. */
export function buildChallenge(appName: string, address: string, nonce: string): string {
  return [
    `${appName} wants you to sign in with your wallet.`,
    '',
    `Address: ${address}`,
    `Nonce: ${nonce}`,
    '',
    'Signing proves you control this wallet. It costs no gas and authorizes nothing on-chain.',
  ].join('\n');
}
