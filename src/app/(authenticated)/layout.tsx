
"use client";

import React, { useEffect, type ReactNode } from 'react';
import { AppHeader } from '@/components/layout/app-header';
import { Sidebar } from '@/components/layout/sidebar';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { processInviteAndAddMember, type ProcessInviteResult } from '@/lib/firebase/firestoreService';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import { FirebaseErrorListener } from '@/components/FirebaseErrorListener';

const MemoizedAppHeader = React.memo(AppHeader);
const MemoizedSidebar = React.memo(Sidebar);

export default function AuthenticatedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    const inviteToken = searchParams.get('inviteToken');

    if (!authLoading && user && inviteToken) {
      // User is authenticated and an invite token is present
      const processToken = async () => {
        try {
          if (!user.email) {
            toast({ title: "Invite Failed", description: "Your email is not available to process the invitation.", variant: "destructive" });
            return; // Early return, URL will be cleaned in finally
          }
          const result: ProcessInviteResult | null = await processInviteAndAddMember(user.uid, user.email, inviteToken);
          
          if (result && result.workspaceId && result.workspaceName) {
            let toastMessage = "";
            switch (result.status) {
              case 'newly_joined':
                toastMessage = `Successfully joined workspace: ${result.workspaceName} as ${result.assignedRole}.`;
                break;
              case 'already_active_member':
                toastMessage = `You are already an active member of ${result.workspaceName}. Your role remains ${result.assignedRole}.`;
                break;
              case 'reactivated_member':
                toastMessage = `Reactivated membership in ${result.workspaceName} as ${result.assignedRole}.`;
                break;
              default:
                toastMessage = `Processed invitation for ${result.workspaceName}.`;
            }
            toast({ title: "Workspace Invitation Processed", description: toastMessage });
            
            // Invalidate queries to refresh workspace data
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
          // Clear token from URL after processing
          const currentPath = pathname || "/"; // Ensure pathname is not null
          const newParams = new URLSearchParams(Array.from(searchParams.entries()));
          newParams.delete('inviteToken');
          const newQueryString = newParams.toString();
          const finalPath = newQueryString ? `${currentPath}?${newQueryString}` : currentPath;
          
          router.replace(finalPath, { scroll: false });
        }
      };
      processToken();
    }
  }, [user, authLoading, searchParams, router, toast, pathname, queryClient]);

  return (
    <div className="flex min-h-screen w-full bg-background">
      <MemoizedSidebar />
      <div className="flex min-h-screen flex-1 flex-col pl-64">
        <MemoizedAppHeader />
        <main className="flex-1 p-4 md:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-[1200px]">
            {children}
          </div>
        </main>
      </div>
      <FirebaseErrorListener />
    </div>
  );
}
