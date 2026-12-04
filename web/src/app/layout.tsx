import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Solyn API",
  description: "Solyn renewal safety net backend",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "ui-sans-serif, system-ui, sans-serif", margin: 0, padding: 24 }}>
        {children}
      </body>
    </html>
  );
}
