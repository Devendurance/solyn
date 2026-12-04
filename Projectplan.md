# Solyn Project Plan

Version: 0.1  
Status: active  
Date: 2026-12-04  
Deadline: 2026-12-05 20:00 UTC  
Track: Reactive Omni Buildathon, Set It and Forget It

## 1. Objective

Deliver Solyn as a complete, verifiable renewal safety net and a credible first-place contender in the Set It and Forget It track.

The submission must include:

- Deployed Reactive and destination contracts.
- Real ENS renewals and real policy renewals on Sepolia and Lasna.
- Several complete origin to callback loops with public hashes.
- A failure and recovery case.
- A backend with a real indexer, database, and API.
- A polished frontend after the design pause.
- Tests, architecture docs, deployment docs, and a verification guide.
- A demo video under three minutes.
- A public repository with no secrets.

## 2. Guiding constraints

- Backend first. Contracts, deployment, indexer, database, and API come before the frontend.
- Do not build the frontend until the user updates `DESIGN.md` and gives the go-ahead.
- No fabricated evidence. Every claim links to a transaction, a test, or a command.
- Testnet only. Label every compressed demo parameter.
- Keep the repository recoverable. Commit and push at every meaningful checkpoint.
- Freeze scope at P0. Add P1 only after the core loop and evidence are complete.

## 3. Workstreams

| Workstream | Output | Owner |
|---|---|---|
| Product and docs | PRD, TRD, architecture, plan, AGENTS, design placeholder | Agent |
| Contracts | Vault, reactive, ENS adapter, policy, interfaces, tests | Agent |
| Deployment | Sepolia and Lasna contracts, wiring, funding | Agent, user funds |
| Live evidence | ENS loops, policy loops, failure and recovery | Agent |
| Backend | Neon schema, Drizzle migrations, indexer, API, tests | Agent |
| Frontend | Design system, pages, wallet flows, evidence UI | Paused for user design input |
| Verification | Evidence ledger, verification guide, explorer links | Agent |
| Submission | README, video, DoraHacks fields, final audit | Agent, user review |

## 4. Timeline

Times are UTC and assume work starts immediately. The plan is aggressive. The buffer is intentional.

### Dec 4, 12:00 to 14:00, foundation

- Lock the product direction and name.
- Write PRD, TRD, architecture, plan, AGENTS, and agent state.
- Initialize git and create the public repository.
- Confirm the backend stack.
- Discover Neon and Vercel access.
- Scaffold the contracts and backend directories.

Checkpoint: docs committed and pushed. Repository public.

### Dec 4, 14:00 to 20:00, contracts and local tests

- Vendor the Reactive Omni library.
- Implement `IRenewable`, `SolynVault`, `SolynReactive`, `ENSAdapter`, and `CarePolicy`.
- Implement mocks for system, ENS, policy, and USDC.
- Write unit and integration tests for success, duplicate, invalid caller, insufficient balance, cost above cap, paused, cancelled, expired, ownership changed, and recovery.
- Run `forge test`.
- Run a local end-to-end test with a mock clock.

Checkpoint: contracts compile, tests pass, commit and push.

### Dec 4, 20:00 to 23:00, deployment and first live loops

- Verify Sepolia, Lasna, ENS, callback proxy, and USDC addresses.
- Deploy to Lasna and Sepolia.
- Wire the reactive contract to the vault.
- Fund the reactive contract with lREACT.
- Deposit callback fees.
- Register a demo ENS name.
- Deploy and purchase a demo policy.
- Add and fund targets.
- Run the first ENS renewal and the first policy renewal.
- Record hashes, timestamps, and final state.

Checkpoint: at least one complete loop per target type. Commit deployment records and evidence.

Funding gate: the deployer wallet must have Sepolia ETH before this phase. Address `0x5424A9849Dd1C8Fbc2328b81942C9477ae979A90` on Ethereum Sepolia. Recommended 0.2 SepETH.

### Dec 5, 00:00 to 06:00, live reliability evidence

- Run at least three ENS loops.
- Run at least three policy loops.
- Create a low-balance failure, top up, and recover.
- Create a paused or cancelled target and verify the callback rejection.
- Create a duplicate or stale callback test.
- Record latency from origin event to confirmed new expiry.
- Write `evidence/loops.json` and `evidence/verification.md`.

Checkpoint: evidence complete, commit and push.

### Dec 5, 06:00 to 12:00, backend

- Create the Neon project and database branches.
- Implement the Drizzle schema and migrations.
- Implement the indexer for Sepolia and Lasna events.
- Implement the API endpoints.
- Write Vitest tests for decoding, idempotency, projections, and API contracts.
- Run typecheck, lint, tests, and production build.
- Deploy the API to Vercel and verify with real indexed data.

Checkpoint: API live, indexer caught up, tests pass, commit and push.

### Dec 5, 12:00, design pause

