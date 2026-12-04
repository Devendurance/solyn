"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Logo } from "@/components/logo";
import {
  Close,
  ExternalLink,
  Menu,
  Plus,
  Wallet,
} from "@/components/icons";
import { useWallet } from "@/components/wallet-provider";

const navItems = [
  { href: "/app", label: "Targets", icon: Wallet },
  { href: "/app/new", label: "New target", icon: Plus },
];

function shortAddress(address: string) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { address, isSepolia, connect, disconnect, switchToSepolia, isConnecting, error } = useWallet();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);

  const pageName = pathname === "/app/new" ? "New target" : "Targets";

  const sidebar = (
    <>
      <Link href="/" aria-label="Solyn home" className="app-sidebar-logo" onClick={() => setDrawerOpen(false)}>
        <Logo tone="dark" />
      </Link>
      <nav className="app-nav" aria-label="App">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="app-nav-link"
              aria-current={pathname === item.href ? "page" : undefined}
              onClick={() => setDrawerOpen(false)}
            >
              <Icon size={17} />
              {item.label}
            </Link>
          );
        })}
        <Link href="/#proof" className="app-nav-link" onClick={() => setDrawerOpen(false)}>
          <ExternalLink size={17} />
          Evidence
        </Link>
        <a
          href="https://github.com/Devendurance/solyn"
          target="_blank"
          rel="noreferrer"
          className="app-nav-link"
        >
          <ExternalLink size={17} />
          GitHub
        </a>
      </nav>
      <div className="app-sidebar-foot">
        <div className="stack gap-2">
          <span className="chip chip-muted">Testnet</span>
          <p className="footer-copy" style={{ color: "var(--mist)", lineHeight: 1.5 }}>
            Live demo: V1 scheduler.
            <br />
            V2 canary: passed one cycle.
          </p>
          <a
            href="https://github.com/Devendurance/solyn/blob/main/evidence/staging.json"
            target="_blank"
            rel="noreferrer"
            className="hash-link"
            style={{ color: "var(--ion-soft)" }}
          >
            V2 staging record
          </a>
        </div>
      </div>
    </>
  );

  return (
    <div className="app-shell">
      <aside className="app-sidebar">{sidebar}</aside>

      {drawerOpen ? (
        <div className="app-mobile-menu is-open" role="dialog" aria-label="App menu">
          <div className="app-mobile-menu-head">
            <Logo tone="dark" />
            <button
              type="button"
              className="nav-menu-button"
              aria-label="Close menu"
              onClick={() => setDrawerOpen(false)}
              style={{ display: "grid" }}
            >
              <Close size={20} />
            </button>
          </div>
          {sidebar}
        </div>
      ) : null}

      <div className="app-main">
        <header className="app-topbar">
          <div className="row gap-3">
            <button
              type="button"
              className="nav-menu-button app-menu-button"
              aria-label="Open menu"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={20} />
            </button>
            <Link href="/" className="app-mobile-brand" aria-label="Solyn home">
              <Logo tone="light" />
            </Link>
            <span className="app-breadcrumb">Solyn / {pageName}</span>
          </div>
          <div className="row gap-2">
            {address && !isSepolia ? (
              <button type="button" className="chip chip-warn" onClick={switchToSepolia} style={{ border: 0 }}>
                Wrong network
              </button>
            ) : (
              <span className="chip chip-muted app-network-chip">Sepolia</span>
            )}
            <Link href="/app/new" className="btn btn-ink btn-sm app-new-button">
              New target
              <Plus size={15} />
            </Link>
            <div style={{ position: "relative" }}>
              <button
                type="button"
                className={`wallet-button ${address ? "is-connected" : ""}`}
                onClick={() => (address ? setWalletOpen((value) => !value) : connect())}
                aria-expanded={address ? walletOpen : undefined}
                aria-haspopup={address ? "menu" : undefined}
              >
                {address ? <span className="wallet-dot" /> : <Wallet size={15} />}
                <span className="wallet-label">
                  {address ? shortAddress(address) : isConnecting ? "Connecting" : "Connect wallet"}
                </span>
              </button>
              {address && walletOpen ? (
                <div className="wallet-popover" role="menu">
                  <div className="wallet-popover-head">
                    <span className="metric-label">Connected</span>
                    <span className="mono">{shortAddress(address)}</span>
                  </div>
                  <a
                    href={`https://sepolia.etherscan.io/address/${address}`}
                    target="_blank"
                    rel="noreferrer"
                    className="wallet-popover-link"
                  >
                    View on Etherscan
                    <ExternalLink size={14} />
                  </a>
                  <button
                    type="button"
                    className="wallet-popover-link"
                    onClick={() => {
                      disconnect();
                      setWalletOpen(false);
                    }}
                  >
                    Disconnect
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>
        {error ? (
          <div className="container" style={{ paddingTop: 16 }}>
            <div className="notice notice-warn" role="alert">
              {error}
            </div>
          </div>
        ) : null}
        <main id="main" className="app-content">{children}</main>
      </div>
    </div>
  );
}
