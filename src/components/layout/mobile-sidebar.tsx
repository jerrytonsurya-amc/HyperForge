
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bot, Menu, X, LogOut, Loader2 } from "lucide-react";
import { navItems } from "@/config/dashboard";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetClose } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import React, { useState, useMemo } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth, ROLES } from '@/contexts/AuthContext'; // Import useAuth and ROLES

export function MobileSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isLogoutAlertOpen, setIsLogoutAlertOpen] = useState(false);
  const { userRole, user } = useAuth(); // Get userRole and user from AuthContext

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await signOut(auth);
      toast({ title: "Logged Out", description: "You have been successfully logged out." });
      setIsOpen(false); // Close sidebar
      router.push("/login");
    } catch (error) {
      toast({
        title: "Logout Failed",
        description: "An error occurred while logging out. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoggingOut(false);
      setIsLogoutAlertOpen(false);
    }
  };

  const filteredNavItems = useMemo(() => {
    if (!userRole || !user) return [];
    
    return navItems.filter(item => {
      if (item.disabled) return false;
      const roleMatch = item.allowedRoles?.includes(userRole);
      
      // If allowedEmails is specified, user's email must be in the list
      if (item.allowedEmails) {
        return roleMatch && item.allowedEmails.includes(user.email || '');
      }

      return roleMatch;
    });
  }, [userRole, user]);

  const homeLink = pathname.startsWith('/dashboard/admin') ? '/dashboard/admin' : '/dashboard/team-dashboard';

  return (
    <AlertDialog open={isLogoutAlertOpen} onOpenChange={setIsLogoutAlertOpen}>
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
        <SheetContent side="left" className="flex flex-col p-0 bg-gradient-to-b from-blue-950 to-slate-900 text-sidebar-foreground border-r border-white/10">
          <SheetHeader className="p-4 border-b border-sidebar-border">
            <SheetTitle className="flex items-center gap-2 text-left">
              <Link href={homeLink} className="flex items-center gap-2 font-semibold font-headline text-sidebar-primary-foreground" onClick={() => setIsOpen(false)}>
                <Bot className="h-7 w-7 text-sidebar-primary" />
                <span className="text-lg">HyperForge</span>
              </Link>
            </SheetTitle>
          </SheetHeader>
          <ScrollArea className="flex-1">
            <nav className="grid items-start gap-1 px-4 py-4 text-sm font-medium">
              <TooltipProvider delayDuration={0}>
                {filteredNavItems.map((item) => (
                  <Tooltip key={item.href}>
                    <TooltipTrigger asChild>
                      <Link
                        href={item.disabled ? "#" : item.href}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sidebar-foreground transition-all hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                          pathname === item.href && "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90 hover:text-sidebar-primary-foreground",
                          item.disabled && "cursor-not-allowed opacity-50"
                        )}
                        onClick={() => {
                          if (!item.disabled) setIsOpen(false);
                        }}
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
           <div className="mt-auto p-4 border-t border-sidebar-border">
            <AlertDialogTrigger asChild>
              <Button variant="ghost" className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" onClick={() => setIsLogoutAlertOpen(true)}>
                <LogOut className="mr-2 h-5 w-5" />
                Log Out
              </Button>
            </AlertDialogTrigger>
          </div>
           <SheetClose
              onClick={() => setIsOpen(false)}
              className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-secondary md:hidden"
            >
              <X className="h-5 w-5 text-sidebar-primary-foreground" />
              <span className="sr-only">Close</span>
          </SheetClose>
        </SheetContent>
      </Sheet>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Confirm Logout</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to log out of HyperForge?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => setIsLogoutAlertOpen(false)} disabled={isLoggingOut}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleLogout} disabled={isLoggingOut}>
            {isLoggingOut && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Log out
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
