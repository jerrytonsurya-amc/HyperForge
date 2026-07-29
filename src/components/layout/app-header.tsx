
"use client";

import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserNav } from "@/components/layout/user-nav";
import { MobileSidebar } from "@/components/layout/mobile-sidebar";
import { PenSquare } from "lucide-react";
import Link from "next/link";

export function AppHeader() {
  const homeLink = '/dashboard';

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-white/10 bg-card/60 px-4 backdrop-blur-lg md:px-6">
      <MobileSidebar />

      <div className="flex w-full items-center justify-between">
        <Link href={homeLink} className="flex items-center gap-2 font-semibold font-headline text-foreground ml-2">
            <PenSquare className="h-7 w-7 text-primary" />
            <span className="text-lg hidden sm:inline-block">HyperForge</span>
        </Link>
        <div className="flex items-center gap-2 md:gap-4">
            <ThemeToggle />
            <UserNav />
        </div>
      </div>
    </header>
  );
}
