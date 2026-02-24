
"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Loader2, ShieldCheck, Eye, ListTodo, CheckCircle, XCircle, Briefcase, Rocket } from "lucide-react";
import { useAuth, ROLES } from '@/contexts/AuthContext';
import { getBlogsForCompliancePipeline, getUserWorkspaces, type Workspace, type BlogDocument, publishBlog } from '@/lib/firebase/firestoreService'; 
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Timestamp } from 'firebase/firestore';
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

const createSnippetFromHtml = (html: string | undefined, maxLength: number = 100): string => {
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

const formatDate = (timestamp: Timestamp | Date | undefined): string => {
  if (!timestamp) return "Unknown date";
  const date = timestamp instanceof Timestamp ? timestamp.toDate() : timestamp;
  return date.toLocaleDateString();
};

const getComplianceStatusBadgeVariant = (status: BlogDocument['complianceStatus']) => {
  switch (status) {
    case 'compliant': return 'default'; 
    case 'nonCompliant': return 'destructive'; 
    case 'published': return 'default';
    case 'pending':
    case 'needsManualReview':
        return 'secondary';
    default: return 'outline';
  }
};

interface KanbanColumnProps {
  title: string;
  icon: React.ElementType;
  blogs: BlogDocument[];
  columnId: 'backlog' | 'approved' | 'disapproved' | 'published';
  workspaceId?: string | null;
  onPublish?: (blog: BlogDocument) => void;
  isPublishing?: boolean;
  publishingBlogId?: string | null;
}

const KanbanColumn: React.FC<KanbanColumnProps> = ({ title, icon: Icon, blogs, columnId, workspaceId, onPublish, isPublishing, publishingBlogId }) => {
  return (
    <Card className="flex-1 min-w-[300px] md:min-w-[350px] shadow-md bg-muted/30">
      <CardHeader className="border-b">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Icon className="h-5 w-5 text-primary" />
          {title}
          <Badge variant="secondary" className="ml-auto">{blogs.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 space-y-4 h-[calc(100vh-24rem)] overflow-y-auto">
        {blogs.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">No blogs in this category.</p>
        ) : (
          blogs.map((blog) => (
            <Card key={blog.id} className="shadow-lg bg-background">
              <CardHeader className="pb-3">
                <CardTitle className="font-headline text-md line-clamp-2">{blog.title}</CardTitle>
                <CardDescription className="text-xs space-y-0.5">
                  <span>By: {blog.writerName}</span> <br />
                  <span>Last Updated: {formatDate(blog.updatedAt)}</span> <br /> 
                  <span>
                    Compliance Status: <Badge variant={getComplianceStatusBadgeVariant(blog.complianceStatus)} className="capitalize ml-1 text-xs px-1.5 py-0.5">{blog.complianceStatus?.replace('needsManualReview', 'Needs Review') || 'Pending'}</Badge>
                  </span>
                  {blog.complianceOfficerName && (blog.complianceStatus === 'compliant' || blog.complianceStatus === 'nonCompliant' || blog.complianceStatus === 'published') && (
                     <span className="block">Finalized by: {blog.complianceOfficerName}</span>
                  )}
                   {blog.complianceStatus === 'nonCompliant' && blog.complianceRejectionReason && (
                     <p className="text-xs text-destructive mt-1">
                        Reason: {blog.complianceRejectionReason}
                    </p>
                  )}
                  {blog.reviewStatus && blog.reviewStatus !== 'approved' && ( 
                    <span className="block mt-0.5">Workspace Status: <Badge variant="outline" className="capitalize ml-1 text-xs px-1.5 py-0.5">{blog.reviewStatus}</Badge></span>
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0 pb-3">
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {createSnippetFromHtml(blog.contentHtml, 80)}
                </p>
              </CardContent>
              <CardFooter className="pt-0 pb-3 flex justify-end gap-2">
                {columnId === 'approved' && onPublish && (
                  <Button
                    variant="default"
                    size="sm"
                    className="bg-green-600 hover:bg-green-700"
                    onClick={() => onPublish(blog)}
                    disabled={isPublishing}
                  >
                    {isPublishing && publishingBlogId === blog.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Rocket className="mr-2 h-4 w-4" />}
                    Publish
                  </Button>
                )}
                <Button variant="outline" size="sm" asChild>
                  {/* Pass workspaceId to the link if available, though blog page can also derive it from blog data */}
                  <Link href={`/dashboard/blogs/${blog.id}?view=compliance${workspaceId ? `&workspaceId=${workspaceId}` : ''}`}>
                    <Eye className="mr-2 h-4 w-4" /> 
                    {columnId === 'backlog' ? 'Review' : 'View Details'}
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))
        )}
      </CardContent>
    </Card>
  );
};


export default function CompliancePage() {
  const { user, userRole, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(null);
  const [blogToPublish, setBlogToPublish] = useState<BlogDocument | null>(null);
  const [publishUrl, setPublishUrl] = useState('');


  useEffect(() => {
    if (!authLoading && userRole) {
      const isAllowed = userRole === ROLES.ADMIN || userRole === ROLES.COMPLIANCE || userRole === ROLES.REVIEWER;
      if (!isAllowed) {
        toast({ title: "Access Denied", description: "You do not have permission to access the Compliance board.", variant: "destructive" });
        router.replace('/dashboard');
      }
    }
  }, [userRole, authLoading, router, toast]);

  const { data: userWorkspaces, isLoading: workspacesLoading, error: workspacesError } = useQuery<Workspace[], Error>({
    queryKey: ['userWorkspaces', user?.uid],
    queryFn: () => {
      if (!user?.uid) throw new Error("User not authenticated.");
      return getUserWorkspaces(user.uid);
    },
    enabled: !!user && !authLoading, // Made permissive
  });

  useEffect(() => {
    if (userWorkspaces && userWorkspaces.length > 0 && !selectedWorkspaceId) {
      setSelectedWorkspaceId(userWorkspaces[0].id); // Select the first workspace by default
    }
  }, [userWorkspaces, selectedWorkspaceId]);

  const { data: pipelineBlogs, isLoading: blogsLoading, error: blogsFetchError } = useQuery<BlogDocument[], Error>({
    queryKey: ['blogsForCompliancePipeline', selectedWorkspaceId], 
    queryFn: () => {
      if (!user || !selectedWorkspaceId) throw new Error("User not authenticated or workspace not selected.");
      return getBlogsForCompliancePipeline(selectedWorkspaceId); 
    },
    enabled: !!user && !authLoading && !!selectedWorkspaceId, // Made permissive
  });
  
  const handleWorkspaceChange = (workspaceId: string) => {
    setSelectedWorkspaceId(workspaceId);
    queryClient.invalidateQueries({ queryKey: ['blogsForCompliancePipeline', workspaceId]});
  };
  
    const { mutate: performPublish, isPending: isPublishing, variables: publishingVariables } = useMutation({
        mutationFn: ({ blogId, blogUrl }: { blogId: string; blogUrl: string }) => {
            if (!user?.uid) throw new Error("User not authenticated.");
            try {
              new URL(blogUrl);
            } catch (_) {
              throw new Error("Please enter a valid URL.");
            }
            return publishBlog(blogId, user.uid, blogUrl);
        },
        onSuccess: () => {
            toast({ title: "Blog Published!", description: "The blog has been marked as published." });
            queryClient.invalidateQueries({ queryKey: ['blogsForCompliancePipeline', selectedWorkspaceId] });
            setBlogToPublish(null);
            setPublishUrl('');
        },
        onError: (error: Error) => {
            toast({ title: "Publish Failed", description: error.message, variant: "destructive" });
        }
    });

    const handleOpenPublishDialog = (blog: BlogDocument) => {
      setBlogToPublish(blog);
      setPublishUrl(blog.blogUrl || '');
    };

    const handleConfirmPublish = () => {
        if (blogToPublish) {
            performPublish({ blogId: blogToPublish.id, blogUrl: publishUrl });
        }
    };

  const isAllowedRole = userRole === ROLES.ADMIN || userRole === ROLES.COMPLIANCE || userRole === ROLES.REVIEWER;

  if (authLoading || (userRole && !isAllowedRole)) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }
  
  const isLoading = authLoading || workspacesLoading || (!!selectedWorkspaceId && blogsLoading && !pipelineBlogs && !blogsFetchError);

  if (isLoading && isAllowedRole) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (workspacesError) {
    return (
      <Card>
        <CardHeader><CardTitle>Error Loading Workspaces</CardTitle></CardHeader>
        <CardContent className="p-6 text-center text-destructive">
          <p>{workspacesError.message}</p>
        </CardContent>
      </Card>
    );
  }
  
  if (blogsFetchError && selectedWorkspaceId) {
     return (
      <Card>
        <CardHeader><CardTitle>Error Loading Blogs for Compliance</CardTitle></CardHeader>
        <CardContent className="p-6 text-center text-destructive">
          <p>{blogsFetchError.message}</p>
        </CardContent>
      </Card>
    );
  }


  const compliantBlogs = pipelineBlogs?.filter(b => b.complianceStatus === 'compliant') || [];
  const nonCompliantBlogs = pipelineBlogs?.filter(b => b.complianceStatus === 'nonCompliant') || [];
  const publishedBlogs = pipelineBlogs?.filter(b => b.complianceStatus === 'published') || [];
  
  const processedIds = new Set([...compliantBlogs.map(b => b.id), ...nonCompliantBlogs.map(b => b.id), ...publishedBlogs.map(b => b.id)]);

  const backlogBlogs = pipelineBlogs?.filter(
    blog => 
      !processedIds.has(blog.id) && 
      blog.reviewStatus === 'approved' && 
      (!blog.complianceStatus || blog.complianceStatus === 'pending' || blog.complianceStatus === 'needsManualReview')
  ) || [];


  return (
    <>
      <div className="space-y-6 flex flex-col h-full">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-headline font-semibold flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-primary" /> Compliance Review Board
            </h1>
            <p className="text-muted-foreground">Manage and review workspace-approved blogs for final compliance.</p>
          </div>
          <div className="min-w-[200px] sm:min-w-[250px]">
            <Label htmlFor="workspace-select-compliance">Select Workspace</Label>
            {workspacesLoading ? (
              <div className="flex items-center text-sm text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin"/>Loading workspaces...</div>
            ) : !userWorkspaces || userWorkspaces.length === 0 ? (
              <p className="text-sm text-muted-foreground">No workspaces available.</p>
            ) : (
              <Select 
                value={selectedWorkspaceId || ""} 
                onValueChange={handleWorkspaceChange}
              >
                <SelectTrigger id="workspace-select-compliance" className="w-full">
                  <SelectValue placeholder="Select a workspace" />
                </SelectTrigger>
                <SelectContent>
                  {userWorkspaces.map((ws) => (
                    <SelectItem key={ws.id} value={ws.id}>
                      {ws.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
        
        {!selectedWorkspaceId && userWorkspaces && userWorkspaces.length > 0 && (
          <Card className="mt-4">
              <CardContent className="p-6 text-center">
                  <Briefcase className="mx-auto h-12 w-12 text-muted-foreground mb-3" />
                  <p className="text-muted-foreground">Please select a workspace to view its compliance pipeline.</p>
              </CardContent>
          </Card>
        )}

        {selectedWorkspaceId && (blogsLoading && !blogsFetchError) && (
          <div className="flex flex-1 items-center justify-center">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
              <p className="ml-2 text-muted-foreground">Loading blogs for selected workspace...</p>
          </div>
        )}

        {selectedWorkspaceId && !blogsLoading && pipelineBlogs && (
          <div className="flex flex-1 gap-6 overflow-x-auto pb-4">
            <KanbanColumn title="Backlog (Needs Review)" icon={ListTodo} blogs={backlogBlogs} columnId="backlog" workspaceId={selectedWorkspaceId} />
            <KanbanColumn 
              title="Approved (Compliant)" 
              icon={CheckCircle} 
              blogs={compliantBlogs} 
              columnId="approved" 
              workspaceId={selectedWorkspaceId}
              onPublish={handleOpenPublishDialog}
              isPublishing={isPublishing}
              publishingBlogId={publishingVariables?.blogId}
            />
            <KanbanColumn title="Published" icon={Rocket} blogs={publishedBlogs} columnId="published" workspaceId={selectedWorkspaceId} />
            <KanbanColumn title="Disapproved (Non-Compliant)" icon={XCircle} blogs={nonCompliantBlogs} columnId="disapproved" workspaceId={selectedWorkspaceId} />
          </div>
        )}
        {selectedWorkspaceId && !blogsLoading && (!pipelineBlogs || pipelineBlogs.length === 0) && !blogsFetchError && (
          <Card className="mt-4">
              <CardContent className="p-6 text-center">
                  <p className="text-muted-foreground">No blogs found in the compliance pipeline for the selected workspace.</p>
              </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={!!blogToPublish} onOpenChange={(isOpen) => !isOpen && setBlogToPublish(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publish Blog: "{blogToPublish?.title}"</DialogTitle>
            <DialogDescription>
              Please provide the final public URL for this blog post. This action will mark the blog as published.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-2">
            <Label htmlFor="publishUrl">Blog URL</Label>
            <Input
                id="publishUrl"
                value={publishUrl}
                onChange={(e) => setPublishUrl(e.target.value)}
                placeholder="https://example.com/blog/your-post-title"
                disabled={isPublishing}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBlogToPublish(null)} disabled={isPublishing}>Cancel</Button>
            <Button onClick={handleConfirmPublish} disabled={isPublishing || !publishUrl}>
                {isPublishing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirm & Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
