"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, Close, ArrowUpRight } from "@/components/icons";
import { Logo } from "@/components/logo";

const links = [
  { href: "#problem", label: "Problem" },
  { href: "#how-it-works", label: "How it works" },
  { href: "/evidence", label: "Evidence" },
  { href: "#trust", label: "Security" },
];

export function SiteNav() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header className="site-nav">
        <div className="container site-nav-inner">
          <div className="site-nav-left">
            <Link href="/" aria-label="Solyn home" onClick={() => setOpen(false)}>
              <Logo tone="dark" />
            </Link>
            <nav className="site-nav-links" aria-label="Main">
              {links.map((link) => (
                <Link key={link.href} href={link.href} className="site-nav-link">
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="site-nav-right">
            <span className="chip chip-muted">Testnet</span>
            <div className="site-nav-cta">
              <Link href="/app" className="btn btn-primary btn-sm">
                Launch app
                <ArrowUpRight size={15} />
              </Link>
            </div>
            <button
              type="button"
              className="nav-menu-button"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <Close size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>
      <div id="mobile-menu" className={`mobile-menu ${open ? "is-open" : ""}`}>
        {links.map((link) => (
          <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>
            {link.label}
            <ArrowUpRight size={20} />
          </Link>
        ))}
        <Link href="/app" className="btn btn-primary" onClick={() => setOpen(false)}>
          Launch app
          <ArrowUpRight size={16} />
        </Link>
        <p className="hero-note" style={{ marginTop: 12 }}>
          Testnet only. No mainnet funds.
        </p>
      </div>
    </>
  );
}
