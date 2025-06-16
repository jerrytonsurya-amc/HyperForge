
"use client";

import React, { useEffect, type ReactNode } from 'react'; // Import React for React.memo
import { Sidebar } from '@/components/layout/sidebar';
import { AppHeader } from '@/components/layout/app-header';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { processInviteAndAddMember } from '@/lib/firebase/firestoreService';
import { useToast } from '@/hooks/use-toast';

// Memoize layout components to prevent unnecessary re-renders
const MemoizedSidebar = React.memo(Sidebar);
const MemoizedAppHeader = React.memo(AppHeader);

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

  useEffect(() => {
    const inviteToken = searchParams.get('inviteToken');

    if (!authLoading && user && inviteToken) {
      // User is authenticated and an invite token is present
      const processToken = async () => {
        try {
          if (!user.email) {
            toast({ title: "Invite Failed", description: "Your email is not available to process the invitation.", variant: "destructive" });
            // Clear token from URL
            router.replace(pathname, { scroll: false });
            return;
          }
          const result = await processInviteAndAddMember(user.uid, user.email, inviteToken);
          if (result) {
            toast({ title: "Workspace Joined!", description: `Successfully joined workspace: ${result.workspaceName}` });
          } else {
            toast({ title: "Invite Invalid", description: "The invite link used is invalid, expired, or you might already be a member.", variant: "destructive" });
          }
        } catch (error: any) {
          console.error("Error processing invite token for existing user:", error);
          toast({ title: "Invite Processing Failed", description: error.message || "Could not process workspace invitation.", variant: "destructive" });
        } finally {
          // Clear token from URL after processing
          const newSearchParams = new URLSearchParams(searchParams.toString());
          newSearchParams.delete('inviteToken');
          router.replace(`${pathname}?${newSearchParams.toString()}`, { scroll: false });
        }
      };
      processToken();
    }
  }, [user, authLoading, searchParams, router, toast, pathname]);

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <MemoizedSidebar />
      <div className="flex flex-col md:ml-64">
        <MemoizedAppHeader />
        <main className="flex-1 p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-[1200px] w-full">
             {children}
          </div>
        </main>
      </div>
    </div>
  );
}
