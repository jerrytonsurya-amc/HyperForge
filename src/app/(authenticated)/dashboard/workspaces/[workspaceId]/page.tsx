
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import {
  getWorkspaceByIdForUser,
  generateWorkspaceInvitationToken,
  type Workspace,
  getWorkspaceMembers,
  type WorkspaceMember,
  removeWorkspaceMember,
  getWorkspaceBlogs,
  type BlogDocument as WorkspaceBlogDocument // Renamed to avoid conflict
} from "@/lib/firebase/firestoreService";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, ArrowLeft, Settings, Users, FileText, Link as LinkIcon, Share2, Copy, Trash2, UserX, Eye, AlertCircle } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Timestamp } from "firebase/firestore";
import { Badge } from "@/components/ui/badge";


// Helper functions
const createWorkspaceBlogSnippet = (html: string | undefined, maxLength: number = 100): string => {
  if (typeof window === 'undefined' || !html) return "No content preview available.";
  try {
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = html;
    const text = tempDiv.textContent || tempDiv.innerText || "";
    if (!text.trim()) return "No content preview available.";
    return text.length > maxLength ? text.substring(0, maxLength) + "..." : text;
  } catch (error) {
    return "Content preview unavailable.";
  }
};

const formatWorkspaceBlogDate = (timestamp: Timestamp | Date | undefined): string => {
  if (!timestamp) return "Unknown date";
  const date = timestamp instanceof Timestamp ? timestamp.toDate() : timestamp;
  return date.toLocaleDateString();
};

const getReviewStatusBadgeVariant = (status: WorkspaceBlogDocument['reviewStatus']) => {
    switch (status) {
      case 'approved': return 'default';
      case 'rejected': return 'destructive';
      case 'inReview': return 'secondary';
      case 'draft': return 'outline';
      default: return 'outline';
    }
};

const getComplianceStatusBadgeVariant = (status: WorkspaceBlogDocument['complianceStatus']) => {
    switch (status) {
        case 'compliant': return 'default';
        case 'nonCompliant': return 'destructive';
        case 'pending':
        case 'needsManualReview':
            return 'secondary';
        default: return 'outline';
    }
};


