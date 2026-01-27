
"use client";

import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserNav } from "@/components/layout/user-nav";
import { MobileSidebar } from "@/components/layout/mobile-sidebar";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-white/10 bg-background/50 px-4 backdrop-blur-lg md:px-6">
      <MobileSidebar />
      <div className="flex w-full items-center justify-end gap-2 md:gap-4">
        <div className="flex-1">
          {/* Future: Breadcrumbs or page title can go here */}
        </div>
        <ThemeToggle />
        <UserNav />
      </div>
    </header>
  );
}
