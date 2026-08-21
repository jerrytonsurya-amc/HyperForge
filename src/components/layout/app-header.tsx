
"use client";

import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserNav } from "@/components/layout/user-nav";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-end gap-2 border-b border-white/10 bg-card/60 px-4 backdrop-blur-lg md:gap-4 md:px-6">
      <ThemeToggle />
      <UserNav />
    </header>
  );
}
