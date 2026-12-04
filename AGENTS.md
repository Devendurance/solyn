# CRITICAL RULES - MUST FOLLOW

- Auto-log meaningful rules to the project’s AGENTS.md.
- Auto-commit and push after every meaningful checkpoint.
- Auto-clean temporary files and build clutter.
- Keep the repository in a recoverable state.

## WRITING

- Never use em dashes. Use commas, periods, hyphens, or rewrite the sentence.
- Do not use the “It’s not X, it’s Y” correction pattern. State the correct point directly.
- Avoid choppy writing. Keep the flow natural.
- Avoid semicolons in casual replies. Use periods or normal conjunctions.
- Remove stock transitions like “however,” “furthermore,” “it’s worth noting,” and “in conclusion.”
- Use contractions in casual contexts. Say “don’t” instead of “do not.”
- Use simple words. Say “use” instead of “utilize,” “start” instead of “commence,” and “find out” instead of “ascertain.”
- Avoid mid-sentence ellipses unless you’re writing deliberate dialogue.
- Avoid parenthetical asides when the idea can fit naturally into the sentence.
- Use colons sparingly. Don’t label every paragraph or list.
- Remove chatbot filler like “Great question,” “I hope this helps,” “Let me know if,” “Here is a,” and “Let’s dive in.”
- Do not use emojis unless the user clearly wants that style. (This is specific to me, you can leave it if you like to use emojis tho)
- Do not use bold text for emphasis in normal prose.
- Challenge weak reasoning. Flag unsupported claims. Do not agree just to be polite.

## RESPONSES

- Keep responses concise and to the point unless the user asks otherwise.

## AGENT STATE

- Long-running project state lives in agent-state/:

  - project-state.md tracks what’s been built, the architecture, and important decisions.
  - memory.md tracks durable facts, conventions, and gotchas.
  - left-off.md tracks the current task, what’s done, what’s next, and known issues.
- At the start of every session, read all three files before doing anything else.
- Update them at every meaningful checkpoint: feature finished, decision made, bug found, direction changed.
- Keep them short. Bullets, not essays. left-off.md must always answer: what are we doing, what’s done, what’s next.
- When the session gets compacted or messy, a new session resumes from these files.

## CONTEXT MANAGEMENT

- When the active agent session approaches roughly 250,000 consumed context tokens, proactively compact or summarize the working context before continuing. Do this before context degradation becomes noticeable.
- Preserve the current objective, repository truth, completed checkpoints and commit hashes, architectural and product decisions, unresolved blockers, relevant environment variable names but never secret values, important implementation invariants, tests and verification state, and the exact next action.
- Do not over-compress implementation-critical details.
- After compaction, continue from the preserved state rather than re-auditing the entire repository.

## PLANNING MODE

- Always ask clarifying questions.
- Never assume the design, tech stack, or features.

## CHANGE / EDIT MODE

- After completing features, whether large or small, always run commands such as lint, type check, and next build to check code quality.

## DATABASE SCHEMA CHANGES

- Whenever you make changes to the database schema, ALWAYS run db:generate then db:migrate.
- NEVER run drizzle push.

## TESTING

- Use any testing tools and libraries available to the project to test your changes.
- Never assume your changes work; always test.
- If the project does not have any testing tools, scripts, MCP tools, or similar resources available for testing, ask the user whether testing should be skipped.

## UI DESIGN

- Always follow or reference the UI design system when creating or reviewing components or pages.
- Design System: @DESIGN.md

# PROJECT RULES

## PRODUCT

- Product name: Solyn.
- Position: a non-custodial renewal safety net for on-chain commitments that are expensive or impossible to replace.
- Launch targets: ENS names and on-chain coverage policies. The same engine supports any `IRenewable` adapter.
- Core promise: the user does not have to remember, and the system does not pretend a renewal happened when it did not.
- Testnet only until the user explicitly approves a mainnet deployment.

## SOURCE OF TRUTH

- On-chain state is the source of truth. The database and API are a read model.
- Never mark a renewal complete because a callback was requested. Read the destination state and the new expiry.
- Never fabricate transaction hashes, addresses, users, balances, timestamps, or performance numbers.
- Label every testnet value and every compressed demo parameter on screen and in the docs.
- If the chain and the database disagree, trust the chain and fix the indexer.

## BUILD ORDER

