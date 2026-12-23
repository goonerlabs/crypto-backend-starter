import crypto from 'node:crypto';

export interface NonceStore {
  issue(address: string): Promise<string> | string;
  /** True once per issued nonce, and only for the address that it was issued to. */
  consume(address: string, nonce: string): Promise<boolean> | boolean;
}

/**
 * In-memory, single-use nonce store with a time limit. Each request gets its
 * own nonce: a stranger who asks for one cannot cancel the login of the owner.
 */
export class MemoryNonceStore implements NonceStore {
  /** `address:nonce` -> expiry time, ordered from oldest to newest. */
  private readonly map = new Map<string, number>();

  constructor(
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  issue(address: string): string {
    this.dropExpired();
    const nonce = crypto.randomBytes(16).toString('hex');
    this.map.set(keyOf(address, nonce), this.now() + this.ttlMs);
    return nonce;
  }

  consume(address: string, nonce: string): boolean {
    const key = keyOf(address, nonce);
    const expiresAt = this.map.get(key);
    this.map.delete(key);
    return expiresAt !== undefined && expiresAt >= this.now();
  }

  private dropExpired(): void {
    const now = this.now();
    for (const [key, expiresAt] of this.map) {
      if (expiresAt >= now) return; // all later nonces are newer
      this.map.delete(key);
    }
  }
}

function keyOf(address: string, nonce: string): string {
  return `${address.toLowerCase()}:${nonce}`;
}

/** The exact text that the wallet is asked to sign. */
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
