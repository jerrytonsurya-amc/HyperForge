
// src/contexts/AuthContext.tsx
"use client";

import type { User } from 'firebase/auth';
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { auth, db } from '@/lib/firebase'; // Import db
import { onAuthStateChanged } from 'firebase/auth';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { collection, query, where, getDocs, limit } from 'firebase/firestore'; // Import Firestore functions
import type { ProcessInviteResult } from '@/lib/firebase/firestoreService'; // Import the type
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

export const AuthProvider = ({ children }: { children: ReactNode }) => {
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
        // console.log(`AuthContext: User ${currentUser.uid} detected. FORCING ADMIN ROLE FOR UI DEBUGGING.`);
        setUserRole(ROLES.ADMIN);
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
              router.replace(pathname, { scroll: false }); // Clear token by removing it from displayed URL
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
              
              // Invalidate relevant queries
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
    if (!loading && pathname && isMounted) { 
      const isPublicPath = PUBLIC_PATHS.includes(pathname);
      const isRootPath = pathname === "/";

      if (user) { // User is logged in
        if (isPublicPath || isRootPath) {
          router.replace(DEFAULT_AUTHENTICATED_REDIRECT);
        }
      } else { // User is not logged in
        if (isRootPath) {
          router.replace(DEFAULT_UNAUTHENTICATED_REDIRECT); // Changed from '/signup' to '/login'
        } else if (!isPublicPath) { // If on a protected path (and not root)
          router.replace(DEFAULT_UNAUTHENTICATED_REDIRECT); // Redirect to login
        }
        // If on a public path (like /login or /signup already), do nothing
      }
    }
  }, [user, loading, pathname, router, isMounted]);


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

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
