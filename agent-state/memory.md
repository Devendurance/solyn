# Solyn Memory

## Durable facts

- Sepolia chain ID: 11155111.
- Lasna chain ID: 5318007.
- Lasna system contract: `0x8888888888888888888888888888888888888888`.
- Sepolia callback proxy: `0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4`.
- Lasna L1 faucet on Sepolia: `0x9b9BB25f1A81078C544C829c5EB7822d747Cf434`, function `request(address)`.
- Aave Sepolia faucet: `0xC959483DBa39aa9E78757139af0e9a2EDEb3f42D`, function `mint(token, to, amount)`.
- Test USDC on Sepolia: `0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8`.
- ENS Sepolia controller: `0xfb3cE5D01e0f33f41DbB39035dB9745962F1f968`.
- ENS minimum registration and renewal duration: 28 days.
- ENS grace period: 90 days for ENSv1 names, 28 days for ENSv2 names. Verify the target before relying on it.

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

- The ENS controller's `renew(string,uint256)` is payable and requires the exact or greater rent price.
- The ENS `.eth` target key is the labelhash `keccak256(bytes(label))`, not the full namehash. The controller renews `label.eth` and the base registrar token ID is the labelhash.
- The reactive contract's callback payload must reserve the first argument as an `address` placeholder. The proxy overwrites it with the reactive sender.
- Callback fees are billed to the destination contract, not the reactive contract.
- A contract in debt stops receiving reactive calls or callbacks. Show debt and reserves in the app.
- The Reactive cron topics live on the legacy system address. Verify the current topic values before deployment.
- Sepolia and Lasna use different RPCs and explorers.
- Public RPCs may limit `getLogs` ranges. Chunk requests and persist the cursor.

## Commands

- `cd contracts && forge test`
- `cd contracts && forge build`
- `cd web && pnpm test`
- `cd web && pnpm lint`
- `cd web && pnpm typecheck`
- `cd web && pnpm build`

## Secrets

- Deployer key: `.keys/deployer.key`, ignored by git.
- `.env` files are ignored. Commit only `.env.example`.
