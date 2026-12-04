import type { Metadata } from "next";

import { AppShell } from "@/components/app-shell";
import { WalletProvider } from "@/components/wallet-provider";

export const metadata: Metadata = {
  title: "Solyn App — Targets",
  description: "Manage renewal targets, vaults and proof from the Solyn app.",
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <WalletProvider>
      <AppShell>{children}</AppShell>
    </WalletProvider>
  );
}
