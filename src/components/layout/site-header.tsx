"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function SiteHeader() {
  const pathname = usePathname();
  const isHome = pathname === "/";

  return (
    <header
      className={
        isHome
          ? "absolute top-0 left-0 right-0 z-10"
          : "border-b border-[#1e1e1e] bg-[#0d0d0d]"
      }
    >
      <div className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-[#f0f0f0]">
          <Link href="/" className="hover:opacity-80 transition-opacity">
            ShopIntelligence
          </Link>
        </h1>
      </div>
    </header>
  );
}
