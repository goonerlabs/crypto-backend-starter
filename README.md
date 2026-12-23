# crypto-backend-starter

A small, **multi-chain wallet-auth backend starter** — Sign-In With Wallet for **both EVM and Algorand** → JWT session, on Express + TypeScript. It's the part every crypto backend needs and nobody enjoys rewriting, done once, cleanly, with the verification actually tested.

- 🔐 **Sign-In With Wallet** — nonce challenge → wallet signs → server verifies → JWT
- ⛓️ **Two chains, one flow** — EVM (`personal_sign` via `viem`) and Algorand (Ed25519 via `algosdk` + Node crypto)
- 🧱 **Clean, typed structure** — config validated with `zod`, JWT middleware, single-use nonces
- 🔌 **Extension points wired** for idempotent mints and drain-resistant airdrops (see below)
- ✅ **Verified** — `tsc` strict typecheck + tests that sign and verify real signatures on both chains

## The flow

```
POST /auth/challenge   { chain, address }            -> { nonce, message }
   (wallet signs `message`)
POST /auth/verify      { chain, address, nonce, sig } -> { token }
GET  /me               Authorization: Bearer <token>  -> { address, chain }
```

The server owns the message format and issues a single-use, expiring nonce, so a signature can't be replayed.

## Quick start

```bash
npm install
cp .env.example .env        # set JWT_SECRET
npm run dev                 # tsx watch, :3000
# or: npm run build && npm start
```

Example round-trip:

```bash
curl -s localhost:3000/auth/challenge -H 'content-type: application/json' \
  -d '{"chain":"evm","address":"0xYourAddress"}'
# sign the returned `message` in your wallet, then:
curl -s localhost:3000/auth/verify -H 'content-type: application/json' \
  -d '{"chain":"evm","address":"0xYourAddress","nonce":"<nonce>","signature":"0x..."}'
```

## Structure

```
src/
  config.ts          env validation (zod)
  auth/
    nonce.ts         single-use, expiring nonce store (swap for Redis) + challenge text
    chains.ts        the supported chains: address rules + verifier (add a chain here)
    verify.ts        verifyEvm (viem) + verifyAlgorand (Ed25519)
    jwt.ts           issue / verify session tokens
    middleware.ts    requireAuth (Bearer)
    routes.ts        POST /auth/challenge, POST /auth/verify
  http/
    async-handler.ts sends a rejected handler to the error handler
    error-handler.ts 4xx for a bad request, 500 for our own errors
  routes/
    me.ts            GET /me (protected)
    examples.ts      /mint, /airdrop/claim — extension points (stubbed)
  app.ts             express wiring
  server.ts          start
test/auth.test.ts    signs + verifies real EVM & Algorand signatures
test/login.test.ts   full logins over HTTP, bad requests, store and startup failures
```

## Extension points

The stubbed routes in `src/routes/examples.ts` show where two companion packages plug in — the production-grade safety that money-moving routes need:

- **`/mint`** → wrap minting in [`@goonerlabs/idempotency`](https://github.com/goonerlabs/idempotency) so a retry never mints twice.
- **`/airdrop/claim`** → gate claims with [`@goonerlabs/claim-guard`](https://github.com/goonerlabs/claim-guard) (cooldown + per-window cap + pool budget) so a drop can't be drained.

## Production notes

- Swap `MemoryNonceStore` for a Redis-backed store (same two methods) when you run more than one instance.
- `/auth/challenge` stores one nonce per request. Put a rate limit in front of it.
- For Algorand, both a plain signature and an `algosdk.signBytes` signature ("MX" prefix) are accepted. Follow [ARC-0001 `signData`](https://arc.algorand.foundation/ARCs/arc-0001) framing for exactly what the wallet signs.
- Keep `JWT_SECRET` long and out of source; rotate on a schedule.

## Testing

```
npm test   # node --test via tsx; signs + verifies real signatures on both chains
```

## License

MIT © Owolabi Adeyemi ([goonerlabs](https://github.com/goonerlabs))
