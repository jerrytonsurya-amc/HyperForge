
"use client";

import { useState, useRef, useEffect, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Save, Trash2, FileDown, Bold, Italic, Underline, List, ListOrdered, Pilcrow, Undo, Redo, CheckCircle, ThumbsUp, ThumbsDown, Eye, Upload, ShieldAlert, FileText as FileTextIcon, ShieldCheck, BadgeCheck, BadgeX } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { getBlogById, updateBlogPostContent, deleteBlogPost, updateBlogReviewStatus, type BlogDocument, updateBlogComplianceStatus } from '@/lib/firebase/firestoreService';
import { useAuth } from '@/contexts/AuthContext';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { checkBlogCompliance, type CheckBlogComplianceInput, type CheckBlogComplianceOutput, type FlaggedComplianceSection } from '@/ai/flows/check-blog-compliance-flow';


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
  complianceStatus?: BlogDocument['complianceStatus'];
  complianceNotes?: BlogDocument['complianceNotes'];
  complianceOfficerName?: BlogDocument['complianceOfficerName'];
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


  const [title, setTitle] = useState("");
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [editorContentHtml, setEditorContentHtml] = useState("");
  const [wordCount, setWordCount] = useState(0);

  const [currentReviewStatus, setCurrentReviewStatus] = useState<BlogDocument['reviewStatus']>(null);
  const [currentReviewerName, setCurrentReviewerName] = useState<BlogDocument['reviewerName']>(null);
  const [currentComplianceStatus, setCurrentComplianceStatus] = useState<BlogDocument['complianceStatus']>(null);
  const [currentComplianceNotes, setCurrentComplianceNotes] = useState<BlogDocument['complianceNotes']>(null);
  const [currentComplianceOfficerName, setCurrentComplianceOfficerName] = useState<BlogDocument['complianceOfficerName']>(null);
  const [blogAuthorId, setBlogAuthorId] = useState<string | null>(null);

  const contentEditableRef = useRef<HTMLDivElement>(null);
  const [initialBlogData, setInitialBlogData] = useState<EditableBlogData | null>(null);

  const viewMode = searchParams.get('view');
  const isWorkspaceView = searchParams.get('workspaceView') === 'true' && viewMode !== 'compliance';
  const isComplianceView = viewMode === 'compliance';
  const currentWorkspaceId = searchParams.get('workspaceId');

  const [complianceDocContent, setComplianceDocContent] = useState<string | null>(null);
  const [complianceDocFileName, setComplianceDocFileName] = useState<string>("");
  const [isCheckingCompliance, setIsCheckingCompliance] = useState(false);
  const [complianceResultSummary, setComplianceResultSummary] = useState<string | null>(null);
  const [complianceFlaggedSections, setComplianceFlaggedSections] = useState<FlaggedComplianceSection[]>([]);
  const complianceFileRef = useRef<HTMLInputElement>(null);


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
            setCurrentComplianceStatus(blogData.complianceStatus);
            setCurrentComplianceNotes(blogData.complianceNotes);
            setCurrentComplianceOfficerName(blogData.complianceOfficerName);
            setComplianceResultSummary(blogData.complianceNotes || null);
            setBlogAuthorId(blogData.userId);

            setInitialBlogData({
              title: blogData.title,
              contentHtml: currentContent,
              metaTitle: blogData.metaTitle || "",
              metaDescription: blogData.metaDescription || "",
              reviewStatus: blogData.reviewStatus,
              reviewerName: blogData.reviewerName,
              complianceStatus: blogData.complianceStatus,
              complianceNotes: blogData.complianceNotes,
              complianceOfficerName: blogData.complianceOfficerName,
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

    let allowSave = true;
    if (isWorkspaceView && (currentData.reviewStatus === 'approved' || currentData.reviewStatus === 'rejected') && user.uid !== blogAuthorId) {
       // Non-authors cannot edit content if it's already approved/rejected in a workspace
    }
    if (isComplianceView && currentData.complianceStatus === 'compliant') {
        allowSave = false; // Do not allow content saving if strictly compliant
    }


    if (!allowSave) return;

    if (initialBlogData &&
        currentData.title === initialBlogData.title &&
        currentData.contentHtml === initialBlogData.contentHtml &&
        currentData.metaTitle === initialBlogData.metaTitle &&
        currentData.metaDescription === initialBlogData.metaDescription) {
      return;
    }

    setIsSaving(true);
    setIsAutoSaving(true);
    setSaveStatus("saving");

    try {
      await updateBlogPostContent(blogId, currentData.title, currentData.contentHtml, currentData.metaTitle, currentData.metaDescription);
      setInitialBlogData(prev => ({...prev, title: currentData.title, contentHtml: currentData.contentHtml, metaTitle: currentData.metaTitle, metaDescription: currentData.metaDescription}));
      setSaveStatus("saved");
      queryClient.invalidateQueries({ queryKey: ['blogPost', blogId] });
      queryClient.invalidateQueries({ queryKey: ['userBlogs', user?.uid] });
      if(currentWorkspaceId) queryClient.invalidateQueries({ queryKey: ['workspaceBlogs', currentWorkspaceId] });
      if(isComplianceView) queryClient.invalidateQueries({ queryKey: ['globallyApprovedBlogs'] });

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
  }, [blogId, user, initialBlogData, saveStatus, queryClient, currentWorkspaceId, isWorkspaceView, isComplianceView, blogAuthorId, toast]);


  const debouncedSave = useCallback(debounce(performSave, 2000), [performSave]);

  useEffect(() => {
    if (!isLoading && initialBlogData && user) {
        const currentData: EditableBlogData = {
            title,
            contentHtml: editorContentHtml,
            metaTitle,
            metaDescription,
            reviewStatus: currentReviewStatus,
            reviewerName: currentReviewerName,
            complianceStatus: currentComplianceStatus,
            complianceNotes: currentComplianceNotes,
            complianceOfficerName: currentComplianceOfficerName,
        };
        if (currentData.title !== initialBlogData.title ||
            currentData.contentHtml !== initialBlogData.contentHtml ||
            currentData.metaTitle !== initialBlogData.metaTitle ||
            currentData.metaDescription !== initialBlogData.metaDescription) {
            
            // Additional check for compliance view before saving content
            if (isComplianceView && currentComplianceStatus === 'compliant') {
                // Do not autosave content if compliance status is 'compliant'
            } else {
                debouncedSave(currentData);
            }
        }
    }
  }, [title, editorContentHtml, metaTitle, metaDescription, isLoading, initialBlogData, debouncedSave, user, currentReviewStatus, currentReviewerName, currentComplianceStatus, currentComplianceNotes, currentComplianceOfficerName, isComplianceView]);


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
    const currentData = { title, contentHtml: editorContentHtml, metaTitle, metaDescription, reviewStatus: currentReviewStatus, reviewerName: currentReviewerName, complianceStatus: currentComplianceStatus, complianceNotes: currentComplianceNotes, complianceOfficerName: currentComplianceOfficerName };
    if (isComplianceView && currentComplianceStatus === 'compliant') {
      toast({ title: "Save Restricted", description: "Content cannot be saved when compliance status is 'compliant'.", variant: "destructive" });
      return;
    }
    performSave(currentData);
     toast({ title: "Blog Saved", description: "Your changes have been manually saved." });
  };

  const handleDelete = async () => {
    if (!blogId || !user) return;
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
        if(isComplianceView) queryClient.invalidateQueries({ queryKey: ['globallyApprovedBlogs'] });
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
      queryClient.invalidateQueries({ queryKey: ['userBlogs', blogAuthorId] });
      queryClient.invalidateQueries({ queryKey: ['globallyApprovedBlogs'] });
    },
    onError: (error: Error) => {
      toast({ title: "Status Update Failed", description: error.message, variant: "destructive" });
    },
  });

  const handleApprove = () => changeReviewStatus('approved');
  const handleReject = () => changeReviewStatus('rejected');

  const { mutate: changeComplianceStatus, isPending: isChangingComplianceStatus } = useMutation({
    mutationFn: async (newStatus: 'compliant' | 'nonCompliant') => {
      if (!blogId || !user?.uid) {
        throw new Error("Missing information to update compliance status.");
      }
      const officerName = user.displayName || user.email || 'Compliance Officer';
      return updateBlogComplianceStatus(blogId, newStatus, user.uid, officerName, currentComplianceNotes);
    },
    onSuccess: (_, newStatus) => {
      setCurrentComplianceStatus(newStatus);
      const officerName = user?.displayName || user?.email || 'Compliance Officer';
      setCurrentComplianceOfficerName(officerName);
      setInitialBlogData(prev => prev ? {...prev, complianceStatus: newStatus, complianceOfficerName: officerName, complianceNotes: currentComplianceNotes } : null);
      toast({ title: "Compliance Status Updated", description: `Blog has been set to ${newStatus}.` });
      queryClient.invalidateQueries({ queryKey: ['blogPost', blogId] });
      queryClient.invalidateQueries({ queryKey: ['globallyApprovedBlogs'] });
    },
    onError: (error: Error) => {
      toast({ title: "Compliance Status Update Failed", description: error.message, variant: "destructive" });
    },
  });

  const handleSetCompliant = () => changeComplianceStatus('compliant');
  const handleSetNonCompliant = () => changeComplianceStatus('nonCompliant');


  const getStatusBadgeVariant = (status: BlogDocument['reviewStatus'] | BlogDocument['complianceStatus']) => {
    switch (status) {
      case 'approved':
      case 'compliant':
        return 'default';
      case 'rejected':
      case 'nonCompliant':
        return 'destructive';
      case 'inReview':
      case 'pending':
      case 'needsManualReview':
        return 'secondary';
      case 'draft': return 'outline';
      default: return 'outline';
    }
  };

  const handleComplianceFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.type === "text/plain") {
        setComplianceDocFileName(file.name);
        const reader = new FileReader();
        reader.onload = (e) => {
          setComplianceDocContent(e.target?.result as string);
          toast({ title: "Compliance Document Loaded", description: `${file.name} is ready for AI analysis.` });
        };
        reader.readAsText(file);
      } else {
        toast({ title: "Invalid File Type", description: "Please upload a .txt file for compliance guidelines.", variant: "destructive" });
        setComplianceDocFileName("");
        setComplianceDocContent(null);
        if (complianceFileRef.current) complianceFileRef.current.value = "";
      }
    }
  };

  const handleRunAIComplianceCheck = async () => {
    if (!editorContentHtml) {
      toast({ title: "Missing Blog Content", description: "Please ensure blog content is present.", variant: "destructive" });
      return;
    }
    if (!complianceDocContent) {
      toast({ title: "Missing Compliance Document", description: "Please upload a .txt compliance document.", variant: "destructive" });
      return;
    }
    if (!user || !user.uid) {
      toast({ title: "Authentication Error", description: "User not authenticated.", variant: "destructive" });
      return;
    }

    setIsCheckingCompliance(true);
    setComplianceResultSummary("AI is checking for compliance issues...");
    setComplianceFlaggedSections([]);

    try {
      const input: CheckBlogComplianceInput = {
        blogHtmlContent: editorContentHtml,
        complianceDocumentText: complianceDocContent,
        blogTitle: title,
      };
      const result: CheckBlogComplianceOutput = await checkBlogCompliance(input);

      setComplianceResultSummary(result.summaryOfFindings);
      setCurrentComplianceStatus(result.overallComplianceStatus); 
      setCurrentComplianceNotes(result.summaryOfFindings);
      setComplianceFlaggedSections(result.flaggedSections || []);
      setCurrentComplianceOfficerName(null); 

      const officerNameForAISave = user.displayName || user.email || 'AI System';
      await updateBlogComplianceStatus(blogId, result.overallComplianceStatus, user.uid, officerNameForAISave, result.summaryOfFindings);

      setInitialBlogData(prev => prev ? {...prev, complianceStatus: result.overallComplianceStatus, complianceNotes: result.summaryOfFindings, complianceOfficerName: null } : null);
      queryClient.invalidateQueries({ queryKey: ['blogPost', blogId] });
      queryClient.invalidateQueries({ queryKey: ['globallyApprovedBlogs'] });

      toast({ title: "AI Compliance Check Complete", description: `AI Status: ${result.overallComplianceStatus}. Review the summary and flagged sections.`});

    } catch (error: any) {
      toast({ title: "AI Compliance Check Failed", description: error.message || "An error occurred during AI analysis.", variant: "destructive" });
      setComplianceResultSummary("Error during AI compliance check.");
    } finally {
      setIsCheckingCompliance(false);
    }
  };


  if (isLoading) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  const isContentLockedByReviewStatus = (isWorkspaceView && (currentReviewStatus === 'approved' || currentReviewStatus === 'rejected'));
  // Content is locked if compliance status is strictly 'compliant'
  const isStrictlyComplianceLocked = isComplianceView && currentComplianceStatus === 'compliant';
  
  const allOperationsDisabled = isSaving || isAutoSaving || isChangingStatus || isCheckingCompliance || isChangingComplianceStatus;
  // Content editing is disabled if any operation is running, or if locked by review status, or if strictly compliance locked
  const contentEditingDisabled = allOperationsDisabled || isContentLockedByReviewStatus || isStrictlyComplianceLocked;
  // AI Tools (upload, run check) are disabled if content editing is disabled (which includes being strictly compliance locked)
  const complianceToolsDisabled = contentEditingDisabled;


  let pageTitleText = "Edit Blog Post";
  let pageDescriptionText = "Modify your saved blog content below. Changes are saved automatically.";
  if (isWorkspaceView) {
    pageTitleText = "Review Blog Post (Workspace)";
    pageDescriptionText = "Review the content and approve or reject.";
  } else if (isComplianceView) {
    pageTitleText = "Compliance Review";
    pageDescriptionText = "Review this approved blog for compliance. Upload guidelines, run AI checks, and set final status.";
  }


  return (
    <Card className="shadow-lg">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
          <div className="flex-grow">
            <CardTitle className="font-headline text-2xl">{pageTitleText}</CardTitle>
            <CardDescription>{pageDescriptionText}</CardDescription>
            <div className="mt-2 space-y-1">
              {currentReviewStatus && !isComplianceView && (
                <Badge variant={getStatusBadgeVariant(currentReviewStatus)} className="capitalize">
                  Workspace Status: {currentReviewStatus.replace('inReview', 'In Review')}
                </Badge>
              )}
              {isWorkspaceView && (currentReviewStatus === 'approved' || currentReviewStatus === 'rejected') && currentReviewerName && (
                <p className="text-xs text-muted-foreground">
                  {currentReviewStatus === 'approved' ? 'Approved' : 'Rejected'} by: {currentReviewerName}
                </p>
              )}
              {isComplianceView && currentComplianceStatus && (
                 <>
                    <Badge variant={getStatusBadgeVariant(currentComplianceStatus)} className="capitalize">
                    Compliance Status: {currentComplianceStatus.replace('needsManualReview', 'Needs Manual Review')}
                    </Badge>
                    {currentComplianceOfficerName && (currentComplianceStatus === 'compliant' || currentComplianceStatus === 'nonCompliant') && (
                        <p className="text-xs text-muted-foreground">
                            Finalized by: {currentComplianceOfficerName}
                        </p>
                    )}
                 </>
              )}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
            {isWorkspaceView && user && (
              <>
                <Button
                  onClick={handleApprove}
                  disabled={allOperationsDisabled || currentReviewStatus === 'approved'}
                  variant="default"
                  size="sm"
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  {isChangingStatus ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ThumbsUp className="mr-2 h-4 w-4" />}
                  Approve
                </Button>
                <Button
                  onClick={handleReject}
                  disabled={allOperationsDisabled || currentReviewStatus === 'rejected'}
                  variant="destructive"
                  size="sm"
                >
                  {isChangingStatus ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ThumbsDown className="mr-2 h-4 w-4" />}
                  Reject
                </Button>
              </>
            )}
             {isComplianceView && user && (
              <>
                <Button
                  onClick={handleSetCompliant}
                  disabled={allOperationsDisabled || currentComplianceStatus === 'compliant'}
                  variant="default"
                  size="sm"
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  {isChangingComplianceStatus ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BadgeCheck className="mr-2 h-4 w-4" />}
                  Set as Compliant
                </Button>
                <Button
                  onClick={handleSetNonCompliant}
                  disabled={allOperationsDisabled || currentComplianceStatus === 'nonCompliant'}
                  variant="destructive"
                  size="sm"
                >
                  {isChangingComplianceStatus ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BadgeX className="mr-2 h-4 w-4" />}
                  Set as Non-Compliant
                </Button>
              </>
            )}
             {(!isWorkspaceView && !isComplianceView) && (
              <>
                <Button variant="outline" onClick={handleDownloadDoc} disabled={allOperationsDisabled} size="sm"><FileDown className="mr-2 h-4 w-4" />Download (.txt)</Button>
                {user?.uid === blogAuthorId && <Button variant="destructive" onClick={handleDelete} disabled={allOperationsDisabled} size="sm"><Trash2 className="mr-2 h-4 w-4" />Delete</Button>}
              </>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
          <Label htmlFor="blogTitleEdit">Blog Title</Label>
          <Input id="blogTitleEdit" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enter blog title" disabled={contentEditingDisabled} />
        </div>
        <div>
          <Label htmlFor="metaTitleEdit">Meta Title</Label>
          <Input id="metaTitleEdit" value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} placeholder="Enter meta title" disabled={contentEditingDisabled} />
        </div>
        <div>
          <Label htmlFor="metaDescriptionEdit">Meta Description</Label>
          <Textarea id="metaDescriptionEdit" value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} placeholder="Enter meta description" rows={3} disabled={contentEditingDisabled} />
        </div>

        <div>
          <Label>Blog Content (Word Count: {wordCount})</Label>
          <div className="mt-1 border rounded-md shadow-sm">
            <div className="flex items-center gap-1 p-2 border-b bg-muted rounded-t-md overflow-x-auto">
                <Button variant="ghost" size="icon" onClick={() => execCommand('bold')} title="Bold" disabled={contentEditingDisabled}><Bold size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('italic')} title="Italic" disabled={contentEditingDisabled}><Italic size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('underline')} title="Underline" disabled={contentEditingDisabled}><Underline size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'H1')} title="Heading 1" disabled={contentEditingDisabled}>H1</Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'H2')} title="Heading 2" disabled={contentEditingDisabled}>H2</Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'H3')} title="Heading 3" disabled={contentEditingDisabled}>H3</Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('insertUnorderedList')} title="Unordered List" disabled={contentEditingDisabled}><List size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('insertOrderedList')} title="Ordered List" disabled={contentEditingDisabled}><ListOrdered size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'p')} title="Paragraph" disabled={contentEditingDisabled}><Pilcrow size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('undo')} title="Undo" disabled={contentEditingDisabled}><Undo size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('redo')} title="Redo" disabled={contentEditingDisabled}><Redo size={18}/></Button>
            </div>
            <ScrollArea className="h-[400px]">
              <div
                ref={contentEditableRef}
                contentEditable={!contentEditingDisabled}
                onInput={handleEditorInput}
                className="prose prose-sm dark:prose-invert max-w-none p-4 focus:outline-none min-h-[200px]"
                suppressContentEditableWarning={true}
              />
            </ScrollArea>
          </div>
        </div>

        {isComplianceView && (
          <>
            <Separator />
            <div className="space-y-4">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" /> Compliance Check Tools
              </h3>
              <Card className="bg-muted/30">
                <CardContent className="p-4 space-y-3">
                  <div>
                    <Label htmlFor="complianceDocUpload">Upload Compliance Document (.txt only)</Label>
                    <div className="flex items-center gap-2 mt-1">
                        <Input
                            id="complianceDocUpload"
                            type="file"
                            accept=".txt"
                            onChange={handleComplianceFileChange}
                            ref={complianceFileRef}
                            className="flex-grow"
                            disabled={complianceToolsDisabled}
                        />
                         {complianceDocFileName && <span className="text-xs text-muted-foreground truncate" title={complianceDocFileName}>{complianceDocFileName}</span>}
                    </div>
                  </div>
                  <Button onClick={handleRunAIComplianceCheck} disabled={complianceToolsDisabled || !complianceDocContent || !editorContentHtml}>
                    {isCheckingCompliance ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileTextIcon className="mr-2 h-4 w-4" /> }
                    Run AI Compliance Check
                  </Button>
                  {complianceResultSummary && (
                    <div className="mt-4 p-3 border rounded-md bg-background space-y-3">
                      <div>
                        <Label className="font-semibold">AI Compliance Summary:</Label>
                        <p className="text-sm text-muted-foreground whitespace-pre-wrap">{complianceResultSummary}</p>
                      </div>
                      {complianceFlaggedSections && complianceFlaggedSections.length > 0 && (
                        <div>
                          <Label className="font-semibold">Flagged Sections for Review:</Label>
                          <ul className="space-y-2 mt-1">
                            {complianceFlaggedSections.map((section, index) => (
                              <li key={index} className="mb-2 p-3 border rounded-md bg-muted/50">
                                {section.ruleViolated && (
                                  <p className="mb-1">
                                    <strong className="font-semibold text-primary">Rule Violated: </strong>
                                    <span>{section.ruleViolated}</span>
                                  </p>
                                )}
                                <p className="text-sm">
                                  <strong className="font-semibold">Section/Context: </strong>
                                  <span>{section.sectionIdentifier}</span>
                                </p>
                                <p className="text-sm">
                                  <strong className="font-semibold">Issue Details: </strong>
                                  <span>{section.issueDescription}</span>
                                </p>
                                {section.suggestionForCorrection && (
                                  <p className="text-sm mt-1">
                                    <strong className="font-semibold">Suggestion: </strong>
                                    <span>{section.suggestionForCorrection}</span>
                                  </p>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}

      </CardContent>
      <CardFooter className="flex items-center justify-between">
        <Button onClick={handleManualSave} disabled={contentEditingDisabled}>
          {isSaving || isAutoSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : (saveStatus === "saved" ? <CheckCircle className="mr-2 h-4 w-4 text-green-500" /> : <Save className="mr-2 h-4 w-4" />)}
          {saveStatus === "saved" ? "Saved" : (isSaving || isAutoSaving ? "Saving..." : "Save Changes")}
        </Button>
        <div className="text-sm text-muted-foreground">
          {isAutoSaving && saveStatus !== 'saved' && <Loader2 className="inline-block mr-1 h-3 w-3 animate-spin" />}
          {saveStatus === 'saved' ? "All changes saved." : (isAutoSaving ? "Autosaving..." : (contentEditingDisabled ? "Content locked or operation in progress." : "Changes will autosave."))}
        </div>
      </CardFooter>
    </Card>
  );
}

