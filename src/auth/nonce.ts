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
    this.sweep();
    const nonce = crypto.randomBytes(16).toString('hex');
    this.map.set(this.key(address), { nonce, exp: this.now() + this.ttlMs });
    return nonce;
  }

  /** Drop expired entries so an attacker can't grow the map without bound. */
  private sweep(): void {
    const t = this.now();
    for (const [k, v] of this.map) {
      if (v.exp < t) this.map.delete(k);
    }
  }

  consume(address: string, nonce: string): boolean {
    const k = this.key(address);
    const rec = this.map.get(k);
    if (!rec) return false;
    if (rec.exp < this.now()) {
      this.map.delete(k); // expired — drop it
      return false;
    }
    const expected = Buffer.from(rec.nonce);
    const got = Buffer.from(nonce);
    // Length-guard BEFORE timingSafeEqual, which THROWS on a length mismatch (an
    // unauthenticated request with a short nonce would otherwise crash the
    // handler). The early length check is not a timing oracle for a 128-bit
    // random nonce. Only consume on a successful match so a wrong guess can't
    // destroy a victim's pending nonce (grief); misses rely on the TTL.
    if (expected.length !== got.length || !crypto.timingSafeEqual(expected, got)) {
      return false;
    }
    this.map.delete(k); // single-use
    return true;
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
