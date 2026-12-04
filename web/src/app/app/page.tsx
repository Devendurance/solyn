import type { Metadata } from "next";

import { DashboardClient } from "@/components/dashboard-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Targets — Solyn",
  description: "Inspect live renewal targets, vault balances and the proof trail.",
};

export default function AppPage() {
  return <DashboardClient />;
}
