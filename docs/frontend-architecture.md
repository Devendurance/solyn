# Solyn Frontend Architecture

Status: implemented on testnet, September 2026 build.

## Pages

| Route | Type | Purpose |
|---|---|---|
| `/` | Server component, dynamic | Landing page, live proof, product story. |
| `/app` | Client dashboard inside a client app shell | Target list, live detail, deposit, withdraw, pause, resume, cancel. |
| `/app/new` | Client form | Create an ENSv2 target or a coverage policy target. |

## Data flow

```text
Sepolia vault + Reactive Lasna
          |
          v
VPS indexer (every 5 minutes)
          |
          v
Neon Postgres read model
          |
          v
Next.js API routes
          |
          v
Landing page and app dashboard

Wallet writes go directly to Sepolia.
The browser never asks the API to move funds.
```

### Landing page

`web/src/app/page.tsx` is a server component. It calls `getLandingData()` in `web/src/lib/landing.ts`, which reads the `targets` and `renewals` tables directly. If the database is unavailable, it falls back to the committed live evidence values. The page is `force-dynamic` so the proof is not frozen at build time.

### App dashboard

`web/src/components/dashboard-client.tsx` fetches:

- `/api/targets` for the target list.
- `/api/renewals` for the recent renewal count and history.
- `/api/targets/[id]` for the selected target, live chain read, renewals and evidence.

The list is a read model. The selected target detail includes `readLiveTarget()` from the server, so the expiry, balance, quote, next check and debt are read from chain at request time.

### Writes

`web/src/components/target-actions.tsx` and `web/src/components/new-target-client.tsx` use `viem` with an injected EIP-1193 wallet (`window.ethereum`). They write to:

- `SolynVault.deposit`, `depositETH`, `withdraw`, `pause`, `resume`, `cancel`.
- `SolynVault.addTarget`.
- `CarePolicy.purchase`.
- ERC20 `approve`.
- The Aave faucet for test USDC, and the ENS test token mint when it is available.

Every write waits for a receipt with the public Sepolia client before it reports success. The app never reports a renewal or a deposit from a submitted hash alone.

## Wallet

`web/src/components/wallet-provider.tsx` handles:

- `eth_requestAccounts` and `eth_accounts`.
- `eth_chainId`.
- `wallet_switchEthereumChain` and `wallet_addEthereumChain` for Sepolia.
- `accountsChanged` and `chainChanged`.
- A `WalletClient` created on demand, never a server-held key.

No private key, seed phrase or server signer is used in the frontend.

## Create target flows

### ENSv2

1. Read `ETHRegistry.findTokenId(label)`.
2. Read `getOwner` and `getExpiry`.
3. Require the connected wallet to be the live owner.
4. Quote the renewal through `SolynENSv2Adapter.quote`.
5. Approve the quoted asset to the vault.
6. `vault.addTarget` with the ENS adapter, token ID, asset, window, duration, minimum interval, grace, maximum cost and `abi.encode(string label)`.
7. Read `targetCount`, then `vault.deposit`.
8. Wait for both receipts. The indexer adds the target to the read model on its next pass.

### Coverage policy

1. Read `PREMIUM`, `TERM` and `GRACE_PERIOD` from the reference `CarePolicy`.
2. Approve the premium to the policy.
3. Simulate `purchase()` to get the policy ID, then send it.
4. Approve the deposit asset to the vault.
5. `vault.addTarget` with the policy address, policy ID, Aave USDC, the policy term and grace, the maximum cost, and empty data.
6. Read `targetCount`, then `vault.deposit`.

The reference policy has a compressed 120 second term. The app labels this clearly so a visitor understands why it renews quickly.

## Motion

- `web/src/components/smooth-scroll.tsx` initializes Lenis on the landing page.
- `web/src/components/reveal-controller.tsx` adds `.is-visible` to `[data-reveal]` elements with an IntersectionObserver.
- Both skip when `prefers-reduced-motion: reduce` is set.
- Anchor links are intercepted and scrolled through Lenis with an 84 px nav offset.

## Styling

- `web/src/app/globals.css` holds the design tokens and component classes.
- Fonts are loaded with `next/font/google`: Instrument Serif, DM Sans and Georama.
- The production font recommendation is Editorial New, Satoshi and Georama. The code uses the closest available open cuts because the licensed files are not in the repository.
- Buttons use inset highlights and soft neutral shadows. There are no hue gradients on surfaces and no glow effects.

## Environment

Server-only values are read from `web/.env.local` / Vercel environment variables:

- `SOLYN_VAULT_ADDRESS`
- `SOLYN_REACTIVE_ADDRESS`
- `CARE_POLICY_ADDRESS`
- `ENS_V2_ADAPTER_ADDRESS`
- `ENS_V2_REGISTRY_ADDRESS`
- `ENS_PAYMENT_TOKEN_ADDRESS`
- `ETH_RESERVE_ADDRESS`
- `USDC_ADDRESS`
- `CALLBACK_PROXY_ADDRESS`
- `DATABASE_URL`
- `SEPOLIA_RPC_URL`
- `LASNA_RPC_URL`

No secret value is exposed to the client. The app reads public addresses from `/api/config` and writes through the user's wallet.

## Known limitations

- The indexer lags writes by up to five minutes. The app says so after a target is created.
- The live demo uses the V1 scheduler. The V2 scheduler passed a separate one-cycle staging canary and is linked from the app sidebar, but the production API is still V1.
- The ENS test token faucet depends on the token exposing a public `mint`. If it does not, the user must use the official ENS testnet faucet.
- The reference policy is a compressed demo, not a real insurance product.
- Testnet only. Unaudited.