- Backend first. Contracts, deployment scripts, indexer, database, and API come before the frontend.
- Do not build frontend pages until the user has updated `DESIGN.md` and given the go-ahead.
- When the backend is complete, pause and ask the user for frontend design direction.
- Use `$draw-icons` for custom icons when frontend work begins.

## REPOSITORY

- Use pnpm for JavaScript and TypeScript.
- Keep `contracts/` (Foundry), `web/` (Next.js backend and later frontend), `scripts/`, `docs/`, and `agent-state/` at the repository root.
- `.keys/` and all environment files are ignored. Never commit a private key or secret value.
- Deployment records, ABI files, and evidence files are committed. Build output and caches are not.
- Every meaningful checkpoint gets a commit and a push.
- Before committing, run the relevant tests, lint, typecheck, and build.

## CONTRACTS

- Solidity 0.8.29, Foundry, and the official Reactive Omni library.
- Sepolia is the settlement chain. Reactive Lasna is the automation chain.
- Verify all system addresses, callback proxies, ENS addresses, and token addresses against current official sources before deployment.
- Callback methods must check both the callback proxy and the authorized reactive contract.
- Every renewal action must be idempotent and bounded by the user's configured maximum cost.
- The vault must never hold or transfer ownership of the user's ENS name. It only pays the renewal.
- The live ENS target is ENSv2. Use `SolynENSv2Adapter` with the ETHRegistrar and ETHRegistry. The Sepolia ENSv1 controller is not authorized after the migration.
- The vault supports multiple ERC20 assets per target. Do not restrict deposits to one token.
- Use Cron100 for unattended operation. Cron10 is too expensive for a long-running demo.
- V2 is the production scheduler on the live vault. The V1 vault is the archive. Keep the V1 rows and evidence visible; do not present the staging canary as the live vault.
- The read-model indexer runs from the VPS cron entry, not GitHub Actions. Keep the VPS repo and `.env.local` current.
- Pause, cancel, withdraw, and emergency recovery must work without the automation.
- Use checks-effects-interactions and a reentrancy guard. Use SafeERC20 for token transfers.
- Verify live and staging contracts on Sourcify after every deployment. Keep `scripts/verify-contracts.sh` current.

## BACKEND

- Next.js App Router, TypeScript strict mode, Drizzle ORM, Neon Postgres, viem, and Zod.
- The indexer must be idempotent. Use unique keys on chain ID, transaction hash, and log index.
- The indexer must track the last successfully indexed block and handle RPC gaps without skipping events.
- API responses must include the chain ID and explorer links for every transaction hash.
- The backend must never perform the renewal. Reactive and the vault own the renewal.
- Database changes use `db:generate` then `db:migrate`. Never use `drizzle push`.
- Tests must cover the indexer mappings, API contracts, and failure states.

## FRONTEND

- Reads use the API read model. Writes go through the user's wallet. Never move funds from a server route.
- The landing uses Lenis smooth scroll and reveal-on-scroll with a reduced-motion path.
- Use the custom icon set in `web/src/components/icons.tsx`. Do not add emoji icons.
- Buttons use inset highlights and soft neutral shadows. Do not use glow, hue gradients or gradient text.
- Every action waits for a transaction receipt before it reports success.
- Test the responsive layout at 320, 390, 768 and 1440 widths.
- `/evidence` must render the origin, Reactive and callback timeline with copyable hashes. Do not replace it with a static table.
- Keep the Playwright smoke tests and the signed UI deposit script current. The signed deposit evidence must come from the deployed app, not a local mock.

## SECURITY

- Do not add admin powers that can move user funds.
- Do not add arbitrary-call execution to the vault.
- Adapters are allowlisted. A target is bound to one adapter, one asset, one renewal function, and one maximum cost.
- A guardian may top up and pause. A guardian may not withdraw, cancel, or redirect funds.
- The deployer may wire the reactive contract once. That wiring is not repeatable.
- Document every trust assumption and every known limitation.

## VERIFICATION

- Contract tests: `cd contracts && forge test`.
- Backend tests: `cd web && pnpm test`.
- Backend checks: `cd web && pnpm lint && pnpm typecheck && pnpm build`.
- Live evidence must include origin transaction, reactive transaction, callback transaction, final on-chain expiry, and timestamps.
- Test the four layers: unit/state, invariant/fuzz, pinned-block fork, and the two-chain harness. Mocks are for isolation, never for the live evidence claim.
- Keep the targeted mutation smoke test green in CI. The live canary is operational evidence, not a substitute for a separate staging deployment.
- A judge must be able to verify every claim from the README and the evidence page without asking us.
