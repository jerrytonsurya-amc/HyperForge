
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { getWorkspaceByIdForUser, generateWorkspaceInvitationToken, type Workspace } from "@/lib/firebase/firestoreService";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, ArrowLeft, Settings, Users, FileText, Link as LinkIcon, Share2, Copy } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

export default function WorkspaceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const workspaceId = params.workspaceId as string;
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [isGeneratingLink, setIsGeneratingLink] = useState(false);

  const { data: workspace, isLoading: workspaceLoading, error: workspaceError } = useQuery<Workspace | null, Error>({
    queryKey: ['workspace', workspaceId, user?.uid],
    queryFn: () => {
      if (!user?.uid) throw new Error("User not authenticated.");
      if (!workspaceId) throw new Error("Workspace ID is missing.");
      return getWorkspaceByIdForUser(workspaceId, user.uid);
    },
    enabled: !!user && !authLoading && !!workspaceId,
  });

  const { mutate: generateToken, isPending: isGeneratingTokenMutation } = useMutation({
    mutationFn: async () => {
      if (!workspaceId || !user?.uid) throw new Error("Workspace or user ID is missing.");
      return generateWorkspaceInvitationToken(workspaceId, user.uid);
    },
    onSuccess: (token) => {
      const fullInviteLink = `${window.location.origin}/signup?inviteToken=${token}`;
      setInviteLink(fullInviteLink);
      toast({ title: "Invite Link Generated", description: "You can now copy and share the link." });
    },
    onError: (error: Error) => {
      toast({ title: "Link Generation Failed", description: error.message, variant: "destructive" });
    },
  });

  const handleGenerateInviteLink = () => {
    setIsGeneratingLink(true); // Manually set for button state if not using isPending from useMutation directly on this button
    generateToken(undefined, {
      onSettled: () => setIsGeneratingLink(false)
    });
  };

  const handleCopyInviteLink = () => {
    if (inviteLink) {
      navigator.clipboard.writeText(inviteLink);
      toast({ title: "Link Copied!", description: "Invite link copied to clipboard." });
    }
  };

  if (authLoading || (workspaceLoading && !workspace && !workspaceError && !isGeneratingTokenMutation)) {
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

  const actualIsGenerating = isGeneratingLink || isGeneratingTokenMutation;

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

          {/* Workspace Invitation Section */}
          {user?.uid === workspace.ownerId && (
            <section>
              <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
                <LinkIcon className="h-5 w-5 text-primary" /> Invite Collaborators
              </h2>
              <Card className="bg-muted/30">
                <CardContent className="p-4 space-y-3">
                  {!inviteLink && (
                    <Button onClick={handleGenerateInviteLink} disabled={actualIsGenerating}>
                      {actualIsGenerating ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Share2 className="mr-2 h-4 w-4" />
                      )}
                      Generate Invite Link
                    </Button>
                  )}
                  {inviteLink && (
                    <div className="space-y-2">
                      <p className="text-sm text-muted-foreground">Share this link with collaborators:</p>
                      <div className="flex items-center gap-2">
                        <Input value={inviteLink} readOnly className="flex-grow bg-background" />
                        <Button onClick={handleCopyInviteLink} variant="outline" size="icon" aria-label="Copy invite link">
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                       <Button onClick={handleGenerateInviteLink} variant="link" size="sm" className="p-0 h-auto text-xs" disabled={actualIsGenerating}>
                        {actualIsGenerating && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}
                        Regenerate Link (invalidates previous link)
                      </Button>
                    </div>
                  )}
                  {actualIsGenerating && !inviteLink && (
                     <p className="text-xs text-muted-foreground">Generating link...</p>
                  )}
                </CardContent>
              </Card>
            </section>
          )}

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

    