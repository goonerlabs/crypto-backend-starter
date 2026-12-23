import crypto from 'node:crypto';
import { getAddress, isAddress, verifyMessage } from 'viem';
import algosdk from 'algosdk';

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
    return false; // a malformed signature is an invalid signature
  }
}

// DER SubjectPublicKeyInfo prefix for a raw Ed25519 public key.
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

/**
 * Verify an Algorand signature over the UTF-8 bytes of `message`. Wallets sign
 * either the bytes alone or, like `algosdk.signBytes`, the bytes after an "MX"
 * prefix. Both are accepted. `signatureB64` is the base64 of the 64 bytes.
 */
export function verifyAlgorand(address: string, message: string, signatureB64: string): boolean {
  try {
    const bytes = Buffer.from(message, 'utf8');
    const signature = Buffer.from(signatureB64, 'base64');
    return (
      algosdk.verifyBytes(bytes, signature, address) ||
      crypto.verify(null, bytes, publicKeyOf(address), signature)
    );
  } catch {
    return false; // a malformed address or signature is an invalid signature
  }
}

function publicKeyOf(address: string): crypto.KeyObject {
  const { publicKey } = algosdk.decodeAddress(address);
  return crypto.createPublicKey({
    key: Buffer.concat([ED25519_SPKI_PREFIX, publicKey]),
    format: 'der',
    type: 'spki',
  });
}
