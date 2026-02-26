
"use client";

import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserNav } from "@/components/layout/user-nav";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { navItems } from "@/config/dashboard";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { Menu, PenSquare } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";

export function AppHeader() {
  const pathname = usePathname();
  const { userRole, user } = useAuth();

  const filteredNavItems = useMemo(() => {
    if (!userRole || !user) return [];
    return navItems.filter(item => {
      if (item.disabled) return false;
      
      const roleMatch = item.allowedRoles?.includes(userRole);
      
      if (item.allowedEmails) {
        return roleMatch && item.allowedEmails.includes(user.email || '');
      }

      return roleMatch;
    });
  }, [userRole, user]);

  const homeLink = pathname.startsWith('/dashboard/admin') ? '/dashboard/admin' : '/dashboard/team-dashboard';

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-white/10 bg-card/60 px-4 backdrop-blur-lg md:px-6">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 h-9 w-9"
              aria-label="Toggle navigation menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="bottom" align="start">
              {filteredNavItems.map((item) => (
                <DropdownMenuItem key={item.href} asChild>
                  <Link
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 cursor-pointer",
                      pathname === item.href && "bg-accent"
                    )}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.title}
                  </Link>
                </DropdownMenuItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>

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