export default function WorkspaceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const workspaceId = params.workspaceId as string;
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [isGeneratingLink, setIsGeneratingLink] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<WorkspaceMember | null>(null);

  const { data: workspace, isLoading: workspaceLoading, error: workspaceError } = useQuery<Workspace | null, Error>({
    queryKey: ['workspace', workspaceId, user?.uid],
    queryFn: () => {
      if (!user?.uid) throw new Error("User not authenticated.");
      if (!workspaceId) throw new Error("Workspace ID is missing.");
      return getWorkspaceByIdForUser(workspaceId, user.uid);
    },
    enabled: !!user && !authLoading && !!workspaceId,
  });

  const { data: members, isLoading: membersLoading, error: membersError } = useQuery<WorkspaceMember[], Error>({
    queryKey: ['workspaceMembers', workspaceId],
    queryFn: () => {
      if (!workspaceId) throw new Error("Workspace ID is missing.");
      return getWorkspaceMembers(workspaceId);
    },
    enabled: !!workspaceId && !!user,
  });

  const { data: sharedBlogs, isLoading: sharedBlogsLoading, error: sharedBlogsError } = useQuery<WorkspaceBlogDocument[], Error>({
    queryKey: ['workspaceBlogs', workspaceId],
    queryFn: () => {
      if (!workspaceId) throw new Error("Workspace ID is missing.");
      return getWorkspaceBlogs(workspaceId);
    },
    enabled: !!workspaceId && !!user,
  });


  const { mutate: generateTokenMutation, isPending: isGeneratingTokenMutation } = useMutation({
    mutationFn: async () => {
      if (!workspaceId || !user?.uid) throw new Error("Workspace or user ID is missing.");
      return generateWorkspaceInvitationToken(workspaceId, user.uid);
    },
    onSuccess: (token) => {
      const fullInviteLink = `${window.location.origin}/signup?inviteToken=${token}`;
      setInviteLink(fullInviteLink);
      toast({ title: "Invite Link Generated", description: "You can now copy and share the link. Previous pending links for this workspace have been invalidated." });
    },
    onError: (error: Error) => {
      toast({ title: "Link Generation Failed", description: error.message, variant: "destructive" });
    },
    onSettled: () => {
      setIsGeneratingLink(false);
    }
  });

  const { mutate: performRemoveMember, isPending: isRemovingMember } = useMutation({
    mutationFn: async (memberDocId: string) => {
      if (!workspaceId || !user?.uid) throw new Error("Workspace or user ID is missing for removal.");
      return removeWorkspaceMember(workspaceId, memberDocId, user.uid);
    },
    onSuccess: (_, memberDocId) => {
      toast({ title: "Member Removed", description: "The member has been removed from the workspace." });
      queryClient.invalidateQueries({ queryKey: ['workspaceMembers', workspaceId] });
      setMemberToRemove(null);
    },
    onError: (error: Error) => {
      toast({ title: "Removal Failed", description: error.message, variant: "destructive" });
    },
  });


  const handleGenerateInviteLink = () => {
    setIsGeneratingLink(true);
    generateTokenMutation();
  };

  const handleCopyInviteLink = () => {
    if (inviteLink) {
      navigator.clipboard.writeText(inviteLink);
      toast({ title: "Link Copied!", description: "Invite link copied to clipboard." });
    }
  };

  const handleConfirmRemoveMember = () => {
    if (memberToRemove) {
      performRemoveMember(memberToRemove.id);
    }
  };


  if (authLoading || (workspaceLoading && !workspace && !workspaceError && !isGeneratingTokenMutation) || (membersLoading && !members && !membersError) || (sharedBlogsLoading && !sharedBlogs && !sharedBlogsError)) {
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
          <CardTitle>Error Loading Workspace</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-destructive">{workspaceError.message}</p>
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
  const isOwner = user?.uid === workspace.ownerId;

  return (
    <AlertDialog open={!!memberToRemove} onOpenChange={(open) => !open && setMemberToRemove(null)}>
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
              {isOwner && (
                <Button variant="outline" size="sm" disabled>
                  <Settings className="mr-2 h-4 w-4" />
                  Workspace Settings
                </Button>
              )}
            </div>
            <CardDescription>Manage members, shared blogs, and review workflows for this workspace.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-8">

            <section>
              <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" /> Members
              </h2>
              {membersLoading && <div className="flex justify-center py-4"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}
              {membersError && <Alert variant="destructive"><AlertTitle>Error Loading Members</AlertTitle><AlertDescription>{membersError.message}</AlertDescription></Alert>}
              {members && members.length > 0 && (
                <Card className="bg-muted/30">
                  <CardContent className="p-0">
                    <ul className="divide-y divide-border">
                      {members.map((member) => (
                        <li key={member.id} className="flex items-center justify-between p-4">
                          <div>
                            <p className="text-sm font-medium">{member.email}</p>
                            <p className="text-xs text-muted-foreground">{member.role}</p>
                          </div>
                          {isOwner && user?.uid !== member.userId && (
                             <Button variant="ghost" size="icon" onClick={() => setMemberToRemove(member)} disabled={isRemovingMember && memberToRemove?.id === member.id}>
                              {isRemovingMember && memberToRemove?.id === member.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <UserX className="h-4 w-4 text-destructive" />}
                              <span className="sr-only">Remove member</span>
                            </Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
              {members && members.length === 0 && !membersLoading && (
                <Card className="bg-muted/30">
                  <CardContent className="p-4 text-center">
                    <p className="text-sm text-muted-foreground">No other members in this workspace yet.</p>
                  </CardContent>
                </Card>
              )}
            </section>

            {isOwner && (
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
                          {actualIsGenerating && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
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

            <section>
              <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" /> Shared Blogs for Review
              </h2>
              {sharedBlogsLoading && <div className="flex justify-center py-4"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}
              {sharedBlogsError && <Alert variant="destructive"><AlertTitle>Error Loading Blogs</AlertTitle><AlertDescription>{sharedBlogsError.message}</AlertDescription></Alert>}

              {!sharedBlogsLoading && !sharedBlogsError && (!sharedBlogs || sharedBlogs.length === 0) && (
                <Card className="bg-muted/30">
                  <CardContent className="p-6 text-center">
                    <p className="text-sm text-muted-foreground">No blogs have been shared to this workspace for review yet.</p>
                  </CardContent>
                </Card>
              )}

              {sharedBlogs && sharedBlogs.length > 0 && (
                <div className="grid gap-6 md:grid-cols-1 lg:grid-cols-2">
                  {sharedBlogs.map((blog) => (
                    <Card key={blog.id} className="shadow-md flex flex-col">
                      <CardHeader>
                        <CardTitle className="font-headline text-md line-clamp-2">{blog.title}</CardTitle>
                        <CardDescription className="text-xs space-y-0.5">
                          <span>By: {blog.writerName}</span>
                          <br />
                          <span>Last Updated: {formatWorkspaceBlogDate(blog.updatedAt)}</span>
                           {blog.reviewStatus && (
                             <Badge variant={getReviewStatusBadgeVariant(blog.reviewStatus)} className="ml-2 capitalize text-xs px-1.5 py-0.5">
                               {blog.reviewStatus.replace('inReview', 'In Review')}
                             </Badge>
                           )}
                          {(blog.reviewStatus === 'approved' || blog.reviewStatus === 'rejected') && blog.reviewerName && (
                            <span className="block text-xs text-muted-foreground mt-1">
                              {blog.reviewStatus === 'approved' ? 'Approved' : 'Rejected'} by: {blog.reviewerName}
                            </span>
                          )}
                          {/* Compliance Status Information */}
                          {blog.complianceStatus && blog.complianceStatus !== 'pending' && (
                            <div className="mt-1">
                                <Badge variant={getComplianceStatusBadgeVariant(blog.complianceStatus)} className="capitalize text-xs px-1.5 py-0.5">
                                    Compliance: {blog.complianceStatus.replace('needsManualReview', 'Needs Review')}
                                </Badge>
                                {blog.complianceOfficerName && (blog.complianceStatus === 'compliant' || blog.complianceStatus === 'nonCompliant') && (
                                    <span className="block text-xs text-muted-foreground">
                                        Finalized by: {blog.complianceOfficerName}
                                    </span>
                                )}
                            </div>
                          )}
                          {blog.complianceStatus === 'nonCompliant' && blog.complianceRejectionReason && (
                             <div className="mt-1 p-2 text-xs bg-destructive/10 text-destructive rounded-md border border-destructive/20 flex items-start gap-1.5">
                                <AlertCircle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
                                <span>Rejection Reason: {blog.complianceRejectionReason}</span>
                             </div>
                          )}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="flex-grow">
                        <p className="text-sm text-muted-foreground line-clamp-3">
                          {createWorkspaceBlogSnippet(blog.contentHtml)}
                        </p>
                      </CardContent>
                      <CardFooter className="flex justify-end gap-2 mt-auto pt-4">
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/dashboard/blogs/${blog.id}?workspaceView=true&workspaceId=${workspaceId}`}>
                            <Eye className="mr-2 h-4 w-4" /> View / Review
                          </Link>
                        </Button>
                      </CardFooter>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          </CardContent>
        </Card>
      </div>

      {memberToRemove && (
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove <span className="font-semibold">{memberToRemove.email}</span> from this workspace? They will lose access to all shared content. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRemovingMember}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmRemoveMember} disabled={isRemovingMember} className="bg-destructive hover:bg-destructive/90">
              {isRemovingMember && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Remove Member
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
}

