
"use client";

import { useState, useRef, useEffect, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useForm, FormProvider } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Save, Trash2, Bold, Italic, Underline, List, ListOrdered, Pilcrow, Undo, Redo, CheckCircle, ThumbsUp, ThumbsDown, Eye, Upload, ShieldCheck as ShieldCheckIcon, FileText as FileTextIcon, ShieldCheck, BadgeCheck, BadgeX, MessageSquareWarning, AlertCircle, MessageSquarePlus, MessagesSquare, FileDown } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { getBlogById, updateBlogPostContent, deleteBlogPost, updateBlogReviewStatus, type BlogDocument, updateBlogComplianceStatus, type Comment, addBlogComment, deleteBlogComment, logHumanizationEvent, getKnowledgeBasesForWorkspace, type KnowledgeBaseDocument } from '@/lib/firebase/firestoreService';
import { useAuth } from '@/contexts/AuthContext';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { checkBlogCompliance, type CheckBlogComplianceInput, type CheckBlogComplianceOutput, type FlaggedComplianceSection } from '@/ai/flows/check-blog-compliance-flow';
import { checkBlogAgainstKnowledgeBase, type CheckBlogAgainstKnowledgeBaseInput, type CheckBlogAgainstKnowledgeBaseOutput } from '@/ai/flows/check-blog-against-knowledge-base-flow';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Timestamp } from 'firebase/firestore';
import { AiToolsPanel } from '@/components/dashboard/blogs/AiToolsPanel';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { downloadBlogAsWordDocument } from '@/lib/download-blog-doc';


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

const formatDate = (timestamp: Timestamp | undefined): string => {
    if (!timestamp) return "just now";
    const date = timestamp.toDate();
    return date.toLocaleString();
};


interface EditableBlogData {
  title: string;
  contentHtml: string;
  metaTitle: string;
  metaDescription: string;
  authenticityScore?: number | null;
  reviewStatus?: BlogDocument['reviewStatus'];
  reviewerName?: BlogDocument['reviewerName'];
  comments?: Comment[];
  complianceStatus?: BlogDocument['complianceStatus'];
  complianceNotes?: BlogDocument['complianceNotes'];
  complianceOfficerName?: BlogDocument['complianceOfficerName'];
  complianceRejectionReason?: BlogDocument['complianceRejectionReason'];
  workspaceId?: BlogDocument['workspaceId'];
}

// Schema for the form context needed by AiToolsPanel
const blogReviewSchema = z.object({
  blogTitle: z.string(),
  primaryKeyword: z.string(),
  secondaryKeyword: z.string(),
  tone: z.enum(['Professional', 'Conversational', 'Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Academic', 'Empathetic', 'Storytelling']),
  targetWordCount: z.coerce.number(),
  referenceUrls: z.string().optional(),
  blogStructure: z.string().optional(),
});

