import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserNav } from "@/components/layout/user-nav";
import { MobileSidebar } from "@/components/layout/mobile-sidebar";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b bg-background/80 px-4 backdrop-blur-sm md:px-6">
      <MobileSidebar />
      <div className="flex w-full items-center justify-end gap-2 md:gap-4">
        {/* Future: Breadcrumbs or page title can go here */}
        <div className="flex-1">
          {/* <h1 className="text-lg font-semibold font-headline">Dashboard</h1> */}
        </div>
        <ThemeToggle />
        <UserNav />
      </div>
    </header>
  );
}
