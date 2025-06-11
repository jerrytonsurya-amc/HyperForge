
"use client";

import { useState, useRef, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Save, Trash2, FileDown, Bold, Italic, Underline, List, ListOrdered, Pilcrow, Undo, Redo, CheckCircle } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { getBlogById, updateBlogPost, deleteBlogPost, type BlogDocument } from '@/lib/firebase/firestoreService'; // Updated imports
import { useAuth } from '@/contexts/AuthContext'; // For checking ownership or workspace edit rights

// Debounce helper function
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
}

export default function EditBlogPage() {
  const params = useParams();
  const router = useRouter();
  const blogId = params.blogId as string;
  const { toast } = useToast();
  const { user } = useAuth();

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isAutoSaving, setIsAutoSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");

  const [title, setTitle] = useState("");
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [editorContentHtml, setEditorContentHtml] = useState("");
  const [wordCount, setWordCount] = useState(0);
  
  const contentEditableRef = useRef<HTMLDivElement>(null);
  const [initialBlogData, setInitialBlogData] = useState<EditableBlogData | null>(null);

  const updateWordCount = useCallback((htmlContent: string) => {
    if (typeof window !== 'undefined') {
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = htmlContent;
      const text = tempDiv.textContent || tempDiv.innerText || "";
      setWordCount(text.trim().split(/\s+/).filter(Boolean).length);
    }
  }, []);

  // Fetch blog data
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
            if (contentEditableRef.current) {
              contentEditableRef.current.innerHTML = currentContent;
            }
            updateWordCount(currentContent);
            
            setInitialBlogData({
              title: blogData.title,
              contentHtml: currentContent,
              metaTitle: blogData.metaTitle || "",
              metaDescription: blogData.metaDescription || "",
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


  const performSave = useCallback(async (currentData: EditableBlogData) => {
    if (!blogId) return;
    if (!user) {
        toast({ title: "Authentication Error", description: "You must be logged in to save.", variant: "destructive" });
        return;
    }

    // Compare with initial data to prevent saving if nothing changed
    if (initialBlogData &&
        currentData.title === initialBlogData.title &&
        currentData.contentHtml === initialBlogData.contentHtml &&
        currentData.metaTitle === initialBlogData.metaTitle &&
        currentData.metaDescription === initialBlogData.metaDescription) {
      // console.log("No changes detected, skipping save.");
      return;
    }

    setIsSaving(true);
    setIsAutoSaving(true);
    setSaveStatus("saving");

    try {
      await updateBlogPost(blogId, currentData.title, currentData.contentHtml, currentData.metaTitle, currentData.metaDescription);
      setInitialBlogData(currentData); // Update initial data to current saved state
      setSaveStatus("saved");
      // Toast for manual save, subtle indication for auto-save
      if (!isAutoSaving) { // This check might be tricky with debouncing; consider if toast always needed
         // toast({ title: "Blog Saved", description: "Your changes have been saved." });
      }
    } catch (error: any) {
      toast({ title: "Save Failed", description: error.message || "Could not save changes.", variant: "destructive" });
      setSaveStatus("idle");
    } finally {
      setIsSaving(false);
      setIsAutoSaving(false);
      setTimeout(() => {
        if (saveStatus === "saved") setSaveStatus("idle");
      }, 2000); // Reset "Saved" status after a bit
    }
  }, [blogId, toast, user, initialBlogData, isAutoSaving, saveStatus]); // Added saveStatus to dependencies

  const debouncedSave = useCallback(debounce(performSave, 2000), [performSave]);

  useEffect(() => {
    if (!isLoading && initialBlogData) {
        const currentData = { title, contentHtml: editorContentHtml, metaTitle, metaDescription };
        if (JSON.stringify(currentData) !== JSON.stringify(initialBlogData)) {
            debouncedSave(currentData);
        }
    }
  }, [title, editorContentHtml, metaTitle, metaDescription, isLoading, initialBlogData, debouncedSave]);


  const handleEditorInput = () => {
    if (contentEditableRef.current) {
      const newHtml = contentEditableRef.current.innerHTML;
      setEditorContentHtml(newHtml); // This will trigger the autosave useEffect
      updateWordCount(newHtml);
    }
  };
  
  const execCommand = (command: string, value?: string) => {
    if (contentEditableRef.current) {
        contentEditableRef.current.focus(); // Ensure editor has focus
        document.execCommand(command, false, value);
        handleEditorInput(); // Trigger content update and autosave
    }
  };

  const handleManualSave = () => {
    const currentData = { title, contentHtml: editorContentHtml, metaTitle, metaDescription };
    performSave(currentData);
     toast({ title: "Blog Saved", description: "Your changes have been manually saved." });
  };

  const handleDelete = async () => {
    if (!blogId) return;
    if (window.confirm("Are you sure you want to delete this blog post? This action cannot be undone.")) {
      setIsSaving(true);
      try {
        await deleteBlogPost(blogId);
        toast({ title: "Blog Deleted", description: "The blog post has been deleted." });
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

  if (isLoading) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <CardTitle className="font-headline text-2xl">Edit Blog Post</CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleDownloadDoc} disabled={isSaving || isAutoSaving}><FileDown className="mr-2 h-4 w-4" />Download (.doc)</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSaving || isAutoSaving}><Trash2 className="mr-2 h-4 w-4" />Delete</Button>
          </div>
        </div>
        <CardDescription>Modify your saved blog content below. Changes are saved automatically.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
          <Label htmlFor="blogTitleEdit">Blog Title</Label>
          <Input id="blogTitleEdit" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enter blog title" />
        </div>
        <div>
          <Label htmlFor="metaTitleEdit">Meta Title</Label>
          <Input id="metaTitleEdit" value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} placeholder="Enter meta title" />
        </div>
        <div>
          <Label htmlFor="metaDescriptionEdit">Meta Description</Label>
          <Textarea id="metaDescriptionEdit" value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} placeholder="Enter meta description" rows={3} />
        </div>
        
        <div>
          <Label>Blog Content (Word Count: {wordCount})</Label>
          <div className="mt-1 border rounded-md shadow-sm">
            <div className="flex items-center gap-1 p-2 border-b bg-muted rounded-t-md overflow-x-auto">
                <Button variant="ghost" size="icon" onClick={() => execCommand('bold')} title="Bold"><Bold size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('italic')} title="Italic"><Italic size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('underline')} title="Underline"><Underline size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'H1')} title="Heading 1">H1</Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'H2')} title="Heading 2">H2</Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'H3')} title="Heading 3">H3</Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('insertUnorderedList')} title="Unordered List"><List size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('insertOrderedList')} title="Ordered List"><ListOrdered size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'p')} title="Paragraph"><Pilcrow size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('undo')} title="Undo"><Undo size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('redo')} title="Redo"><Redo size={18}/></Button>
            </div>
            <ScrollArea className="h-[400px]">
              <div
                ref={contentEditableRef}
                contentEditable
                onInput={handleEditorInput}
                // dangerouslySetInnerHTML={{ __html: editorContentHtml }} // Managed via ref now for direct manipulation sync
                className="prose prose-sm dark:prose-invert max-w-none p-4 focus:outline-none min-h-[200px]"
              />
            </ScrollArea>
          </div>
        </div>
      </CardContent>
      <CardFooter className="flex items-center justify-between">
        <Button onClick={handleManualSave} disabled={isSaving || isAutoSaving || saveStatus === 'saved'}>
          {isSaving || isAutoSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : (saveStatus === "saved" ? <CheckCircle className="mr-2 h-4 w-4 text-green-500" /> : <Save className="mr-2 h-4 w-4" />)}
          {saveStatus === "saved" ? "Saved" : (isSaving || isAutoSaving ? "Saving..." : "Save Changes")}
        </Button>
        <div className="text-sm text-muted-foreground">
          {isAutoSaving && saveStatus !== 'saved' && <Loader2 className="inline-block mr-1 h-3 w-3 animate-spin" />}
          {saveStatus === 'saved' ? "All changes saved." : (isAutoSaving ? "Autosaving..." : "Changes will autosave.")}
        </div>
      </CardFooter>
    </Card>
  );
}

        