type BlogReviewFormValues = z.infer<typeof blogReviewSchema>;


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

  const [comments, setComments] = useState<Comment[]>([]);
  const [currentReviewStatus, setCurrentReviewStatus] = useState<BlogDocument['reviewStatus']>(null);
  const [currentReviewerName, setCurrentReviewerName] = useState<BlogDocument['reviewerName']>(null);
  const [currentComplianceStatus, setCurrentComplianceStatus] = useState<BlogDocument['complianceStatus']>(null);
  const [currentComplianceNotes, setCurrentComplianceNotes] = useState<BlogDocument['complianceNotes']>(null);
  const [currentComplianceOfficerName, setCurrentComplianceOfficerName] = useState<BlogDocument['complianceOfficerName']>(null);
  const [currentComplianceRejectionReason, setCurrentComplianceRejectionReason] = useState<BlogDocument['complianceRejectionReason']>(null);
  const [currentAuthenticityScore, setCurrentAuthenticityScore] = useState<number | null | undefined>(undefined);
  const [blogAuthorId, setBlogAuthorId] = useState<string | null>(null);
  const [blogWorkspaceId, setBlogWorkspaceId] = useState<string | null | undefined>(null);


  const contentEditableRef = useRef<HTMLDivElement>(null);
  const [initialBlogData, setInitialBlogData] = useState<EditableBlogData | null>(null);
  const [initialAiPanelProps, setInitialAiPanelProps] = useState<any>(null);


  const viewMode = searchParams.get('view');
  const isWorkspaceView = searchParams.get('workspaceView') === 'true' && viewMode !== 'compliance';
  const isComplianceView = viewMode === 'compliance';
  const currentWorkspaceIdFromParams = searchParams.get('workspaceId'); 

  const [complianceDocContent, setComplianceDocContent] = useState<string | null>(null);
  const [complianceDocFileName, setComplianceDocFileName] = useState<string>("");
  const [isCheckingCompliance, setIsCheckingCompliance] = useState(false);
  const [complianceResultSummary, setComplianceResultSummary] = useState<string | null>(null);
  const [complianceFlaggedSections, setComplianceFlaggedSections] = useState<FlaggedComplianceSection[]>([]);
  const complianceFileRef = useRef<HTMLInputElement>(null);

  const [isRejectionDialogVisible, setIsRejectionDialogVisible] = useState(false);
  const [rejectionReasonText, setRejectionReasonText] = useState("");

  const [selectedText, setSelectedText] = useState<string>('');
  const [textToCommentOn, setTextToCommentOn] = useState<string>('');
  const [isCommentDialogOpen, setIsCommentDialogOpen] = useState(false);
  const [newCommentText, setNewCommentText] = useState('');

  const [selectedKbId, setSelectedKbId] = useState<string>('');
  const [isReviewingWithKb, setIsReviewingWithKb] = useState(false);

  const form = useForm<BlogReviewFormValues>({
    resolver: zodResolver(blogReviewSchema),
    defaultValues: {
      blogTitle: '',
      primaryKeyword: 'N/A', // Set default non-empty values
      secondaryKeyword: 'N/A',
      tone: 'Informative',
      targetWordCount: 0,
    },
  });

  const { data: knowledgeBases, isLoading: knowledgeBasesLoading } = useQuery<KnowledgeBaseDocument[], Error>({
    queryKey: ['knowledgeBasesForWorkspace', blogWorkspaceId],
    queryFn: () => {
        if (!blogWorkspaceId) return [];
        return getKnowledgeBasesForWorkspace(blogWorkspaceId);
    },
    enabled: !!blogWorkspaceId && isWorkspaceView,
  });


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
            setComments(blogData.comments || []);
            setCurrentReviewStatus(blogData.reviewStatus);
            setCurrentReviewerName(blogData.reviewerName);
            setCurrentComplianceStatus(blogData.complianceStatus);
            setCurrentComplianceNotes(blogData.complianceNotes);
            setCurrentComplianceOfficerName(blogData.complianceOfficerName);
            setCurrentComplianceRejectionReason(blogData.complianceRejectionReason);
            setCurrentAuthenticityScore(blogData.authenticityScore);
            setComplianceResultSummary(blogData.complianceNotes || null); 
            setBlogAuthorId(blogData.userId);
            setBlogWorkspaceId(blogData.workspaceId);

            const initialPanelProps = {
                blogPostContent: currentContent,
                metaTitle: blogData.metaTitle || "",
                metaDescription: blogData.metaDescription || "",
                authenticityScore: blogData.authenticityScore,
                id: blogData.id,
            };

            setInitialAiPanelProps(initialPanelProps);
            
            form.reset({
              blogTitle: blogData.title,
              primaryKeyword: 'N/A', // Not available on blog doc, default needed for schema
              secondaryKeyword: 'N/A',
              tone: blogData.tone as BlogReviewFormValues['tone'] || 'Informative',
              targetWordCount: 0, // Not available on blog doc
            });


            setInitialBlogData({
              title: blogData.title,
              contentHtml: currentContent,
              metaTitle: blogData.metaTitle || "",
              metaDescription: blogData.metaDescription || "",
              authenticityScore: blogData.authenticityScore,
              reviewStatus: blogData.reviewStatus,
              reviewerName: blogData.reviewerName,
              comments: blogData.comments || [],
              complianceStatus: blogData.complianceStatus,
              complianceNotes: blogData.complianceNotes,
              complianceOfficerName: blogData.complianceOfficerName,
              complianceRejectionReason: blogData.complianceRejectionReason,
              workspaceId: blogData.workspaceId,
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
  }, [blogId, router, toast, updateWordCount, form]);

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
        allowSave = false; 
    }


    if (!allowSave) return;

    if (initialBlogData &&
        currentData.title === initialBlogData.title &&
        currentData.contentHtml === initialBlogData.contentHtml &&
        currentData.metaTitle === initialBlogData.metaTitle &&
        currentData.metaDescription === initialBlogData.metaDescription &&
        currentData.authenticityScore === initialBlogData.authenticityScore
        ) {
      return;
    }

    setIsSaving(true);
    setIsAutoSaving(true);
    setSaveStatus("saving");

    try {
      await updateBlogPostContent(blogId, currentData.title, currentData.contentHtml, currentData.metaTitle, currentData.metaDescription, currentData.authenticityScore);
      setInitialBlogData(prev => ({...prev, ...currentData}));
      setSaveStatus("saved");
      queryClient.invalidateQueries({ queryKey: ['blogPost', blogId] });
      queryClient.invalidateQueries({ queryKey: ['userBlogs', user?.uid] });
      if(currentData.workspaceId) {
        queryClient.invalidateQueries({ queryKey: ['workspaceBlogs', currentData.workspaceId] });
        queryClient.invalidateQueries({ queryKey: ['blogsForCompliancePipeline', currentData.workspaceId] });
      }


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
  }, [blogId, user, initialBlogData, queryClient, isWorkspaceView, isComplianceView, blogAuthorId, toast]);


  const debouncedSave = useCallback(debounce(performSave, 2000), [performSave]);

  useEffect(() => {
    if (!isLoading && initialBlogData && user) {
        const currentData: EditableBlogData = {
            title,
            contentHtml: editorContentHtml,
            metaTitle,
            metaDescription,
            authenticityScore: currentAuthenticityScore,
            reviewStatus: currentReviewStatus,
            reviewerName: currentReviewerName,
            comments,
            complianceStatus: currentComplianceStatus,
            complianceNotes: currentComplianceNotes,
            complianceOfficerName: currentComplianceOfficerName,
            complianceRejectionReason: currentComplianceRejectionReason,
            workspaceId: blogWorkspaceId,
        };
        if (currentData.title !== initialBlogData.title ||
            currentData.contentHtml !== initialBlogData.contentHtml ||
            currentData.metaTitle !== initialBlogData.metaTitle ||
            currentData.metaDescription !== initialBlogData.metaDescription ||
            currentData.authenticityScore !== initialBlogData.authenticityScore
            ) {
            
            if (isComplianceView && currentComplianceStatus === 'compliant') {
                // Do not autosave content if compliance status is 'compliant'
            } else {
                debouncedSave(currentData);
            }
        }
    }
  }, [title, editorContentHtml, metaTitle, metaDescription, isLoading, initialBlogData, debouncedSave, user, currentReviewStatus, currentReviewerName, comments, currentComplianceStatus, currentComplianceNotes, currentComplianceOfficerName, currentComplianceRejectionReason, isComplianceView, blogWorkspaceId, currentAuthenticityScore]);


  const handleEditorInput = () => {
    if (contentEditableRef.current) {
      const newHtml = contentEditableRef.current.innerHTML;
      setEditorContentHtml(newHtml);
      updateWordCount(newHtml);
    }
  };

  // Applies content rewritten by the AI tools panel, which renders no editor of its own here.
  const handleAiContentUpdate = useCallback((newHtml: string) => {
    setEditorContentHtml(newHtml);
    updateWordCount(newHtml);
  }, [updateWordCount]);

  const execCommand = (command: string, value?: string) => {
    if (contentEditableRef.current) {
        contentEditableRef.current.focus();
        document.execCommand(command, false, value);
        handleEditorInput();
    }
  };

  const handleManualSave = () => {
    const currentData = { title, contentHtml: editorContentHtml, metaTitle, metaDescription, authenticityScore: currentAuthenticityScore, reviewStatus: currentReviewStatus, reviewerName: currentReviewerName, comments, complianceStatus: currentComplianceStatus, complianceNotes: currentComplianceNotes, complianceOfficerName: currentComplianceOfficerName, complianceRejectionReason: currentComplianceRejectionReason, workspaceId: blogWorkspaceId };
    if (isComplianceView && currentComplianceStatus === 'compliant') {
      toast({ title: "Save Restricted", description: "Content cannot be saved when compliance status is 'compliant'.", variant: "destructive" });
      return;
    }
    performSave(currentData);
     toast({ title: "Blog Saved", description: "Your changes have been manually saved." });
  };

  const handleDownloadWord = () => {
    if (!title.trim() && !editorContentHtml.trim()) {
      toast({
        title: 'Nothing to Download',
        description: 'Add a title or blog content before downloading.',
        variant: 'destructive',
      });
      return;
    }

    downloadBlogAsWordDocument({
      title: title.trim() || 'Untitled Blog',
      metaTitle: metaTitle.trim(),
      metaDescription: metaDescription.trim(),
      contentHtml: editorContentHtml,
    });
    toast({ title: 'Download Started', description: 'Your blog is downloading as a Word document.' });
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
        if(blogWorkspaceId) {
            queryClient.invalidateQueries({ queryKey: ['workspaceBlogs', blogWorkspaceId] });
            queryClient.invalidateQueries({ queryKey: ['blogsForCompliancePipeline', blogWorkspaceId] });
        }
        router.push('/dashboard/blogs');
      } catch (error: any) {
        toast({ title: "Delete Failed", description: error.message || "Could not delete blog post.", variant: "destructive" });
      } finally {
        setIsSaving(false);
      }
    }
  };

  const { mutate: changeReviewStatus, isPending: isChangingStatus } = useMutation({
    mutationFn: async (newStatus: 'approved' | 'rejected') => {
      if (!blogId || !user?.uid || !blogWorkspaceId) {
        throw new Error("Missing information to update review status.");
      }
      const reviewerNameToStore = user.displayName || user.email || 'Anonymous Reviewer';
      return updateBlogReviewStatus(blogId, newStatus, user.uid, reviewerNameToStore, blogWorkspaceId);
    },
    onSuccess: (_, newStatus) => {
      setCurrentReviewStatus(newStatus);
      const reviewerNameToStore = user?.displayName || user?.email || 'Anonymous Reviewer';
      setCurrentReviewerName(reviewerNameToStore);

       if (newStatus === 'approved') {
          setCurrentComplianceStatus('pending');
          setCurrentComplianceNotes(null);
          setCurrentComplianceOfficerName(null);
          setCurrentComplianceRejectionReason(null);
          setComplianceResultSummary(null);
          setComplianceFlaggedSections([]);
          setInitialBlogData(prev => prev ? {...prev, reviewStatus: newStatus, reviewerName: reviewerNameToStore, complianceStatus: 'pending', complianceNotes: null, complianceOfficerName: null, complianceRejectionReason: null} : null);
      } else {
          setInitialBlogData(prev => prev ? {...prev, reviewStatus: newStatus, reviewerName: reviewerNameToStore} : null);
      }
      
      toast({ title: "Status Updated", description: `Blog has been ${newStatus}.` });
      queryClient.invalidateQueries({ queryKey: ['blogPost', blogId] });
      if (blogWorkspaceId) {
        queryClient.invalidateQueries({ queryKey: ['workspaceBlogs', blogWorkspaceId] });
        queryClient.invalidateQueries({ queryKey: ['blogsForCompliancePipeline', blogWorkspaceId] });
      }
      queryClient.invalidateQueries({ queryKey: ['userBlogs', blogAuthorId] });
    },
    onError: (error: Error) => {
      toast({ title: "Status Update Failed", description: error.message, variant: "destructive" });
    },
  });

  const handleApprove = () => changeReviewStatus('approved');
  const handleReject = () => changeReviewStatus('rejected');

  const { mutate: performComplianceStatusUpdate, isPending: isChangingComplianceStatus } = useMutation({
    mutationFn: async (params: { newStatus: 'compliant' | 'nonCompliant'; reason?: string }) => {
      if (!blogId || !user?.uid) {
        throw new Error("Missing information to update compliance status.");
      }
      const officerName = user.displayName || user.email || 'Compliance Officer';
      return updateBlogComplianceStatus(blogId, params.newStatus, user.uid, officerName, currentComplianceNotes, params.reason);
    },
    onSuccess: (data, params) => {
      setCurrentComplianceStatus(params.newStatus);
      const officerName = user?.displayName || user?.email || 'Compliance Officer';
      setCurrentComplianceOfficerName(officerName);
      if (params.newStatus === 'nonCompliant') {
        setCurrentComplianceRejectionReason(params.reason || 'No specific reason provided.');
        setCurrentReviewStatus('draft'); 
        setCurrentReviewerName(null);
      } else {
        setCurrentComplianceRejectionReason(null);
      }
      setInitialBlogData(prev => prev ? {
        ...prev,
        complianceStatus: params.newStatus,
        complianceOfficerName: officerName,
        complianceNotes: currentComplianceNotes,
        complianceRejectionReason: params.newStatus === 'nonCompliant' ? (params.reason || 'No specific reason provided.') : null,
        reviewStatus: params.newStatus === 'nonCompliant' ? 'draft' : prev.reviewStatus, 
      } : null);

      toast({ title: "Compliance Status Updated", description: `Blog has been set to ${params.newStatus}.` });
      queryClient.invalidateQueries({ queryKey: ['blogPost', blogId] });
      if (blogWorkspaceId) {
        queryClient.invalidateQueries({ queryKey: ['blogsForCompliancePipeline', blogWorkspaceId] });
        queryClient.invalidateQueries({ queryKey: ['workspaceBlogs', blogWorkspaceId] });
      }
    },
    onError: (error: Error) => {
      toast({ title: "Compliance Status Update Failed", description: error.message, variant: "destructive" });
    },
  });

  const handleSetCompliant = () => performComplianceStatusUpdate({ newStatus: 'compliant' });
  
  const handleOpenRejectionDialog = () => {
    setRejectionReasonText(""); 
    setIsRejectionDialogVisible(true);
  };

  const handleSubmitRejection = () => {
    if (!rejectionReasonText.trim()) {
      toast({ title: "Reason Required", description: "Please provide a reason for non-compliance.", variant: "destructive" });
      return;
    }
    performComplianceStatusUpdate({ newStatus: 'nonCompliant', reason: rejectionReasonText });
    setIsRejectionDialogVisible(false);
  };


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
      setCurrentComplianceRejectionReason(null); 

      const officerNameForAISave = "AI System"; 
      await updateBlogComplianceStatus(blogId, result.overallComplianceStatus, user.uid, officerNameForAISave, result.summaryOfFindings, null);


      setInitialBlogData(prev => prev ? {...prev, complianceStatus: result.overallComplianceStatus, complianceNotes: result.summaryOfFindings, complianceOfficerName: null, complianceRejectionReason: null } : null);
      queryClient.invalidateQueries({ queryKey: ['blogPost', blogId] });
      if (blogWorkspaceId) {
        queryClient.invalidateQueries({ queryKey: ['blogsForCompliancePipeline', blogWorkspaceId] });
         if (result.overallComplianceStatus === 'nonCompliant') {
            queryClient.invalidateQueries({ queryKey: ['workspaceBlogs', blogWorkspaceId] });
        }
      }

      toast({ title: "AI Compliance Check Complete", description: `AI Status: ${result.overallComplianceStatus}. Review the summary and flagged sections.`});

    } catch (error: any)
       {
      toast({ title: "AI Compliance Check Failed", description: error.message || "An error occurred during AI analysis.", variant: "destructive" });
      setComplianceResultSummary("Error during AI compliance check.");
    } finally {
      setIsCheckingCompliance(false);
    }
  };

  const handleKbReview = async () => {
    if (!selectedKbId) {
        toast({ title: "No Knowledge Base selected", variant: "destructive" });
        return;
    }
    const selectedKb = knowledgeBases?.find(kb => kb.id === selectedKbId);
    if (!selectedKb) {
        toast({ title: "Could not find selected Knowledge Base", variant: "destructive" });
        return;
    }

    setIsReviewingWithKb(true);
    toast({ title: "Starting AI Review...", description: "Comparing blog against the selected knowledge base." });

    try {
        const input: CheckBlogAgainstKnowledgeBaseInput = {
            blogHtmlContent: editorContentHtml,
            knowledgeBaseContent: selectedKb.contentHtml,
            blogTitle: title
        };
        const result: CheckBlogAgainstKnowledgeBaseOutput = await checkBlogAgainstKnowledgeBase(input);

        if (result.isCompliant) {
            toast({ title: "Review Complete", description: "No compliance issues found against the knowledge base.", variant: "default" });
        } else {
            let highlightedContent = editorContentHtml;
            result.flaggedSentences.forEach(sentence => {
                const highlight = `<span class="highlight-error">${sentence}</span>`;
                highlightedContent = highlightedContent.replaceAll(sentence, highlight);
            });
            setEditorContentHtml(highlightedContent);
            if (contentEditableRef.current) {
                contentEditableRef.current.innerHTML = highlightedContent;
            }
            toast({
                title: "Compliance Issues Found",
                description: result.summaryOfFindings,
                variant: "destructive",
                duration: 8000
            });
        }

    } catch (error: any) {
        toast({ title: "AI Review Failed", description: error.message, variant: "destructive" });
    } finally {
        setIsReviewingWithKb(false);
    }
  };

  // Commenting Logic
  useEffect(() => {
    const handleSelectionChange = () => {
      const selection = window.getSelection();
      if (contentEditableRef.current && selection && selection.anchorNode && contentEditableRef.current.contains(selection.anchorNode)) {
        setSelectedText(selection.toString().trim());
      } else {
        setSelectedText('');
      }
    };
    if (isWorkspaceView) {
        document.addEventListener('selectionchange', handleSelectionChange);
    }
    return () => {
        if (isWorkspaceView) {
            document.removeEventListener('selectionchange', handleSelectionChange);
        }
    };
  }, [isWorkspaceView]);

  const handleOpenCommentDialog = () => {
    if (selectedText) {
      setTextToCommentOn(selectedText);
      setIsCommentDialogOpen(true);
    } else {
      toast({ title: "No text selected", description: "Please select text in the editor to comment on.", variant: "destructive"});
    }
  };

  const { mutate: addComment, isPending: isAddingComment } = useMutation({
    mutationFn: (commentText: string) => {
      if (!blogId || !user?.uid || !textToCommentOn) throw new Error("Missing data to add comment.");
      return addBlogComment(blogId, user.uid, user.displayName || user.email!, textToCommentOn, commentText);
    },
    onSuccess: (newComment) => {
      setComments(prev => [...prev, newComment].sort((a,b) => b.createdAt.seconds - a.createdAt.seconds));
      toast({ title: "Comment Added" });
      setIsCommentDialogOpen(false);
      setNewCommentText('');
      setTextToCommentOn('');
      queryClient.invalidateQueries({ queryKey: ['blogPost', blogId] });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to Add Comment", description: error.message, variant: 'destructive' });
    }
  });

  const { mutate: removeComment, isPending: isDeletingComment } = useMutation({
      mutationFn: (comment: Comment) => {
          if (!blogId) throw new Error("Missing blog ID.");
          return deleteBlogComment(blogId, comment);
      },
      onSuccess: (_, deletedComment) => {
          setComments(prev => prev.filter(c => c.id !== deletedComment.id));
          toast({ title: "Comment Deleted" });
          queryClient.invalidateQueries({ queryKey: ['blogPost', blogId] });
      },
      onError: (error: Error) => {
          toast({ title: "Failed to Delete Comment", description: error.message, variant: 'destructive' });
      }
  });

  const handleAddCommentSubmit = () => {
    if (!newCommentText.trim()) {
      toast({ title: "Comment cannot be empty", variant: "destructive" });
      return;
    }
    addComment(newCommentText);
  };

  const handleDeleteComment = (comment: Comment) => {
      if (window.confirm("Are you sure you want to delete this comment?")) {
          removeComment(comment);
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
  const isStrictlyComplianceLocked = isComplianceView && currentComplianceStatus === 'compliant';
  
  const allOperationsDisabled = isSaving || isAutoSaving || isChangingStatus || isCheckingCompliance || isChangingComplianceStatus || isReviewingWithKb;
  const contentEditingDisabled = allOperationsDisabled || isContentLockedByReviewStatus || isStrictlyComplianceLocked;
  const complianceToolsDisabled = contentEditingDisabled;


  let pageTitleText = "Edit Blog Post";
  let pageDescriptionText = "Modify your saved blog content below. Changes are saved automatically.";
  if (isWorkspaceView) {
    pageTitleText = "Review Blog Post (Workspace)";
    pageDescriptionText = "Review the content and approve or reject. Select text to add comments.";
  } else if (isComplianceView) {
    pageTitleText = "Compliance Review";
    pageDescriptionText = "Review this approved blog for compliance. Upload guidelines, run AI checks, and set final status.";
  }


  return (
    <>
    <Card className="shadow-lg">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
          <div className="flex-grow">
            <CardTitle className="font-headline text-2xl">{pageTitleText}</CardTitle>
            <CardDescription>{pageDescriptionText}</CardDescription>
            <div className="mt-2 space-y-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              {currentReviewStatus && !isComplianceView && (
                <Badge variant={getStatusBadgeVariant(currentReviewStatus)} className="capitalize">
                  Workspace Status: {currentReviewStatus.replace('inReview', 'In Review')}
                </Badge>
              )}
              {typeof currentAuthenticityScore === 'number' && (
                  <Badge variant="secondary">AI Score: {currentAuthenticityScore}%</Badge>
              )}
              {isWorkspaceView && (currentReviewStatus === 'approved' || currentReviewStatus === 'rejected') && currentReviewerName && (
                <p className="text-xs text-muted-foreground w-full">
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
                    {currentComplianceStatus === 'nonCompliant' && currentComplianceRejectionReason && (
                         <div className="mt-1 p-2 text-xs bg-destructive/10 text-destructive rounded-md border border-destructive/20 flex items-start gap-1.5 w-full">
                            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
                            <span>Rejection Reason: {currentComplianceRejectionReason}</span>
                         </div>
                    )}
                 </>
              )}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
            {isWorkspaceView && user && (
              <div className="flex items-center gap-2">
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
                <div className="flex items-center gap-2 border-l-2 border-muted pl-4 ml-2">
                  <Select value={selectedKbId} onValueChange={setSelectedKbId} disabled={knowledgeBasesLoading || isReviewingWithKb}>
                      <SelectTrigger className="w-[200px]">
                          <SelectValue placeholder="Select Knowledge Base..." />
                      </SelectTrigger>
                      <SelectContent>
                          {knowledgeBasesLoading ? (
                              <SelectItem value="loading" disabled>Loading KBs...</SelectItem>
                          ) : (
                              knowledgeBases?.map(kb => (
                                  <SelectItem key={kb.id} value={kb.id}>{kb.title}</SelectItem>
                              ))
                          )}
                          {(!knowledgeBases || knowledgeBases.length === 0) && !knowledgeBasesLoading && (
                              <SelectItem value="no-kb" disabled>No knowledge bases found</SelectItem>
                          )}
                      </SelectContent>
                  </Select>
                  <Button onClick={handleKbReview} disabled={!selectedKbId || isReviewingWithKb || allOperationsDisabled}>
                      {isReviewingWithKb ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
                      Review
                  </Button>
                </div>
              </div>
            )}
             {isComplianceView && user && (
                <div className="flex flex-wrap gap-2">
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
                    onClick={handleOpenRejectionDialog}
                    disabled={allOperationsDisabled || currentComplianceStatus === 'nonCompliant'}
                    variant="destructive"
                    size="sm"
                    >
                    {isChangingComplianceStatus ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BadgeX className="mr-2 h-4 w-4" />}
                    Set as Non-Compliant
                    </Button>
                </div>
            )}
             {(!isWorkspaceView && !isComplianceView) && (
              <div className="flex flex-wrap gap-2">
                {user?.uid === blogAuthorId && <Button variant="destructive" onClick={handleDelete} disabled={allOperationsDisabled} size="sm" className="ml-auto"><Trash2 className="mr-2 h-4 w-4" />Delete</Button>}
              </div>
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
                {isWorkspaceView && (
                    <Button variant="ghost" size="icon" onClick={handleOpenCommentDialog} title="Add Comment" disabled={!selectedText || contentEditingDisabled}>
                        <MessageSquarePlus size={18} />
                    </Button>
                )}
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

        {!isWorkspaceView && !isComplianceView && (
          <FormProvider {...form}>
            <AiToolsPanel
              form={form}
              view="edit"
              initialGenerationResult={initialAiPanelProps}
              currentContentHtml={editorContentHtml}
              onContentUpdate={handleAiContentUpdate}
              blogTitle={title}
              disabled={contentEditingDisabled}
            />
          </FormProvider>
        )}
        
        {isWorkspaceView && (
          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="ai-tools">
              <AccordionTrigger>
                  <span className="text-lg font-semibold">AI Analysis Tools</span>
              </AccordionTrigger>
              <AccordionContent>
                <FormProvider {...form}>
                    <AiToolsPanel
                        form={form}
                        view="workspace_review"
                        initialGenerationResult={initialAiPanelProps}
                        key={blogId}
                        onAuthenticityScoreUpdate={setCurrentAuthenticityScore}
                        currentContentHtml={editorContentHtml}
                        onContentUpdate={handleAiContentUpdate}
                        blogTitle={title}
                        disabled={contentEditingDisabled}
                    />
                </FormProvider>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}

        {isComplianceView && (
          <>
            <Separator />
            <div className="space-y-4">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <ShieldCheckIcon className="h-5 w-5 text-primary" /> Compliance Check Tools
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
                                {section.citationVerificationNotes && (
                                  <p className="text-sm">
                                      <strong className="font-semibold">Rule Citation: </strong> 
                                      {section.citationVerificationNotes.toLowerCase().includes("confirmed") || section.citationVerificationNotes.toLowerCase().includes("verified") || section.citationVerificationNotes.toLowerCase().includes("correctly") ? (
                                          <>Confirmed ✅ <span className="text-muted-foreground">({section.citationVerificationNotes})</span></>
                                      ) : (
                                          <>Check Notes 📝 <span className="text-muted-foreground">({section.citationVerificationNotes})</span></>
                                      )}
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
      <CardFooter className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <Button onClick={handleManualSave} disabled={contentEditingDisabled}>
            {isSaving || isAutoSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : (saveStatus === "saved" ? <CheckCircle className="mr-2 h-4 w-4 text-green-500" /> : <Save className="mr-2 h-4 w-4" />)}
            {saveStatus === "saved" ? "Saved" : (isSaving || isAutoSaving ? "Saving..." : "Save Changes")}
          </Button>
          <Button variant="outline" onClick={handleDownloadWord} disabled={!title.trim() && !editorContentHtml.trim()}>
            <FileDown className="mr-2 h-4 w-4" />
            Download Word
          </Button>
        </div>
        <div className="text-sm text-muted-foreground">
          {isAutoSaving && saveStatus !== 'saved' && <Loader2 className="inline-block mr-1 h-3 w-3 animate-spin" />}
          {saveStatus === 'saved' ? "All changes saved." : (isAutoSaving ? "Autosaving..." : (contentEditingDisabled ? "Content locked or operation in progress." : "Changes will autosave."))}
        </div>
      </CardFooter>
    </Card>

    {isWorkspaceView && (
      <Card className="mt-6 shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessagesSquare className="h-5 w-5 text-primary" />
            Review Comments
          </CardTitle>
        </CardHeader>
        <CardContent>
          {comments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No comments yet. Select text in the editor to add a comment.</p>
          ) : (
            <div className="space-y-4">
              {comments.map(comment => (
                <div key={comment.id} className="p-3 border rounded-lg bg-muted/30">
                  <blockquote className="border-l-2 pl-3 italic text-muted-foreground text-sm mb-2">
                    "{comment.quote}"
                  </blockquote>
                  <p className="text-sm">{comment.text}</p>
                  <div className="text-xs text-muted-foreground mt-2 flex justify-between items-center">
                    <span>
                      <strong>{comment.authorName}</strong> - {formatDate(comment.createdAt)}
                    </span>
                    {user?.uid === comment.authorId && (
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDeleteComment(comment)} disabled={isDeletingComment}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    )}

    {isWorkspaceView && (
        <Dialog open={isCommentDialogOpen} onOpenChange={(open) => {
          setIsCommentDialogOpen(open);
          if (!open) {
            setTextToCommentOn('');
          }
        }}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Add a comment</DialogTitle>
                    <DialogDescription>Add a comment for the selected text. This will be visible to everyone in the workspace.</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-2">
                    <div>
                        <Label>Commenting on:</Label>
                        <blockquote className="mt-1 border-l-2 pl-3 text-sm italic text-muted-foreground bg-muted/50 p-2 rounded-md">
                            {textToCommentOn}
                        </blockquote>
                    </div>
                    <Textarea 
                        placeholder="Your comment..."
                        value={newCommentText}
                        onChange={(e) => setNewCommentText(e.target.value)}
                        rows={4}
                    />
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => setIsCommentDialogOpen(false)}>Cancel</Button>
                    <Button onClick={handleAddCommentSubmit} disabled={isAddingComment || !newCommentText.trim()}>
                        {isAddingComment && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Add Comment
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )}


    {isComplianceView && (
        <Dialog open={isRejectionDialogVisible} onOpenChange={setIsRejectionDialogVisible}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <MessageSquareWarning className="h-5 w-5 text-destructive" /> Provide Reason for Non-Compliance
                    </DialogTitle>
                    <DialogDescription>
                        Please explain why this blog post is being marked as non-compliant. This reason will be shared with the author.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <Label htmlFor="rejectionReason" className="sr-only">
                        Rejection Reason
                    </Label>
                    <Textarea
                        id="rejectionReason"
                        placeholder="Detailed reason for non-compliance..."
                        value={rejectionReasonText}
                        onChange={(e) => setRejectionReasonText(e.target.value)}
                        rows={5}
                        className="w-full"
                    />
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => setIsRejectionDialogVisible(false)} disabled={isChangingComplianceStatus}>
                        Cancel
                    </Button>
                    <Button onClick={handleSubmitRejection} disabled={isChangingComplianceStatus || !rejectionReasonText.trim()} className="bg-destructive hover:bg-destructive/90">
                        {isChangingComplianceStatus ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BadgeX className="mr-2 h-4 w-4" />}
                        Submit Rejection
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )}
    </>
  );
}
