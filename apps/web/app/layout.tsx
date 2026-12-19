import type { Metadata } from "next";
import { Inter, Lora } from "next/font/google";
import "./globals.css";

// Self-hosted at build time by next/font; latin-ext covers ş, ğ, ı, İ.
const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-sans", display: "swap" });
const lora = Lora({ subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"], variable: "--font-serif", display: "swap" });

export const metadata: Metadata = {
  title: "KESE · Monad testnet",
  description: "Ahi sandığından ilham alan ortak borç destek havuzu. Sırayı sözleşme belirler.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${inter.variable} ${lora.variable}`}>
      <body>{children}</body>
    </html>
  );
}
