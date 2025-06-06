"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, Menu, X } from "lucide-react";
import { navItems, type NavItem } from "@/config/dashboard";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetClose } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useState } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function MobileSidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 md:hidden h-9 w-9"
          aria-label="Toggle navigation menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="flex flex-col p-0 bg-sidebar text-sidebar-foreground">
        <SheetHeader className="p-4 border-b border-sidebar-border">
          <SheetTitle className="flex items-center gap-2 text-left">
            <Link href="/dashboard" className="flex items-center gap-2 font-semibold font-headline text-sidebar-primary-foreground" onClick={() => setIsOpen(false)}>
              <Bot className="h-7 w-7 text-sidebar-primary" />
              <span className="text-lg">VisionX AI</span>
            </Link>
          </SheetTitle>
        </SheetHeader>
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
                      onClick={() => !item.disabled && setIsOpen(false)}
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
         <SheetClose className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-secondary md:hidden">
            <X className="h-5 w-5 text-sidebar-primary-foreground" />
            <span className="sr-only">Close</span>
        </SheetClose>
      </SheetContent>
    </Sheet>
  );
}
