# Solyn Memory

## Durable facts

- Sepolia chain ID: 11155111.
- Lasna chain ID: 5318007.
- Lasna system contract: `0x8888888888888888888888888888888888888888`.
- Sepolia callback proxy: `0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4`.
- Lasna L1 faucet on Sepolia: `0x9b9BB25f1A81078C544C829c5EB7822d747Cf434`, function `request(address)`.
- Aave Sepolia faucet: `0xC959483DBa39aa9E78757139af0e9a2EDEb3f42D`, function `mint(token, to, amount)`.
- Aave test USDC on Sepolia: `0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8`.
- ENSv2 ETHRegistrar: `0xabe76f6c8dfced81aa5a2bb8034202a7136b94ca`.
- ENSv2 ETHRegistry: `0x657ea849311d3d5823348dded7c2aaafb3ede09e`.
- ENSv2 test payment token: `0x16f95d91dba7da3aca778ec053df0ff6c6a8aa8e`.
- ENSv2 minimum register and renew duration: 28 days.
- ENSv2 grace period: 28 days.
- ENSv1 controller `0xfb3c...` exists but is not authorized on the base registrar. Do not use it for new Sepolia registrations.
- The ENSv2 target key is the `ETHRegistry` token ID. The data field is `abi.encode(string label)`.
- The ENSv2 registry methods are `findTokenId`, `findOwner`, `findExpiry`, `getExpiry(uint256)`, `getOwner(uint256)`.

## Conventions

- Use pnpm for JS and TypeScript.
- Use Foundry for contracts.
- Use Drizzle generate and migrate. Never use `drizzle push`.
- Chain state wins over the database.
- Label every testnet value and compressed demo parameter.
- No em dashes in docs or replies.
- No bold text for emphasis in normal prose.
- Commit and push at every meaningful checkpoint.

## Gotchas

- The ENSv2 registrar `register` and `renew` take a payment token, not ETH. The adapter pulls the token from the vault.
- The `ETHRegistry` `findTokenId(label)` returns the real token ID. The event `NameRegistered` tokenId is a different resource ID.
- Cron10 burns lREACT quickly. Use Cron100 for unattended operation.
- The reactive contract's own `balance` can be zero while `SYSTEM.reserves` holds the credit. Read both.
- The indexer must process the reactive contract before the vault so `CheckRequested` events can link to `Renewed` callbacks. Reactive event row IDs use the Sepolia vault address, not the Lasna reactive address.
- Frontend reads use `/api/*`. Writes go through the user's injected wallet. Never move funds in a server route.
- Landing motion uses Lenis plus IntersectionObserver reveals. Both are disabled under `prefers-reduced-motion`.
- Use the custom icons in `web/src/components/icons.tsx`. Do not add emoji or a second icon set.
- The app uses Instrument Serif and DM Sans as open stand-ins for Editorial New and Satoshi.
- All live and staging contracts are verified on Sourcify. Etherscan still shows unverified because no Etherscan API key was used.
- `/evidence` is the public proof page. It renders the full origin, Reactive and callback timeline and the invalid-caller rejection.
- `pnpm e2e:signed` performs a real wallet-signed deposit through the deployed app. It reads `.keys/deployer.key`, spends testnet funds, and is not run in CI.
- Playwright smoke tests run with `PLAYWRIGHT_BASE_URL` set, or against `pnpm start` on port 3000.
- The V2 staging reserve was topped up after the canary. The live dashboard is V2.
- The live database is the Neon project `solyn-live` (`muddy-tooth-24128999`), endpoint `ep-shiny-meadow-bduen4aa`. The older `solyn` project (`lucky-star-43775296`) is stale. Do not point the app at the old project.
- The live app uses the V2 vault `0x922e...d949` and V2 reactive `0x7304...d32b`. The V1 vault `0xb94f...f044` is the archive.
- `trysolyn.vercel.app` is a pinned alias. `.github/workflows/alias.yml` reassigns it after a successful Vercel status on `main` when the `VERCEL_TOKEN` repo secret is set. Manual fallback: `vercel alias set <deployment> trysolyn.vercel.app`.
- `/api/targets` returns current-vault targets only. Use `?includeArchived=1` for the V1 archive.
- The V1 reactive reserve is stranded because `SolynReactive` has no withdraw function. Do not promise to recover it.
- The vault supports multiple ERC20 assets. Do not restrict deposits to Aave USDC.
- The indexer's target balance starts at zero and is updated by `Deposited`. Do not seed it from the live vault balance, or the deposit event will double count.
- Public RPCs are load balanced and can lag by a block. Add a small delay or retry after a deployment transaction before simulating the next call.
- Lasna transactions require a priority fee of at least 1 wei. Use `maxPriorityFeePerGas: 1n`.
- The ENSv2 migration on Sepolia changed the controller and base registrar wiring. Verify the current registrar and registry before any new registration.

## Commands

- `cd contracts && forge test`
- `cd contracts && forge build`
- `cd web && pnpm test`
- `cd web && pnpm lint`
- `cd web && pnpm typecheck`
- `cd web && pnpm build`
- `cd web && pnpm indexer`
- `cd web && pnpm tsx scripts/collect-evidence.ts`

## Secrets

- Deployer key: `.keys/deployer.key`, ignored by git.
- `.env` files are ignored. Commit only `.env.example`.
