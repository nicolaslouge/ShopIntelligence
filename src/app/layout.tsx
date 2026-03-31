import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import SiteHeader from "@/components/layout/site-header";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ShopIntelligence",
  description:
    "Competitive catalog analysis for Shopify stores. Compare pricing, assortment, and strategy across 2-4 stores.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <div className="min-h-screen flex flex-col">
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <footer className="border-t border-[#1e1e1e] bg-[#0d0d0d]">
            <div className="max-w-7xl mx-auto px-4 py-4 text-base text-[#888] flex items-center justify-between">
              <span>No login. No scraping. Public Shopify data only.</span>
              <span>Made with <span aria-hidden="true">❤️</span><span className="sr-only">love</span> in Canada</span>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
