
"use client";

import { useState, useRef, useEffect, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Save, Trash2, FileDown, Bold, Italic, Underline, List, ListOrdered, Pilcrow, Undo, Redo, CheckCircle, ThumbsUp, ThumbsDown, Eye } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { getBlogById, updateBlogPostContent, deleteBlogPost, updateBlogReviewStatus, type BlogDocument } from '@/lib/firebase/firestoreService';
import { useAuth } from '@/contexts/AuthContext';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';

const debounce = <F extends (...args: any[]) => any>(func: F, waitFor: number) => {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<F>): Promise<ReturnType<F>> =>
    new Promise(resolve => {
      if (timeout) {
        clearTimeout(timeout);
      }
      timeout = setTimeout(() => resolve(func(...args)), waitFor);
    });
};

interface EditableBlogData {
  title: string;
  contentHtml: string;
  metaTitle: string;
  metaDescription: string;
  reviewStatus?: BlogDocument['reviewStatus'];
  reviewerName?: BlogDocument['reviewerName'];
}

export default function EditBlogPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const blogId = params.blogId as string;
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isAutoSaving, setIsAutoSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const [title, setTitle] = useState("");
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [editorContentHtml, setEditorContentHtml] = useState("");
  const [wordCount, setWordCount] = useState(0);
  const [currentReviewStatus, setCurrentReviewStatus] = useState<BlogDocument['reviewStatus']>(null);
  const [currentReviewerName, setCurrentReviewerName] = useState<BlogDocument['reviewerName']>(null);
  const [blogAuthorId, setBlogAuthorId] = useState<string | null>(null);

  const contentEditableRef = useRef<HTMLDivElement>(null);
  const [initialBlogData, setInitialBlogData] = useState<EditableBlogData | null>(null);

  const isWorkspaceView = searchParams.get('workspaceView') === 'true';
  const currentWorkspaceId = searchParams.get('workspaceId');


  const updateWordCount = useCallback((htmlContent: string) => {
    if (typeof window !== 'undefined') {
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = htmlContent;
      const text = tempDiv.textContent || tempDiv.innerText || "";
      setWordCount(text.trim().split(/\s+/).filter(Boolean).length);
    }
  }, []);

  useEffect(() => {
    if (!blogId) {
      toast({ title: "Error", description: "Blog ID is missing.", variant: "destructive" });
      router.push('/dashboard/blogs');
      return;
    }

    let isMounted = true;
    setIsLoading(true);

    const fetchBlog = async () => {
      try {
        const blogData = await getBlogById(blogId);
        if (isMounted) {
          if (blogData) {
            setTitle(blogData.title);
            setMetaTitle(blogData.metaTitle || "");
            setMetaDescription(blogData.metaDescription || "");
            const currentContent = blogData.contentHtml || "";
            setEditorContentHtml(currentContent);
            updateWordCount(currentContent);
            setCurrentReviewStatus(blogData.reviewStatus);
            setCurrentReviewerName(blogData.reviewerName);
            setBlogAuthorId(blogData.userId);

            setInitialBlogData({
              title: blogData.title,
              contentHtml: currentContent,
              metaTitle: blogData.metaTitle || "",
              metaDescription: blogData.metaDescription || "",
              reviewStatus: blogData.reviewStatus,
              reviewerName: blogData.reviewerName,
            });
          } else {
            toast({ title: "Error", description: "Blog post not found.", variant: "destructive" });
            router.push('/dashboard/blogs');
          }
        }
      } catch (error: any) {
        if (isMounted) {
          toast({ title: "Error Fetching Blog", description: error.message || "Could not load the blog post.", variant: "destructive" });
          router.push('/dashboard/blogs');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchBlog();

    return () => {
      isMounted = false;
    };
  }, [blogId, router, toast, updateWordCount]);

  useEffect(() => {
    if (contentEditableRef.current && contentEditableRef.current.innerHTML !== editorContentHtml) {
      contentEditableRef.current.innerHTML = editorContentHtml;
    }
  }, [editorContentHtml]);

  const performSave = useCallback(async (currentData: EditableBlogData) => {
    if (!blogId || !user) return;
     if (isWorkspaceView && (currentData.reviewStatus === 'approved' || currentData.reviewStatus === 'rejected') && user.uid !== blogAuthorId) {
      // If in workspace view and status is approved/rejected, non-authors perhaps shouldn't auto-save content changes.
      // This logic can be refined. For now, we allow workspace owners to edit.
      // toast({ title: "Editing Locked", description: "Content editing is restricted for blogs with this review status.", variant: "default" });
      // return;
    }

    if (initialBlogData &&
        currentData.title === initialBlogData.title &&
        currentData.contentHtml === initialBlogData.contentHtml &&
        currentData.metaTitle === initialBlogData.metaTitle &&
        currentData.metaDescription === initialBlogData.metaDescription) {
      return; // No actual content change
    }

    setIsSaving(true);
    setIsAutoSaving(true);
    setSaveStatus("saving");

    try {
      await updateBlogPostContent(blogId, currentData.title, currentData.contentHtml, currentData.metaTitle, currentData.metaDescription);
      setInitialBlogData(prev => ({...prev, ...currentData})); // Update initial data to current saved state
      setSaveStatus("saved");
      queryClient.invalidateQueries({ queryKey: ['blogPost', blogId] });
      queryClient.invalidateQueries({ queryKey: ['userBlogs', user?.uid] });
      if(currentWorkspaceId) queryClient.invalidateQueries({ queryKey: ['workspaceBlogs', currentWorkspaceId] });

    } catch (error: any) {
      toast({ title: "Save Failed", description: error.message || "Could not save changes.", variant: "destructive" });
      setSaveStatus("idle");
    } finally {
      setIsSaving(false);
      setIsAutoSaving(false);
      setTimeout(() => {
        if (saveStatus === "saved") setSaveStatus("idle");
      }, 2000);
    }
  }, [blogId, user, initialBlogData, saveStatus, queryClient, currentWorkspaceId, isWorkspaceView, blogAuthorId, toast]);

  const debouncedSave = useCallback(debounce(performSave, 2000), [performSave]);

  useEffect(() => {
    if (!isLoading && initialBlogData && user) {
        const currentData: EditableBlogData = { title, contentHtml: editorContentHtml, metaTitle, metaDescription, reviewStatus: currentReviewStatus, reviewerName: currentReviewerName };
        if (JSON.stringify(currentData) !== JSON.stringify(initialBlogData)) {
            debouncedSave(currentData);
        }
    }
  }, [title, editorContentHtml, metaTitle, metaDescription, isLoading, initialBlogData, debouncedSave, user, currentReviewStatus, currentReviewerName]);


  const handleEditorInput = () => {
    if (contentEditableRef.current) {
      const newHtml = contentEditableRef.current.innerHTML;
      setEditorContentHtml(newHtml);
      updateWordCount(newHtml);
    }
  };

  const execCommand = (command: string, value?: string) => {
    if (contentEditableRef.current) {
        contentEditableRef.current.focus();
        document.execCommand(command, false, value);
        handleEditorInput();
    }
  };

  const handleManualSave = () => {
    const currentData = { title, contentHtml: editorContentHtml, metaTitle, metaDescription, reviewStatus: currentReviewStatus, reviewerName: currentReviewerName };
    performSave(currentData);
     toast({ title: "Blog Saved", description: "Your changes have been manually saved." });
  };

  const handleDelete = async () => {
    if (!blogId || !user) return;
    // Simple check: only original author can delete. Can be expanded based on workspace roles.
    if (user.uid !== blogAuthorId) {
        toast({title: "Permission Denied", description: "You are not the author of this blog post.", variant: "destructive"});
        return;
    }
    if (window.confirm("Are you sure you want to delete this blog post? This action cannot be undone.")) {
      setIsSaving(true);
      try {
        await deleteBlogPost(blogId);
        toast({ title: "Blog Deleted", description: "The blog post has been deleted." });
        queryClient.invalidateQueries({ queryKey: ['userBlogs', user?.uid] });
        if(currentWorkspaceId) queryClient.invalidateQueries({ queryKey: ['workspaceBlogs', currentWorkspaceId] });
        router.push('/dashboard/blogs');
      } catch (error: any) {
        toast({ title: "Delete Failed", description: error.message || "Could not delete blog post.", variant: "destructive" });
      } finally {
        setIsSaving(false);
      }
    }
  };

  const handleDownloadDoc = () => {
    const contentToDownload = `Title: ${title}\n\nMeta Title: ${metaTitle}\nMeta Description: ${metaDescription}\n\nContent:\n${contentEditableRef.current?.innerText || editorContentHtml.replace(/<[^>]+>/g, '')}`;
    const blob = new Blob([contentToDownload], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${title.replace(/\s+/g, '_') || 'blog_post'}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: "Downloaded", description: "Blog post downloaded as .txt file."});
  };

  const { mutate: changeReviewStatus, isPending: isChangingStatus } = useMutation({
    mutationFn: async (newStatus: 'approved' | 'rejected') => {
      if (!blogId || !user?.uid || !currentWorkspaceId) {
        throw new Error("Missing information to update review status.");
      }
      const reviewerNameToStore = user.displayName || user.email || 'Anonymous Reviewer';
      return updateBlogReviewStatus(blogId, newStatus, user.uid, reviewerNameToStore, currentWorkspaceId);
    },
    onSuccess: (_, newStatus) => {
      setCurrentReviewStatus(newStatus);
      const reviewerNameToStore = user?.displayName || user?.email || 'Anonymous Reviewer';
      setCurrentReviewerName(reviewerNameToStore);
      setInitialBlogData(prev => prev ? {...prev, reviewStatus: newStatus, reviewerName: reviewerNameToStore} : null);
      toast({ title: "Status Updated", description: `Blog has been ${newStatus}.` });
      queryClient.invalidateQueries({ queryKey: ['blogPost', blogId] });
      queryClient.invalidateQueries({ queryKey: ['workspaceBlogs', currentWorkspaceId] });
      queryClient.invalidateQueries({ queryKey: ['userBlogs', blogAuthorId] }); // Invalidate author's blog list too
    },
    onError: (error: Error) => {
      toast({ title: "Status Update Failed", description: error.message, variant: "destructive" });
    },
  });

  const handleApprove = () => changeReviewStatus('approved');
  const handleReject = () => changeReviewStatus('rejected');

  const getStatusBadgeVariant = (status: BlogDocument['reviewStatus']) => {
    switch (status) {
      case 'approved': return 'default'; // Or a success-like color
      case 'rejected': return 'destructive';
      case 'inReview': return 'secondary'; // Or a warning-like color
      case 'draft': return 'outline';
      default: return 'outline';
    }
  };


  if (isLoading) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  const canEditContent = !isWorkspaceView || user?.uid === blogAuthorId || (currentWorkspaceId && user?.uid === currentWorkspaceId ); // Example: Author or workspace owner can edit. Adjust as needed.
                            // For now, workspace owners can edit. This can be refined.
                            // Simplified for now: if in workspace view and status is approved/rejected, editing might be restricted.
  const isContentLockedByReviewStatus = isWorkspaceView && (currentReviewStatus === 'approved' || currentReviewStatus === 'rejected');


  return (
    <Card className="shadow-lg">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
          <div className="flex-grow">
            <CardTitle className="font-headline text-2xl">
              {isWorkspaceView ? "Review Blog Post" : "Edit Blog Post"}
            </CardTitle>
            <CardDescription>
              {isWorkspaceView ? "Review the content and approve or reject." : "Modify your saved blog content below. Changes are saved automatically."}
            </CardDescription>
            <div className="mt-2 space-y-1">
              {currentReviewStatus && (
                <Badge variant={getStatusBadgeVariant(currentReviewStatus)} className="capitalize">
                  Status: {currentReviewStatus.replace('inReview', 'In Review')}
                </Badge>
              )}
              {isWorkspaceView && (currentReviewStatus === 'approved' || currentReviewStatus === 'rejected') && currentReviewerName && (
                <p className="text-xs text-muted-foreground">
                  {currentReviewStatus === 'approved' ? 'Approved' : 'Rejected'} by: {currentReviewerName}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
            {isWorkspaceView && user && (
              <>
                <Button 
                  onClick={handleApprove} 
                  disabled={isChangingStatus || currentReviewStatus === 'approved'}
                  variant="default"
                  size="sm"
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  {isChangingStatus ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ThumbsUp className="mr-2 h-4 w-4" />}
                  Approve
                </Button>
                <Button 
                  onClick={handleReject} 
                  disabled={isChangingStatus || currentReviewStatus === 'rejected'}
                  variant="destructive" 
                  size="sm"
                >
                  {isChangingStatus ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ThumbsDown className="mr-2 h-4 w-4" />}
                  Reject
                </Button>
              </>
            )}
             {!isWorkspaceView && ( // Only show these for non-workspace view
              <>
                <Button variant="outline" onClick={handleDownloadDoc} disabled={isSaving || isAutoSaving || isChangingStatus} size="sm"><FileDown className="mr-2 h-4 w-4" />Download (.doc)</Button>
                {user?.uid === blogAuthorId && <Button variant="destructive" onClick={handleDelete} disabled={isSaving || isAutoSaving || isChangingStatus} size="sm"><Trash2 className="mr-2 h-4 w-4" />Delete</Button>}
              </>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
          <Label htmlFor="blogTitleEdit">Blog Title</Label>
          <Input id="blogTitleEdit" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enter blog title" disabled={isChangingStatus || isContentLockedByReviewStatus} />
        </div>
        <div>
          <Label htmlFor="metaTitleEdit">Meta Title</Label>
          <Input id="metaTitleEdit" value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} placeholder="Enter meta title" disabled={isChangingStatus || isContentLockedByReviewStatus} />
        </div>
        <div>
          <Label htmlFor="metaDescriptionEdit">Meta Description</Label>
          <Textarea id="metaDescriptionEdit" value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} placeholder="Enter meta description" rows={3} disabled={isChangingStatus || isContentLockedByReviewStatus} />
        </div>

        <div>
          <Label>Blog Content (Word Count: {wordCount})</Label>
          <div className="mt-1 border rounded-md shadow-sm">
            <div className="flex items-center gap-1 p-2 border-b bg-muted rounded-t-md overflow-x-auto">
                <Button variant="ghost" size="icon" onClick={() => execCommand('bold')} title="Bold" disabled={isChangingStatus || isContentLockedByReviewStatus}><Bold size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('italic')} title="Italic" disabled={isChangingStatus || isContentLockedByReviewStatus}><Italic size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('underline')} title="Underline" disabled={isChangingStatus || isContentLockedByReviewStatus}><Underline size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'H1')} title="Heading 1" disabled={isChangingStatus || isContentLockedByReviewStatus}>H1</Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'H2')} title="Heading 2" disabled={isChangingStatus || isContentLockedByReviewStatus}>H2</Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'H3')} title="Heading 3" disabled={isChangingStatus || isContentLockedByReviewStatus}>H3</Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('insertUnorderedList')} title="Unordered List" disabled={isChangingStatus || isContentLockedByReviewStatus}><List size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('insertOrderedList')} title="Ordered List" disabled={isChangingStatus || isContentLockedByReviewStatus}><ListOrdered size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'p')} title="Paragraph" disabled={isChangingStatus || isContentLockedByReviewStatus}><Pilcrow size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('undo')} title="Undo" disabled={isChangingStatus || isContentLockedByReviewStatus}><Undo size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('redo')} title="Redo" disabled={isChangingStatus || isContentLockedByReviewStatus}><Redo size={18}/></Button>
            </div>
            <ScrollArea className="h-[400px]">
              <div
                ref={contentEditableRef}
                contentEditable={!isChangingStatus && !isContentLockedByReviewStatus}
                onInput={handleEditorInput}
                className="prose prose-sm dark:prose-invert max-w-none p-4 focus:outline-none min-h-[200px]"
                suppressContentEditableWarning={true}
              />
            </ScrollArea>
          </div>
        </div>
      </CardContent>
      <CardFooter className="flex items-center justify-between">
        <Button onClick={handleManualSave} disabled={isSaving || isAutoSaving || isChangingStatus || isContentLockedByReviewStatus}>
          {isSaving || isAutoSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : (saveStatus === "saved" ? <CheckCircle className="mr-2 h-4 w-4 text-green-500" /> : <Save className="mr-2 h-4 w-4" />)}
          {saveStatus === "saved" ? "Saved" : (isSaving || isAutoSaving ? "Saving..." : "Save Changes")}
        </Button>
        <div className="text-sm text-muted-foreground">
          {isAutoSaving && saveStatus !== 'saved' && <Loader2 className="inline-block mr-1 h-3 w-3 animate-spin" />}
          {saveStatus === 'saved' ? "All changes saved." : (isAutoSaving ? "Autosaving..." : (isContentLockedByReviewStatus ? "Content locked by review status." : "Changes will autosave."))}
        </div>
      </CardFooter>
    </Card>
  );
}
