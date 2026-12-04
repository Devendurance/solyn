import { config } from "dotenv";

config({ path: ".env.local" });

async function main() {
  const { runIndexer } = await import("./run");
  const summaries = await runIndexer();
  for (const summary of summaries) {
    console.log(
      `${summary.contract} chain=${summary.chainId} blocks=${summary.fromBlock}..${summary.toBlock} events=${summary.events} projected=${summary.projected} skipped=${summary.skipped}`,
    );
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
