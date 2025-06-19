
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { useAuth, ROLES } from "@/contexts/AuthContext";
import { getUserWorkspaces, type Workspace } from "@/lib/firebase/firestoreService";
import { useQuery } from "@tanstack/react-query";
import { Loader2, PlusCircle, Users } from "lucide-react";
import Link from "next/link";
import { Timestamp } from 'firebase/firestore';
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useToast } from "@/hooks/use-toast";

const formatDate = (timestamp: Timestamp | Date | undefined): string => {
  if (!timestamp) return "Unknown date";
  const date = timestamp instanceof Timestamp ? timestamp.toDate() : timestamp;
  return date.toLocaleDateString();
};

export default function WorkspacesPage() {
  const { user, userRole, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    if (!authLoading && userRole &&
        userRole !== ROLES.ADMIN &&
        userRole !== ROLES.WRITER &&
        userRole !== ROLES.REVIEWER &&
        userRole !== ROLES.COMPLIANCE
    ) {
      toast({ title: "Access Denied", description: "You do not have permission to access Workspaces.", variant: "destructive" });
      router.replace('/dashboard'); // Default redirect for unhandled roles or direct access attempts
    }
  }, [userRole, authLoading, router, toast]);

  const { data: workspaces, isLoading: workspacesLoading, error: workspacesError } = useQuery<Workspace[], Error>({
    queryKey: ['userWorkspaces', user?.uid],
    queryFn: () => {
      if (!user?.uid) throw new Error("User not authenticated");
      return getUserWorkspaces(user.uid);
    },
    enabled: !!user && !authLoading && (userRole === ROLES.ADMIN || userRole === ROLES.WRITER || userRole === ROLES.REVIEWER || userRole === ROLES.COMPLIANCE),
  });

  if (authLoading || (userRole &&
      userRole !== ROLES.ADMIN &&
      userRole !== ROLES.WRITER &&
      userRole !== ROLES.REVIEWER &&
      userRole !== ROLES.COMPLIANCE
    )) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (workspacesLoading && !workspaces && !workspacesError && (userRole === ROLES.ADMIN || userRole === ROLES.WRITER || userRole === ROLES.REVIEWER || userRole === ROLES.COMPLIANCE)) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (workspacesError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Error</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-destructive">Failed to load workspaces: {workspacesError.message}</p>
        </CardContent>
      </Card>
    );
  }

  // Determine if the "Create Workspace" button should be visible
  const canCreateWorkspace = userRole === ROLES.ADMIN || userRole === ROLES.WRITER;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-headline font-semibold flex items-center gap-2">
            <Users className="h-6 w-6" /> My Workspaces
          </h1>
          <p className="text-muted-foreground">Collaborate with your team by creating or joining workspaces.</p>
        </div>
        {canCreateWorkspace && (
          <Button asChild>
            <Link href="/dashboard/workspaces/create">
              <PlusCircle className="mr-2 h-4 w-4" /> Create Workspace
            </Link>
          </Button>
        )}
      </div>

      {!workspaces || workspaces.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center">
            <p className="text-muted-foreground">You are not part of any workspaces yet.</p>
            {canCreateWorkspace && (
              <Button variant="default" asChild className="mt-4">
                <Link href="/dashboard/workspaces/create">Create your first workspace!</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {workspaces.map((workspace) => (
            <Card key={workspace.id} className="shadow-lg flex flex-col">
              <CardHeader>
                <CardTitle className="font-headline text-lg line-clamp-2">{workspace.name}</CardTitle>
                <CardDescription className="text-xs">
                  Created on: {formatDate(workspace.createdAt)}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-grow">
                <p className="text-sm text-muted-foreground line-clamp-3">
                  Manage your collaborative projects and blogs here.
                </p>
              </CardContent>
              <CardFooter className="flex justify-end gap-2 mt-auto pt-4">
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/dashboard/workspaces/${workspace.id}`}>Open</Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
