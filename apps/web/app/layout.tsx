import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KESE · Monad testnet",
  description: "Ahi sandığından ilham alan ortak borç destek havuzu. Sırayı sözleşme belirler.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
