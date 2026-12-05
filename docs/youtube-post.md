# YouTube post copy

## Title

Solyn: A Non-Custodial Renewal Safety Net for ENS and On-Chain Policies

Alternates:

- You Forgot to Renew Your ENS Name. Solyn Doesn't.
- Solyn: Set It Once, Let the Chain Remember

## Description

Solyn is a non-custodial renewal safety net for on-chain commitments that are expensive or impossible to replace. You fund a vault, set a renewal window and a maximum cost, and a Reactive contract on Lasna owns the schedule and retry state. The vault re-checks the live expiry, owner, quote, balance and cost cap before it pays. You keep ownership.

This is the full demo for the Reactive Omni Buildathon, Set It and Forget It track.

What the film covers:

0:00 A missed renewal
0:11 The Hayden.eth failure
0:35 How Solyn works
0:57 The live V2 cycle on Sepolia
1:39 ENS proof, next expiry 26 February 2027
1:53 Failure and recovery, invalid caller rejection
2:11 Guardian and owner permissions
2:24 Tests, invariants and source verification
2:37 Close

The demo runs on testnet. The live V2 vault and scheduler are on Sepolia and the Reactive contract is on Lasna. The policy target uses a compressed 300 second term so a full cycle fits in the film. The live V2 deployment runs the Cron100 tier only. The contracts are unaudited.

Links:

Live app: https://trysolyn.vercel.app
Evidence: https://trysolyn.vercel.app/evidence
Code: https://github.com/Devendurance/solyn
Submission notes and transcript: https://github.com/Devendurance/solyn/blob/main/docs/submission.md

Built with Solidity, Foundry, Reactive Network, Next.js, Drizzle, Neon Postgres and viem.

Credits:

Narration: ElevenLabs, Daniel voice
Music: "Miss You" by Eugenio Mininni, Mixkit Free License
Sound effects: Mixkit

#ENS #Ethereum #ReactiveNetwork

## Tags

solyn, ENS, ENSv2, ethereum, sepolia, reactive network, reactive omni, smart contract, renewal automation, non custodial, defi, web3, hackathon, dorahacks, foundry, nextjs

## Upload notes

- Set the video language to English.
- Paste captions from `evidence/video/captions.srt` if YouTube asks. The film already has burned captions, so keep the uploaded track optional.
- Answer the altered or synthetic content question. The narration is a synthetic ElevenLabs voice.
- Use the live app URL in the description so judges can reach the deployed product in one click.
