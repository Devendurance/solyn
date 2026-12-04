# Solyn Security Model

Status: testnet pilot, unaudited.

## Actors

| Actor | Can do | Cannot do |
|---|---|---|
| Target owner | Add a target, deposit, withdraw, pause, resume, cancel, update the rule, set a guardian | Move another owner's funds |
| Guardian | Deposit, pause | Withdraw, cancel, change the recipient or adapter |
| Deployer | Wire the reactive contract once, wire the ETH reserve once | Move user funds, change a target owner, bypass the vault checks |
| Reactive contract | Request a health or renewal check through the callback proxy | Move funds directly, choose a new recipient, bypass the vault checks |
| Callback proxy | Deliver an authorized callback | Call an arbitrary method with a forged reactive sender |
| Indexer and API | Read events and serve state | Trigger a renewal or move funds |
| External target | Quote and receive the renewal payment | Take funds beyond the quoted cost |

## Callback path

1. The reactive contract requests `checkAndRenew(address,uint256)` through `SYSTEM.requestCallbackV_1_0`.
2. The destination callback proxy overwrites the first payload argument with the reactive contract address.
3. The vault checks `msg.sender` equals the configured callback proxy.
4. The vault checks the injected address equals the configured reactive contract.
5. The vault reads the live expiry, owner, quote, balance and maximum cost.
6. The vault refuses paused, cancelled, lapsed, expired, unowned, underpriced and underfunded targets.
7. The vault writes the new expiry only after the adapter and the target agree on the new value.

A direct call from an EOA or a different reactive contract reverts.

## Fund isolation

- ETH renewal funds live in `EthReserve`, not in the vault.
- The vault's own ETH balance can be used to settle callback fee debt.
- Target ETH cannot be consumed by `pay()` or `coverDebt()`.
- ERC20 renewal funds live in the vault, but callback fees are charged in ETH, so ERC20 target funds are not reachable by callback debt.
- The reserve is wired to one vault once. The vault is wired to one reactive contract once.

## Invariants

- A target cannot spend more than its recorded balance.
- The ETH reserve balance for a target equals the vault's recorded ETH balance for that target.
- The vault's ERC20 balance is at least the sum of the recorded ERC20 target balances for that token.
- A target's expiry never moves backward through a renewal.
- A cancelled target's expiry is frozen.
- A renewal updates the stored expiry from the live target, not from an estimate.
- A duplicate callback cannot pay twice for the same cycle.
- Only the proxy and the authorized reactive contract can execute a renewal.
- The target owner cannot be changed by the automation.

## Known limitations

- Contracts are unaudited.
- Testnet only.
- The ENSv1 adapter is retained for legacy names but is not wired on Sepolia after the ENSv2 migration.
- The reference coverage policy is a project-created service, not a third-party insurer.
- The live app uses the V2 scheduler and the V2 vault. The V1 vault is the archive. The earlier V2 staging canary is a separate deployment and passed one compressed renewal cycle. The live V2 deployment currently runs the Cron100 tier. A future deployment should use multiple cron tiers to lower the idle reserve burn.
- V2 does not yet subscribe directly to external ENSv2 or coverage renewal events. The vault live check reconciles those cases on the next cycle.
- The V2 staging canary used a 300 second policy term and was paused after one cycle. It is not a long-duration production run.
- The indexer is a read model. A judge should verify critical state on chain.
- The API and VPS are operational dependencies for the read model, not for the on-chain renewals.
- The live database is the Neon project `solyn-live` under the owner org. The older `solyn` project is stale and should be removed. Delete and recreate credentials through the Neon console if access changes.

## Money and authority

- The vault never holds the ENS name or the policy NFT.
- The vault can only call the adapter bound to a target.
- The adapter can only renew the specific target key and duration.
- The user can withdraw unused funds at any time.
- The guardian can pause and top up. The guardian cannot withdraw or redirect funds.

## Monitoring and alerts

- The live canary checks indexer freshness, chain state agreement, expired targets, reserves and debt every fifteen minutes. Read-model drift is a warning. Critical findings fail the run.
- Critical findings exit non-zero and are posted to `ALERT_WEBHOOK_URL` when configured.
- Reconciliation reports are written to `~/.local/state/solyn/` on the VPS so routine checks do not dirty the repository.
- The canary is operational monitoring for the live testnet, not an independent staging environment.

## Static analysis

Run Slither from the repository root:

```bash
cd contracts
slither . --config-file ../slither.config.json
```

The CI security job is advisory while findings are triaged.

## Reporting

This is a hackathon testnet project. Do not use it with mainnet funds. For a security report, open a private issue or contact the repository owner.
