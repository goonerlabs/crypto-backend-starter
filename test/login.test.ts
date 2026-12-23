import { after, before, test } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import algosdk from 'algosdk';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';

const config = loadConfig({ JWT_SECRET: 'x'.repeat(40) });
const wallet = privateKeyToAccount(generatePrivateKey());
let server: Server;

before(async () => {
  server = await listen(createApp(config));
});
after(() => server.close());

function listen(app: ReturnType<typeof createApp>): Promise<Server> {
  return new Promise((resolve) => {
    const started = app.listen(0, '127.0.0.1', () => resolve(started));
  });
}

async function post(path: string, body: unknown, to = server) {
  const { port } = to.address() as AddressInfo;
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
  return { status: response.status, body: (await response.json()) as Record<string, string> };
}

async function loginEvm(address: string, beforeVerify = async () => {}) {
  const { body } = await post('/auth/challenge', { chain: 'evm', address });
  const signature = await wallet.signMessage({ message: body.message! });
  await beforeVerify();
  return post('/auth/verify', { chain: 'evm', address, nonce: body.nonce, signature });
}

test('one wallet is one identity, for each spelling of its address', async () => {
  const checksummed = await loginEvm(wallet.address);
  const lowercase = await loginEvm(wallet.address.toLowerCase());
  assert.strictEqual(checksummed.status, 200);
  assert.strictEqual(lowercase.body.address, checksummed.body.address);
});

test('a stranger who asks for a challenge cannot cancel the login of the owner', async () => {
  const login = await loginEvm(wallet.address, async () => {
    await post('/auth/challenge', { chain: 'evm', address: wallet.address });
  });
  assert.strictEqual(login.status, 200);
});

test('a signature works once', async () => {
  const { body } = await post('/auth/challenge', { chain: 'evm', address: wallet.address });
  const signature = await wallet.signMessage({ message: body.message! });
  const proof = { chain: 'evm', address: wallet.address, nonce: body.nonce, signature };
  assert.strictEqual((await post('/auth/verify', proof)).status, 200);
  assert.strictEqual((await post('/auth/verify', proof)).status, 401);
});

test('an Algorand signature from algosdk.signBytes is accepted, another wallet is not', async () => {
  const owner = algosdk.generateAccount();
  const stranger = algosdk.generateAccount();
  const address = owner.addr.toString();
  for (const [account, expected] of [[owner, 200], [stranger, 401]] as const) {
    const { body } = await post('/auth/challenge', { chain: 'algorand', address });
    const signed = algosdk.signBytes(Buffer.from(body.message!), account.sk);
    const signature = Buffer.from(signed).toString('base64');
    const login = await post('/auth/verify', { chain: 'algorand', address, nonce: body.nonce, signature });
    assert.strictEqual(login.status, expected);
  }
});

test('bad requests get a 4xx answer', async () => {
  assert.strictEqual((await post('/auth/challenge', '{bad')).status, 400);
  assert.strictEqual((await post('/auth/challenge', { a: 'x'.repeat(200_000) })).status, 413);
  assert.strictEqual((await post('/auth/challenge', { chain: 'evm', address: 'nope' })).status, 400);
  assert.strictEqual((await post('/auth/challenge', { chain: 'toString', address: 'x' })).status, 400);
  assert.strictEqual((await post('/auth/verify', { chain: 'evm', address: wallet.address })).status, 400);
});

test('a store failure gets a 500 answer and does not hang', async () => {
  const brokenStore = {
    issue: async () => { throw new Error('redis down'); },
    consume: async () => false,
  };
  const broken = await listen(createApp(config, brokenStore));
  try {
    const answer = await post('/auth/challenge', { chain: 'evm', address: wallet.address }, broken);
    assert.strictEqual(answer.status, 500);
  } finally {
    broken.close();
  }
});

test('a server with a bad configuration exits with a failure code', () => {
  const run = spawnSync(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    env: { PATH: process.env.PATH, JWT_SECRET: 'short' },
    encoding: 'utf8',
    timeout: 30_000,
  });
  assert.strictEqual(run.status, 1);
  assert.match(run.stderr, /JWT_SECRET must be at least 32 characters/);
});