- Pause frontend work.
- Ask the user to update `DESIGN.md` with the visual system, references, and constraints.
- Do not start frontend pages before the user responds.

### Dec 5, 12:00 to 16:00, frontend

- Implement the landing page, app dashboard, target detail, add target flow, funding flow, and evidence page.
- Use the approved design system and `$draw-icons` for custom icons.
- Connect to the API and direct chain reads.
- Test the main flows on desktop and mobile.
- Run Playwright smoke tests.

Checkpoint: app deployed to Vercel, commit and push.

### Dec 5, 16:00 to 18:00, documentation and video

- Finalize README, architecture diagrams, deployment guide, testing guide, verification guide, security notes, and known limitations.
- Record the demo video under three minutes.
- Verify every link and transaction hash.
- Prepare the DoraHacks submission fields.

Checkpoint: video uploaded, docs complete, commit and push.

### Dec 5, 18:00 to 19:30, final audit

- Score the project against the four judging criteria.
- Verify the public repository has no secrets.
- Verify contracts are source-verified where possible.
- Verify every transaction hash on the correct explorer.
- Verify the live app works from a fresh browser.
- Fix critical issues only.

Checkpoint: submission ready.

### Dec 5, 19:30 to 20:00, submit

- Submit the public repository, deployed addresses, transaction hashes, and video.
- Confirm the submission is recorded before 20:00 UTC.

## 5. Critical path

```
Approval and docs
    -> contracts
    -> local tests
    -> Sepolia funding
    -> deployment
    -> live loops and evidence
    -> backend indexer and API
    -> design pause
    -> frontend
    -> docs and video
    -> final audit and submission
```

The longest dependencies are the Sepolia funding and the live loops. The backend can start as soon as the deployment records exist. The frontend waits for the design file and the API.

## 6. Risks and responses

| Risk | Probability | Impact | Response |
|---|---|---|---|
| Sepolia funding arrives late | Medium | High | Build and test locally. Deploy as soon as funds arrive. Keep the live loop script ready. |
| ENS Sepolia controller behavior differs from the v1 ABI | Medium | High | Verify the current controller and base registrar before deploy. Keep the policy target as the fallback live loop. Use a fork test. |
| ENS 28-day minimum weakens the live countdown | High | Medium | Use a compressed window and a minimum renewal interval. Label it. Test the real countdown with a mock clock. |
| RPC rate limits or outages | Medium | Medium | Use chunked log queries, a dedicated RPC if available, and direct chain reads in the app. |
| Reactive callback fees or lREACT run out | Medium | High | Show both reserves. Add top-up flows. Keep a buffer. Test the recovery. |
| Neon access is not available | Low | Medium | Use a local Postgres for development. Ask the user for a Neon connection string. |
| Vercel Cron frequency is limited | Medium | Low | Use a local indexer or GitHub Actions schedule for the demo. Document the production path. |
| Frontend design pause takes too long | Medium | High | Prepare the backend and evidence. Keep a minimal fallback app plan. |
| Time | High | High | Freeze scope at P0. Cut P1 features, not evidence or verification. |

## 7. Scope control

### Must ship

- ENS target and renewal.
- Policy target and renewal.
- Reactive cron and retry state machine.
- Vault enforcement and callback authentication.
- Funding health and recovery.
- Pause, cancel, withdraw.
- Indexer, database, API.
- Evidence page and verification guide.
- Public repository and video.

### Ship if time allows

- Notifications.
- Multiple ENS names per wallet.
- Second real adapter.
- Public target status pages.
- Mainnet plan.

### Cut first

- Email and Telegram notifications.
- Historical charts.
- Advanced analytics.
- ENS portfolio import.
- Multi-language support.
- Mobile app.

## 8. Verification checklist

- [ ] Contracts deployed on Sepolia and Lasna.
- [ ] Reactive contract wired to the vault.
- [ ] At least one ENS loop with origin, reactive, callback, and new expiry.
- [ ] At least three ENS loops.
- [ ] At least three policy loops.
- [ ] Failure and recovery loop.
- [ ] Duplicate or invalid callback rejection.
- [ ] Paused and cancelled rejection.
- [ ] Indexer caught up with no gaps.
- [ ] API returns the same state as the chain.
- [ ] Frontend shows live state and evidence.
- [ ] Every transaction hash resolves on the correct explorer.
- [ ] README and verification guide complete.
- [ ] Video under three minutes.
- [ ] Public repository has no secrets.
- [ ] DoraHacks submission recorded before the deadline.

## 9. Definition of done

Solyn is done when a stranger can open the public app, pick a live target, see its real expiry and renewal history, follow the origin, Reactive, and callback transactions, and confirm the new expiry on-chain without asking us for help.

The project is submission-ready when the contracts, backend, frontend, tests, docs, evidence, and video all describe the same system and every claim is verifiable.
