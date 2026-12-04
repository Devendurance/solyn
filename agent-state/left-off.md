# Solyn Left Off

## What we are doing

Building Solyn, a renewal safety net for ENS names and on-chain coverage policies. Backend first. Frontend paused until `DESIGN.md` is updated.

## Done

- Locked product direction and name.
- Wrote PRD, TRD, architecture, project plan, AGENTS, and design placeholder.
- Created agent state files.
- Generated testnet deployer wallet and stored the key locally.

## Next

1. Initialize git and create the public repository.
2. Commit and push the docs.
3. Scaffold contracts and vendor the Reactive Omni library.
4. Implement the vault, reactive contract, adapters, and mocks.
5. Run local tests.

## Blockers

- Sepolia ETH has not been sent yet. Address `0x5424A9849Dd1C8Fbc2328b81942C9477ae979A90` on Ethereum Sepolia. 0.2 SepETH recommended.
- Neon and Vercel access still need to be verified.
- Frontend deliberately paused.

## Known issues

- The architecture diagram has one typo in a Mermaid state name that needs fixing.
- The exact ENS base registrar and name wrapper addresses must be verified before deployment.
- The exact cron topic and callback gas limits must be verified against the current Reactive docs.
