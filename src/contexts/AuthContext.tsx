
// src/contexts/AuthContext.tsx
"use client";

import type { User } from 'firebase/auth';
import { createContext, useContext, useEffect, useState, ReactNode, Suspense } from 'react';
import { auth, db } from '@/lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import type { ProcessInviteResult } from '@/lib/firebase/firestoreService';
import { processInviteAndAddMember } from '@/lib/firebase/firestoreService';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from "@/hooks/use-toast";


interface AuthContextType {
  user: User | null;
  loading: boolean;
  userRole: 'admin' | 'writer' | 'compliance' | 'reviewer' | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const PUBLIC_PATHS = ['/login', '/signup'];
const DEFAULT_AUTHENTICATED_REDIRECT = '/dashboard';
const DEFAULT_UNAUTHENTICATED_REDIRECT = '/login';

export const ROLES = {
  ADMIN: 'admin',
  WRITER: 'writer',
  COMPLIANCE: 'compliance',
  REVIEWER: 'reviewer',
} as const;

export type UserRole = typeof ROLES[keyof typeof ROLES] | null;

function AuthProviderContent({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<UserRole>(null);
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isMounted, setIsMounted] = useState(false); 

  useEffect(() => {
    setIsMounted(true); 
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setUserRole(ROLES.ADMIN); // FOR UI DEBUGGING - REMOVE FOR PRODUCTION
      } else {
        setUserRole(null); 
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []); 

  useEffect(() => {
    if (!loading && isMounted && user && searchParams) {
      const inviteToken = searchParams.get('inviteToken');
      if (inviteToken) {
        const processToken = async () => {
          try {
            if (!user.email) {
              toast({ title: "Invite Failed", description: "Your email is not available to process the invitation.", variant: "destructive" });
              const newSearchParams = new URLSearchParams(searchParams.toString());
              newSearchParams.delete('inviteToken');
              router.replace(`${pathname}?${newSearchParams.toString()}`, { scroll: false });
              return;
            }
            const result: ProcessInviteResult | null = await processInviteAndAddMember(user.uid, user.email, inviteToken);
            
            if (result) {
              let toastMessage = "";
              switch (result.status) {
                case 'newly_joined':
                  toastMessage = `Successfully joined workspace: ${result.workspaceName} as ${result.assignedRole}.`;
                  break;
                case 'already_active_member':
                  toastMessage = `You are already an active member of ${result.workspaceName}.`;
                  break;
                case 'reactivated_member':
                  toastMessage = `Reactivated membership in ${result.workspaceName} as ${result.assignedRole}.`;
                  break;
                default:
                  toastMessage = `Processed invitation for ${result.workspaceName}.`;
              }
              toast({ title: "Workspace Invitation Processed", description: toastMessage });
              
              queryClient.invalidateQueries({ queryKey: ['userWorkspaces', user.uid] });
              if (result.workspaceId) {
                queryClient.invalidateQueries({ queryKey: ['workspace', result.workspaceId, user.uid] });
                queryClient.invalidateQueries({ queryKey: ['workspaceMembers', result.workspaceId] });
              }
            } else {
              toast({ title: "Invite Invalid", description: "The invite link used is invalid, expired, or you might already be a member. No changes made.", variant: "destructive" });
            }
          } catch (error: any) {
            console.error("Error processing invite token for existing user:", error);
            toast({ title: "Invite Processing Failed", description: error.message || "Could not process workspace invitation.", variant: "destructive" });
          } finally {
            const newSearchParams = new URLSearchParams(searchParams.toString());
            newSearchParams.delete('inviteToken');
            router.replace(`${pathname}?${newSearchParams.toString()}`, { scroll: false });
          }
        };
        processToken();
      }
    }
  }, [user, loading, searchParams, router, toast, pathname, queryClient, isMounted]);


  useEffect(() => {
    if (!loading && pathname && isMounted && searchParams) { 
      const isPublicPath = PUBLIC_PATHS.includes(pathname);
      const isRootPath = pathname === "/";
      const currentInviteToken = searchParams.get('inviteToken');

      if (user) { // User is logged in
        if (isPublicPath || isRootPath) {
           // If logged in and on a public page (or root), redirect to dashboard.
           // The invite token processing for logged-in users happens in AuthenticatedLayout or its children based on URL.
          router.replace(DEFAULT_AUTHENTICATED_REDIRECT + (currentInviteToken ? `?inviteToken=${currentInviteToken}` : ''));
        }
        // If user is logged in and on an authenticated path, AuthenticatedLayout handles token if present.
      } else { // User is not logged in
        if (currentInviteToken) { // Unauthenticated user with an invite token
          router.replace(`${DEFAULT_UNAUTHENTICATED_REDIRECT}?inviteToken=${currentInviteToken}`);
        } else if (isRootPath) {
          router.replace(DEFAULT_UNAUTHENTICATED_REDIRECT);
        } else if (!isPublicPath) { 
          router.replace(DEFAULT_UNAUTHENTICATED_REDIRECT);
        }
      }
    }
  }, [user, loading, pathname, router, isMounted, searchParams]);


  if (loading && pathname && !PUBLIC_PATHS.includes(pathname) && pathname !== "/") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, loading, userRole }}>
      {children}
    </AuthContext.Provider>
  );
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>}>
      <AuthProviderContent>{children}</AuthProviderContent>
    </Suspense>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
