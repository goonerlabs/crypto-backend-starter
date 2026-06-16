import { test } from 'node:test';
import assert from 'node:assert';
import crypto from 'node:crypto';
import algosdk from 'algosdk';
import { privateKeyToAccount } from 'viem/accounts';
import { verifyAlgorand, verifyEvm, verifySignature } from '../src/auth/verify.js';
import { issueToken, verifyToken } from '../src/auth/jwt.js';
import { MemoryNonceStore, buildChallenge } from '../src/auth/nonce.js';

test('verifyAlgorand accepts a valid Ed25519 signature and rejects tampering', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const raw = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32);
  const address = algosdk.encodeAddress(new Uint8Array(raw));
  const message = 'sign me in';
  const sig = crypto.sign(null, Buffer.from(message, 'utf8'), privateKey).toString('base64');

  assert.strictEqual(verifyAlgorand(address, message, sig), true);
  assert.strictEqual(verifyAlgorand(address, 'different message', sig), false);
});

test('verifyEvm accepts a valid personal_sign signature and rejects tampering', async () => {
  // Well-known public test key (Hardhat account) — never use in production.
  const account = privateKeyToAccount('0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d');
  const message = buildChallenge('Test', account.address, 'abc123');
  const signature = await account.signMessage({ message });

  assert.strictEqual(await verifyEvm(account.address, message, signature), true);
  assert.strictEqual(await verifyEvm(account.address, 'tampered', signature), false);
  assert.strictEqual(await verifySignature('evm', account.address, message, signature), true);
});

test('jwt round-trips and rejects a bad secret', () => {
  const token = issueToken({ sub: '0xabc', chain: 'evm' }, 'supersecret', 3600);
  assert.deepStrictEqual(verifyToken(token, 'supersecret'), { sub: '0xabc', chain: 'evm' });
  assert.strictEqual(verifyToken(token, 'wrong-secret'), null);
});

test('nonce store is single-use, case-insensitive, and expires', () => {
  let clock = 0;
  const store = new MemoryNonceStore(100, () => clock);
  const nonce = store.issue('0xABC');
  assert.strictEqual(store.consume('0xabc', nonce), true); // valid + case-insensitive
  assert.strictEqual(store.consume('0xabc', nonce), false); // single-use
  const next = store.issue('0xabc');
  clock = 101;
  assert.strictEqual(store.consume('0xabc', next), false); // expired
});
