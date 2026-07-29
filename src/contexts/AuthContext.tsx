

// src/contexts/AuthContext.tsx
"use client";

import type { User } from 'firebase/auth';
import { createContext, useContext, useEffect, useState, ReactNode, Suspense } from 'react';
import { auth, db } from '@/lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { collection, query, where, getDocs, onSnapshot } from 'firebase/firestore';
import type { ProcessInviteResult, WorkspaceMember } from '@/lib/firebase/firestoreService';
import { processInviteAndAddMember } from '@/lib/firebase/firestoreService';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from "@/hooks/use-toast";
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";


interface AuthContextType {
  user: User | null;
  loading: boolean;
  userRole: 'admin' | 'writer' | 'compliance' | 'reviewer' | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const PUBLIC_PATHS = ['/login']; 
const DEFAULT_UNAUTHENTICATED_REDIRECT = '/login'; 

export const ROLES = {
  ADMIN: 'admin',
  WRITER: 'writer',
  COMPLIANCE: 'compliance',
  REVIEWER: 'reviewer',
} as const;

export type UserRole = typeof ROLES[keyof typeof ROLES] | null;

// Helper function to determine effective role
const determineEffectiveRole = (memberRoles: WorkspaceMember['role'][]): UserRole => {
  if (memberRoles.includes('owner')) return ROLES.ADMIN; // 'owner' in a workspace still maps to the app's ADMIN role.
  if (memberRoles.includes('admin')) return ROLES.WRITER; // 'admin' in a workspace now maps to the app's WRITER role.
  if (memberRoles.includes('writer')) return ROLES.WRITER;
  if (memberRoles.includes('editor')) return ROLES.WRITER; // Map 'editor' to WRITER
  if (memberRoles.includes('compliance')) return ROLES.COMPLIANCE;
  if (memberRoles.includes('reviewer')) return ROLES.REVIEWER;
  if (memberRoles.includes('member')) return ROLES.REVIEWER; // Map generic 'member' to REVIEWER
  return null; 
};

const resolveRoleFromMembership = async (
  userId: string,
  memberRoles: WorkspaceMember['role'][]
): Promise<UserRole> => {
  const effectiveRole = determineEffectiveRole(memberRoles);
  if (effectiveRole) return effectiveRole;

  // Fallback for workspace owners missing a member record (legacy data)
  const ownedWorkspacesQuery = query(
    collection(db, 'workspaces'),
    where('ownerId', '==', userId)
  );
  const ownedWorkspaces = await getDocs(ownedWorkspacesQuery);
  if (!ownedWorkspaces.empty) return ROLES.ADMIN;

  return null;
};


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
      if (!currentUser) {
        setUserRole(null);
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Keep userRole in sync when workspace membership changes (e.g. after creating a workspace)
  useEffect(() => {
    if (!user?.uid) return;

    setLoading(true);
    const membersQuery = query(
      collection(db, 'workspaceMembers'),
      where('userId', '==', user.uid),
      where('status', '==', 'active')
    );

    const unsubscribe = onSnapshot(
      membersQuery,
      async (snapshot) => {
        const rolesFromWorkspaces = snapshot.docs.map(
          (doc) => doc.data().role as WorkspaceMember['role']
        );
        const effectiveRole = await resolveRoleFromMembership(user.uid, rolesFromWorkspaces);
        setUserRole(effectiveRole);
        setLoading(false);
      },
      (error) => {
        console.error('Error listening to user roles:', error);
        setUserRole(null);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  useEffect(() => {
    if (!loading && isMounted && user && searchParams && pathname) { 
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
            
            if (result && result.workspaceId && result.workspaceName) {
              let toastMessage = "";
              switch (result.status) {
                case 'newly_joined':
                  toastMessage = `Successfully joined workspace: ${result.workspaceName} as ${result.assignedRole}.`;
                  // Refetch roles after joining a new workspace
                  const membersCollectionRef = collection(db, 'workspaceMembers');
                  const q = query(membersCollectionRef, where('userId', '==', user.uid), where('status', '==', 'active'));
                  const memberDocsSnapshot = await getDocs(q);
                  const rolesFromWorkspaces: WorkspaceMember['role'][] = [];
                  memberDocsSnapshot.forEach(doc => rolesFromWorkspaces.push(doc.data().role as WorkspaceMember['role']));
                  setUserRole(determineEffectiveRole(rolesFromWorkspaces));
                  break;
                case 'already_active_member':
                  toastMessage = `You are already an active member of ${result.workspaceName}. Your role is ${result.assignedRole}.`;
                  break;
                case 'reactivated_member':
                  toastMessage = `Reactivated membership in ${result.workspaceName} as ${result.assignedRole}.`;
                   // Refetch roles after reactivating
                  const reactivatedMembersCollectionRef = collection(db, 'workspaceMembers');
                  const rq = query(reactivatedMembersCollectionRef, where('userId', '==', user.uid), where('status', '==', 'active'));
                  const reactivatedMemberDocsSnapshot = await getDocs(rq);
                  const reactivatedRoles: WorkspaceMember['role'][] = [];
                  reactivatedMemberDocsSnapshot.forEach(doc => reactivatedRoles.push(doc.data().role as WorkspaceMember['role']));
                  setUserRole(determineEffectiveRole(reactivatedRoles));
                  break;
                default:
                  toastMessage = `Processed invitation for ${result.workspaceName}.`;
              }
              toast({ title: "Workspace Invitation Processed", description: toastMessage });
              
              queryClient.invalidateQueries({ queryKey: ['userWorkspaces', user.uid] });
              queryClient.invalidateQueries({ queryKey: ['workspace', result.workspaceId, user.uid] });
              queryClient.invalidateQueries({ queryKey: ['workspaceMembers', result.workspaceId] });

            } else {
              toast({ title: "Invite Invalid", description: "The invite link used is invalid, expired, or you might already be a member. No changes made.", variant: "destructive" });
            }
          } catch (error: any) {
            console.error("Error processing invite token for existing user:", error);
            toast({ title: "Invite Processing Failed", description: error.message || "Could not process workspace invitation.", variant: "destructive" });
          } finally {
            const currentPath = pathname || "/"; 
            const newParams = new URLSearchParams(Array.from(searchParams.entries()));
            newParams.delete('inviteToken');
            const newQueryString = newParams.toString();
            const finalPath = newQueryString ? `${currentPath}?${newQueryString}` : currentPath;
            router.replace(finalPath, { scroll: false });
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
      const isDashboardRoot = pathname === '/dashboard';
      const currentInviteToken = searchParams.get('inviteToken');

      if (user) { 
        if (isPublicPath || isRootPath || isDashboardRoot) {
           let redirectTo: string;
            if (userRole) {
                switch(userRole) {
                    case ROLES.ADMIN:
                    case ROLES.REVIEWER:
                        redirectTo = '/dashboard';
                        break;
                    case ROLES.WRITER:
                        redirectTo = '/dashboard/ai-blog-writer';
                        break;
                    case ROLES.COMPLIANCE:
                        redirectTo = '/dashboard/workspaces';
                        break;
                    default:
                        redirectTo = '/dashboard/workspaces'; // Fallback for other roles.
                        break;
                }
            } else {
                // No role yet, probably new user. Let them see their (empty) workspaces.
                redirectTo = '/dashboard/workspaces';
            }
           router.replace(redirectTo + (currentInviteToken ? `?inviteToken=${currentInviteToken}` : ''));
        }
        
      } else { 
        if (currentInviteToken) { 
          router.replace(`${DEFAULT_UNAUTHENTICATED_REDIRECT}?inviteToken=${currentInviteToken}`);
        } else if (isRootPath) {
          router.replace(DEFAULT_UNAUTHENTICATED_REDIRECT); 
        } else if (!isPublicPath) { 
          router.replace(DEFAULT_UNAUTHENTICATED_REDIRECT);
        }
      }
    }
  }, [user, loading, userRole, pathname, router, isMounted, searchParams]);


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
