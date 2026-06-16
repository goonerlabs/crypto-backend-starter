import crypto from 'node:crypto';
import { verifyMessage, isAddress, getAddress } from 'viem';
import algosdk from 'algosdk';

export type Chain = 'evm' | 'algorand';

/** Verify an EVM `personal_sign` signature over `message` by `address`. */
export async function verifyEvm(address: string, message: string, signature: string): Promise<boolean> {
  if (!isAddress(address)) return false;
  try {
    return await verifyMessage({
      address: getAddress(address),
      message,
      signature: signature as `0x${string}`,
    });
  } catch {
    return false;
  }
}

// DER SubjectPublicKeyInfo prefix for a raw Ed25519 public key.
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

/**
 * Verify an Algorand Ed25519 signature over the UTF-8 bytes of `message`.
 * `signatureB64` is the base64-encoded 64-byte signature returned by the wallet.
 * (For production, follow ARC-0001 `signData` framing for what the wallet signs.)
 */
export function verifyAlgorand(address: string, message: string, signatureB64: string): boolean {
  try {
    const { publicKey } = algosdk.decodeAddress(address); // 32-byte Ed25519 key
    const key = crypto.createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(publicKey)]),
      format: 'der',
      type: 'spki',
    });
    const signature = Buffer.from(signatureB64, 'base64');
    return crypto.verify(null, Buffer.from(message, 'utf8'), key, signature);
  } catch {
    return false;
  }
}

export async function verifySignature(
  chain: Chain,
  address: string,
  message: string,
  signature: string,
): Promise<boolean> {
  return chain === 'evm'
    ? verifyEvm(address, message, signature)
    : verifyAlgorand(address, message, signature);
}
