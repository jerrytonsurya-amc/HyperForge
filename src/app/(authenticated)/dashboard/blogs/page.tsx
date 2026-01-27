
"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { PlusCircle, Loader2, Send, Eye } from "lucide-react"; 
import { BlogCardActions } from './BlogCardActions';
import { useAuth, ROLES } from '@/contexts/AuthContext'; 
import { getUserBlogs, deleteBlogPost, type BlogDocument } from '@/lib/firebase/firestoreService';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Timestamp } from 'firebase/firestore';
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { SendToWorkspaceDialog } from "@/components/dashboard/blogs/SendToWorkspaceDialog";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";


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

export default function MyBlogsPage() {
  const { user, userRole, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [currentDeletingBlogId, setCurrentDeletingBlogId] = useState<string | null>(null);
  const [showSendToWorkspaceDialog, setShowSendToWorkspaceDialog] = useState(false);
  const [selectedBlogForWorkspace, setSelectedBlogForWorkspace] = useState<{ id: string, title: string } | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted || authLoading) return; 

    if (userRole && userRole !== ROLES.ADMIN && userRole !== ROLES.WRITER) {
      toast({ title: "Access Denied", description: "You do not have permission to access My Blogs.", variant: "destructive" });
      router.replace(userRole === ROLES.COMPLIANCE ? '/dashboard/compliance' : '/dashboard');
    }
  }, [isMounted, userRole, authLoading, router, toast]);

  const { data: blogs, isLoading: blogsLoading, error: blogsError } = useQuery<BlogDocument[], Error>({
    queryKey: ['userBlogs', user?.uid],
    queryFn: () => {
      if (!user?.uid) throw new Error("User not authenticated");
      return getUserBlogs(user.uid);
    },
    enabled: !!user && !authLoading, 
  });

  const { mutate: performDelete, isPending: isDeletingMutation } = useMutation<void, Error, string>({
    mutationFn: (blogId: string) => {
      if (!user?.uid) throw new Error("User not authenticated for delete.");
      setCurrentDeletingBlogId(blogId);
      return deleteBlogPost(blogId);
    },
    onSuccess: (_, blogId) => {
      toast({ title: "Blog Deleted", description: "The blog post has been successfully deleted." });
      queryClient.invalidateQueries({ queryKey: ['userBlogs', user?.uid] });
      queryClient.removeQueries({ queryKey: ['blogPost', blogId] });
      queryClient.invalidateQueries({ queryKey: ['workspaceBlogs'] });
    },
    onError: (error: Error) => {
      toast({ title: "Delete Failed", description: error.message || "Could not delete blog post.", variant: "destructive" });
    },
    onSettled: () => {
      setCurrentDeletingBlogId(null);
    }
  });

  const handleDeleteBlog = (blogId: string) => {
    if (window.confirm("Are you sure you want to delete this blog post? This action cannot be undone.")) {
      performDelete(blogId);
    }
  };

  const handleOpenSendToWorkspaceDialog = (blogId: string, blogTitle: string) => {
    setSelectedBlogForWorkspace({ id: blogId, title: blogTitle });
    setShowSendToWorkspaceDialog(true);
  };

  const handleCloseSendToWorkspaceDialog = () => {
    setShowSendToWorkspaceDialog(false);
    setSelectedBlogForWorkspace(null);
  };
  
  const handleBlogSentToWorkspace = () => {
    toast({ title: "Blog Sent to Workspace", description: "The blog is now ready for review in the selected workspace."});
    queryClient.invalidateQueries({ queryKey: ['userBlogs', user?.uid] }); 
    queryClient.invalidateQueries({ queryKey: ['workspaceBlogs'] }); 
  };

  
  if (!isMounted || authLoading || (isMounted && userRole && userRole !== ROLES.ADMIN && userRole !== ROLES.WRITER)) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }
  
  if (blogsLoading && !blogs && !blogsError && (userRole === ROLES.ADMIN || userRole === ROLES.WRITER)) { 
     return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }


  if (blogsError) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-destructive">
          <p>Error loading blogs: {blogsError.message}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-headline font-semibold">My Blogs</h1>
            <p className="text-muted-foreground">Manage all your blog posts. You can send personal blogs for review in a workspace.</p>
          </div>
          <Button asChild>
            <Link href="/dashboard">
              <PlusCircle className="mr-2 h-4 w-4" /> Create New Blog
            </Link>
          </Button>
        </div>

        {!blogs || blogs.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center">
              <p className="text-muted-foreground">You haven&apos;t saved any blogs yet.</p>
              <Button variant="link" asChild className="mt-2">
                <Link href="/dashboard">Start writing your first blog!</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {blogs.map((blog) => (
              <Card key={blog.id} className="shadow-lg flex flex-col">
                <CardHeader>
                  <CardTitle className="font-headline text-lg line-clamp-2">{blog.title}</CardTitle>
                  <CardDescription className="text-xs">
                    By {blog.writerName} on {formatDate(blog.createdAt)}
                    {blog.tone && (
                      <Badge variant="outline" className="ml-2 capitalize">{blog.tone}</Badge>
                    )}
                    {typeof blog.authenticityScore === 'number' && (
                        <Badge variant="secondary" className="ml-2">AI Score: {blog.authenticityScore}%</Badge>
                    )}
                    {blog.workspaceId && <span className="block text-primary dark:text-primary/80 mt-1"> (In Workspace Review: {blog.reviewStatus || 'Draft'})</span>}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-grow">
                  <p className="text-sm text-muted-foreground line-clamp-3">
                    {createSnippetFromHtml(blog.contentHtml)}
                  </p>
                </CardContent>
                <CardFooter className="flex justify-end gap-2 mt-auto pt-4">
                  <BlogCardActions
                    blogId={blog.id}
                    blogTitle={blog.title}
                    workspaceId={blog.workspaceId} 
                    onDelete={() => handleDeleteBlog(blog.id)}
                    onSendToWorkspace={!blog.workspaceId ? () => handleOpenSendToWorkspaceDialog(blog.id, blog.title) : undefined}
                    isDeleting={isDeletingMutation && currentDeletingBlogId === blog.id}
                  />
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </div>
      {selectedBlogForWorkspace && (
        <SendToWorkspaceDialog
          blogId={selectedBlogForWorkspace.id}
          blogTitle={selectedBlogForWorkspace.title}
          open={showSendToWorkspaceDialog}
          onOpenChange={setShowSendToWorkspaceDialog}
          onSuccess={handleBlogSentToWorkspace}
        />
      )}
    </>
  );
}
