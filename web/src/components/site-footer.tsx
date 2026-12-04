import Image from "next/image";
import Link from "next/link";

import { Logo } from "@/components/logo";

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-top">
          <div className="footer-brand">
            <Logo tone="light" />
            <p className="footer-tagline">Keep what you can&apos;t replace.</p>
            <p className="footer-copy">© 2026 Solyn. All rights reserved.</p>
          </div>
          <div className="footer-col">
            <h3>Product</h3>
            <Link href="/#problem">Problem</Link>
            <Link href="/#how-it-works">How it works</Link>
            <Link href="/evidence">Evidence</Link>
            <Link href="/app">Launch app</Link>
          </div>
          <div className="footer-col">
            <h3>Resources</h3>
            <a href="https://github.com/Devendurance/solyn" target="_blank" rel="noreferrer">
              GitHub
            </a>
            <a
              href="https://github.com/Devendurance/solyn/blob/main/evidence/verification.md"
              target="_blank"
              rel="noreferrer"
            >
              Live evidence
            </a>
            <a
              href="https://github.com/Devendurance/solyn/blob/main/docs/security.md"
              target="_blank"
              rel="noreferrer"
            >
              Security model
            </a>
            <Link href="/#trust">Trust</Link>
          </div>
          <div className="footer-col">
            <h3>Status</h3>
            <span className="footer-copy" style={{ display: "block", padding: "6px 0" }}>
              Testnet
            </span>
            <span className="footer-copy" style={{ display: "block", padding: "6px 0" }}>
              Unaudited
            </span>
            <span className="footer-copy" style={{ display: "block", padding: "6px 0" }}>
              Sepolia · Lasna
            </span>
          </div>
        </div>
        <div className="footer-rule" />
        <div className="footer-status">
          <span>Testnet only. Unaudited. Built for the Reactive Omni Buildathon.</span>
          <span>Continuity, without custody.</span>
        </div>
      </div>
      <div className="footer-engraving" aria-hidden="true">
        <Image
          src="/images/footer-engraving.png"
          alt=""
          fill
          sizes="100vw"
          style={{ objectFit: "cover", objectPosition: "center 42%", mixBlendMode: "multiply" }}
        />
      </div>
    </footer>
  );
}
