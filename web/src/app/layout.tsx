import type { Metadata, Viewport } from "next";
import { DM_Sans, Georama, Instrument_Serif } from "next/font/google";

import "./globals.css";

const display = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-display",
  display: "swap",
});

const sans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const label = Georama({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-label",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Solyn — Renewal safety net",
  description:
    "Solyn is a non-custodial renewal safety net for ENSv2 names and on-chain coverage policies. Fund a vault, set your limits, and keep the proof.",
  metadataBase: new URL("https://trysolyn.vercel.app"),
  openGraph: {
    title: "Solyn — Keep what you can't replace",
    description:
      "A non-custodial renewal safety net for on-chain commitments. Live on Sepolia and Reactive Lasna. Testnet only.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#08070A",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${label.variable}`}>
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
