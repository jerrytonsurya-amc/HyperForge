
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { getWorkspaceByIdForUser, type Workspace } from "@/lib/firebase/firestoreService";
import { useQuery } from "@tanstack/react-query";
import { Loader2, ArrowLeft, Settings, Users, FileText } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

export default function WorkspaceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const workspaceId = params.workspaceId as string;
  const { user, loading: authLoading } = useAuth();

  const { data: workspace, isLoading: workspaceLoading, error: workspaceError } = useQuery<Workspace | null, Error>({
    queryKey: ['workspace', workspaceId, user?.uid],
    queryFn: () => {
      if (!user?.uid) throw new Error("User not authenticated.");
      if (!workspaceId) throw new Error("Workspace ID is missing.");
      return getWorkspaceByIdForUser(workspaceId, user.uid);
    },
    enabled: !!user && !authLoading && !!workspaceId,
  });

  if (authLoading || (workspaceLoading && !workspace && !workspaceError)) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (workspaceError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Error</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-destructive">Failed to load workspace details: {workspaceError.message}</p>
          <Button variant="link" asChild className="mt-2">
            <Link href="/dashboard/workspaces">Go back to Workspaces</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!workspace) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Workspace Not Found</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">This workspace could not be found or you do not have access.</p>
          <Button variant="link" asChild className="mt-2">
            <Link href="/dashboard/workspaces">Go back to Workspaces</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Button variant="outline" size="sm" asChild className="mb-4">
        <Link href="/dashboard/workspaces">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to All Workspaces
        </Link>
      </Button>

      <Card className="shadow-lg">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <CardTitle className="font-headline text-2xl">{workspace.name}</CardTitle>
            {user?.uid === workspace.ownerId && (
              <Button variant="outline" size="sm" disabled> {/* Placeholder for settings */}
                <Settings className="mr-2 h-4 w-4" />
                Workspace Settings
              </Button>
            )}
          </div>
          <CardDescription>Manage members, shared blogs, and review workflows for this workspace.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-8">
          
          {/* Placeholder for Members Section */}
          <section>
            <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" /> Members
            </h2>
            <Card className="bg-muted/30">
              <CardContent className="p-4 text-center">
                <p className="text-sm text-muted-foreground">Member management coming soon.</p>
                {user?.uid === workspace.ownerId && (
                     <Button variant="outline" size="sm" className="mt-2" disabled>Invite Members</Button>
                )}
              </CardContent>
            </Card>
          </section>

          {/* Placeholder for Shared Blogs Section */}
          <section>
            <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" /> Shared Blogs
            </h2>
            <Card className="bg-muted/30">
              <CardContent className="p-4 text-center">
                <p className="text-sm text-muted-foreground">Shared blogs and review workflows coming soon.</p>
              </CardContent>
            </Card>
          </section>

        </CardContent>
      </Card>
    </div>
  );
}
