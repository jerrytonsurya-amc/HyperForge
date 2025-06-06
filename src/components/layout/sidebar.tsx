"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bot } from 'lucide-react';
import { navItems, type NavItem } from '@/config/dashboard';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-0 z-40 hidden h-screen w-64 flex-col border-r bg-sidebar text-sidebar-foreground shadow-lg md:flex">
      <div className="flex h-16 items-center border-b border-sidebar-border px-6">
        <Link href="/dashboard" className="flex items-center gap-2 font-semibold font-headline text-sidebar-primary-foreground">
          <Bot className="h-7 w-7 text-sidebar-primary" />
          <span className="text-lg">VisionX AI</span>
        </Link>
      </div>
      <ScrollArea className="flex-1">
        <nav className="grid items-start gap-1 px-4 py-4 text-sm font-medium">
          <TooltipProvider delayDuration={0}>
            {navItems.map((item) => (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>
                  <Link
                    href={item.disabled ? "#" : item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sidebar-foreground transition-all hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      pathname === item.href && "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90 hover:text-sidebar-primary-foreground",
                      item.disabled && "cursor-not-allowed opacity-50"
                    )}
                    aria-disabled={item.disabled}
                    tabIndex={item.disabled ? -1 : undefined}
                  >
                    <item.icon className="h-5 w-5" />
                    {item.title}
                    {item.label && (
                      <span className="ml-auto rounded-md bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                        {item.label}
                      </span>
                    )}
                  </Link>
                </TooltipTrigger>
                {item.disabled && (
                   <TooltipContent side="right" className="bg-muted text-muted-foreground">
                     Coming Soon
                   </TooltipContent>
                )}
              </Tooltip>
            ))}
          </TooltipProvider>
        </nav>
      </ScrollArea>
    </aside>
  );
}
