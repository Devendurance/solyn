#!/usr/bin/env python3
"""Targeted mutation smoke test for the Solyn vault.

This is not an exhaustive mutant generator. It applies a small set of
security-critical source mutations, runs the test that is supposed to catch
each one, and fails if a mutation survives. The goal is to prove the suite
guards the callback authorization, ownership, cost, idempotency, accounting
and renewal-advancement checks.

Run from the repository root or the contracts directory:

    python3 contracts/scripts/mutation_test.py
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path


CONTRACTS = Path(__file__).resolve().parents[1]
ROOT = CONTRACTS.parent
VAULT = CONTRACTS / "src" / "SolynVault.sol"
EVIDENCE = ROOT / "evidence" / "mutation.json"
FORGE = shutil.which("forge") or str(Path.home() / ".foundry" / "bin" / "forge")


@dataclass(frozen=True)
class Mutation:
    name: str
    description: str
    original: str
    mutated: str
    test: str


MUTATIONS = [
    Mutation(
        name="callback_sender",
        description="Accept any reactive sender injected by the callback proxy.",
        original="onlyCallbackSender(reactive_)",
        mutated="onlyCallbackSender(_CALLBACK_SENDER)",
        test="testWrongReactiveRejected",
    ),
    Mutation(
        name="cost_cap",
        description="Remove the per-target maximum renewal cost check.",
        original="if (cost > t.maxCost) {",
        mutated="if (cost > type(uint256).max) {",
        test="testCostAboveCapFails",
    ),
    Mutation(
        name="renewal_interval",
        description="Remove the minimum interval between renewals.",
        original="if (t.lastRenewedAt != 0 && block.timestamp < t.lastRenewedAt + t.minRenewalInterval) {",
        mutated="if (false) {",
        test="testMinimumRenewalIntervalStopsSecondRenewal",
    ),
    Mutation(
        name="owner_guard",
        description="Renew even when the target owner changed.",
        original="if (liveOwner != t.owner) {",
        mutated="if (false) {",
        test="testOwnershipChangedStopsTarget",
    ),
    Mutation(
        name="balance_debit",
        description="Do not debit the target balance after a renewal.",
        original="t.balance -= cost;",
        mutated="t.balance -= 0;",
        test="testAddAndRenewEth",
    ),
    Mutation(
        name="expiry_advance",
        description="Accept a renewal that did not advance the live expiry.",
        original="if (adapterExpiry <= liveExpiry || confirmedExpiry <= liveExpiry || adapterExpiry != confirmedExpiry) {",
        mutated="if (false) {",
        test="testRenewalThatDoesNotAdvanceReverts",
    ),
    Mutation(
        name="adapter_allowlist",
        description="Allow an adapter that was never allowlisted.",
        original="if (!allowedAdapters[adapter]) revert AdapterNotAllowed();",
        mutated="if (false) revert AdapterNotAllowed();",
        test="testAdapterNotAllowedRejected",
    ),
    Mutation(
        name="guarded_withdraw",
        description="Let a non-owner withdraw a target balance.",
        original="""        if (msg.sender != t.owner) revert NotTargetOwner();
        if (amount == 0 || amount > t.balance) revert InsufficientTargetBalance();""",
        mutated="""        if (msg.sender == address(0)) revert NotTargetOwner();
        if (amount == 0 || amount > t.balance) revert InsufficientTargetBalance();""",
        test="testGuardianCanDepositButNotWithdraw",
    ),
]


def run_forge(test: str) -> tuple[bool, str]:
    result = subprocess.run(
        [FORGE, "test", "--match-test", test, "-q"],
        cwd=CONTRACTS,
        capture_output=True,
        text=True,
        env=os.environ.copy(),
    )
    output = (result.stdout + result.stderr).strip()
    return result.returncode == 0, output


def main() -> int:
    if not VAULT.exists():
        print(f"vault source not found: {VAULT}", file=sys.stderr)
        return 2

    original_source = VAULT.read_text()
    baseline_ok, baseline_output = run_forge("SolynVaultTest")
    if not baseline_ok:
        print("baseline SolynVaultTest failed; refusing to score mutations", file=sys.stderr)
        print(baseline_output, file=sys.stderr)
        return 2

    results = []
    survivors = 0
    try:
        for mutation in MUTATIONS:
            if original_source.count(mutation.original) != 1:
                results.append(
                    {
                        "name": mutation.name,
                        "description": mutation.description,
                        "status": "invalid_mutation",
                        "test": mutation.test,
                    }
                )
                survivors += 1
                print(f"INVALID  {mutation.name}: source anchor not unique")
                continue

            VAULT.write_text(original_source.replace(mutation.original, mutation.mutated))
            passed, output = run_forge(mutation.test)
            VAULT.write_text(original_source)

            if passed:
                status = "survived"
                survivors += 1
                print(f"SURVIVED {mutation.name}: {mutation.test} still passed")
            else:
                status = "killed"
                print(f"KILLED   {mutation.name}: {mutation.test} failed as expected")

            results.append(
                {
                    "name": mutation.name,
                    "description": mutation.description,
                    "status": status,
                    "test": mutation.test,
                    "output": output[-1200:],
                }
            )
    finally:
        VAULT.write_text(original_source)

    report = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "kind": "targeted-mutation-smoke-test",
        "note": "Not an exhaustive mutant generator. Each entry is a deliberate security regression that the named test must catch.",
        "mutations": len(MUTATIONS),
        "killed": len(MUTATIONS) - survivors,
        "survived": survivors,
        "score": round((len(MUTATIONS) - survivors) / len(MUTATIONS), 4),
        "ok": survivors == 0,
        "results": results,
    }
    EVIDENCE.parent.mkdir(parents=True, exist_ok=True)
    EVIDENCE.write_text(json.dumps(report, indent=2) + "\n")
    print(f"\nMutation score: {report['killed']}/{report['mutations']} killed")
    print(f"Report: {EVIDENCE}")
    return 0 if survivors == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
