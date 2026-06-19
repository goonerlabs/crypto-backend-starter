import { test } from 'node:test';
import assert from 'node:assert';
import jwt from 'jsonwebtoken';
import { MemoryNonceStore } from '../src/auth/nonce.js';
import { issueToken, verifyToken } from '../src/auth/jwt.js';

const SECRET = 'a'.repeat(48);
const ISS = 'crypto-backend-starter';

test('consume() with a wrong-length nonce returns false instead of throwing (no DoS)', () => {
  const store = new MemoryNonceStore(60_000);
  store.issue('0xabc');
  // a short / empty value would otherwise throw out of timingSafeEqual
  assert.strictEqual(store.consume('0xabc', 'short'), false);
  assert.strictEqual(store.consume('0xabc', ''), false);
});

test('a wrong-nonce attempt does not destroy the victim pending nonce (no grief)', () => {
  const store = new MemoryNonceStore(60_000);
  const real = store.issue('0xvictim');
  // attacker probes with a same-length-but-wrong value, then a wrong length
  assert.strictEqual(store.consume('0xvictim', 'f'.repeat(real.length)), false);
  assert.strictEqual(store.consume('0xvictim', 'short'), false);
  // the legitimate nonce still works afterwards
  assert.strictEqual(store.consume('0xvictim', real), true);
});

test('expired nonces are swept on issue (bounded memory)', () => {
  let clock = 0;
  const store = new MemoryNonceStore(100, () => clock);
  store.issue('a');
  store.issue('b');
  clock = 1000; // both now expired
  store.issue('c'); // triggers a sweep of a + b
  const size = (store as unknown as { map: Map<string, unknown> }).map.size;
  assert.strictEqual(size, 1);
});

test('JWT verification pins the algorithm — alg:none is rejected', () => {
  const good = issueToken({ sub: '0xabc', chain: 'evm' }, SECRET, 3600);
  assert.ok(verifyToken(good, SECRET));

  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const noneToken =
    `${b64({ alg: 'none', typ: 'JWT' })}.` +
    `${b64({ sub: '0xabc', chain: 'evm', iss: ISS, aud: ISS })}.`;
  assert.strictEqual(verifyToken(noneToken, SECRET), null);
});

test('a token from another issuer/secret is rejected', () => {
  const foreign = jwt.sign({ sub: '0xabc', chain: 'evm' }, 'b'.repeat(48), {
    algorithm: 'HS256',
    issuer: 'some-other-service',
    audience: 'some-other-service',
  });
  assert.strictEqual(verifyToken(foreign, SECRET), null);
});

test('issued tokens carry iss/aud and still round-trip', () => {
  const token = issueToken({ sub: '0xabc', chain: 'algorand' }, SECRET, 3600);
  const decoded = jwt.decode(token) as { iss?: string; aud?: string };
  assert.strictEqual(decoded.iss, ISS);
  assert.strictEqual(decoded.aud, ISS);
  assert.deepStrictEqual(verifyToken(token, SECRET), { sub: '0xabc', chain: 'algorand' });
});
