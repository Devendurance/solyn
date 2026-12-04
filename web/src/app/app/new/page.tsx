import type { Metadata } from "next";

import { NewTargetClient } from "@/components/new-target-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New target — Solyn",
  description: "Add an ENSv2 name or coverage policy to the Solyn renewal vault.",
};

export default function NewTargetPage() {
  return <NewTargetClient />;
}
