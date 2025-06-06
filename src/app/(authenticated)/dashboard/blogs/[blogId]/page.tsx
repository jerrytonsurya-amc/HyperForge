"use client";

import { useState, useRef, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Save, Trash2, FileDown, Bold, Italic, Underline, List, ListOrdered, Pilcrow, Undo, Redo } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

// Mock data for a single blog post - replace with Firestore fetching
const mockBlogData = {
  id: "1",
  title: "My First AI Blog Post",
  contentHtml: "<h1>My First AI Blog Post</h1><p>This is the content of my first AI generated blog post. It's <strong>exciting</strong>!</p><ul><li>Point 1</li><li>Point 2</li></ul>",
  metaTitle: "AI Blog Post Meta Title",
  metaDescription: "A compelling meta description for the AI blog post.",
  createdAt: new Date(),
  updatedAt: new Date(),
};

export default function EditBlogPage() {
  const params = useParams();
  const router = useRouter();
  const blogId = params.blogId as string;
  const { toast } = useToast();

  const [isLoading, setIsLoading] = useState(true); // Start true for fetching
  const [isSaving, setIsSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [wordCount, setWordCount] = useState(0);
  const contentEditableRef = useRef<HTMLDivElement>(null);

  // Simulate fetching blog data
  useEffect(() => {
    setIsLoading(true);
    // In a real app, fetch from Firestore using blogId
    setTimeout(() => {
      if (blogId === mockBlogData.id) { // Simulate finding the blog
        setTitle(mockBlogData.title);
        setMetaTitle(mockBlogData.metaTitle);
        setMetaDescription(mockBlogData.metaDescription);
        if (contentEditableRef.current) {
          contentEditableRef.current.innerHTML = mockBlogData.contentHtml;
          handleContentChange(); // Update word count
        }
      } else {
        toast({ title: "Error", description: "Blog post not found.", variant: "destructive" });
        router.push('/dashboard/blogs');
      }
      setIsLoading(false);
    }, 1000);
  }, [blogId, router, toast]);

  const handleContentChange = () => {
    if (contentEditableRef.current) {
      const text = contentEditableRef.current.innerText || "";
      setWordCount(text.trim().split(/\s+/).filter(Boolean).length);
    }
  };
  
  const execCommand = (command: string, value?: string) => {
    document.execCommand(command, false, value);
    handleContentChange();
    contentEditableRef.current?.focus();
  };

  const handleSave = async () => {
    setIsSaving(true);
    const currentContentHtml = contentEditableRef.current?.innerHTML || "";
    // In a real app, save to Firestore: title, currentContentHtml, metaTitle, metaDescription
    console.log("Saving blog:", { blogId, title, contentHtml: currentContentHtml, metaTitle, metaDescription });
    setTimeout(() => { // Simulate API call
      toast({ title: "Blog Saved", description: "Your changes have been saved successfully." });
      setIsSaving(false);
    }, 1500);
  };

  const handleDelete = async () => {
    if (window.confirm("Are you sure you want to delete this blog post? This action cannot be undone.")) {
      setIsSaving(true); // Use isSaving to disable buttons during delete
      // In a real app, delete from Firestore
      console.log("Deleting blog:", blogId);
      setTimeout(() => { // Simulate API call
        toast({ title: "Blog Deleted", description: "The blog post has been deleted." });
        router.push('/dashboard/blogs');
        setIsSaving(false);
      }, 1500);
    }
  };
  
  const handleDownloadDoc = () => {
    // Basic .txt download for now. Real .doc would require a library.
    const content = `Title: ${title}\n\nMeta Title: ${metaTitle}\nMeta Description: ${metaDescription}\n\nContent:\n${contentEditableRef.current?.innerText}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${title.replace(/\s+/g, '_')}.txt`; // Simple text file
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
            <Button variant="outline" onClick={handleDownloadDoc} disabled={isSaving}><FileDown className="mr-2 h-4 w-4" />Download (.doc)</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSaving}><Trash2 className="mr-2 h-4 w-4" />Delete</Button>
          </div>
        </div>
        <CardDescription>Modify your saved blog content below.</CardDescription>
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
                onInput={handleContentChange}
                className="prose prose-sm dark:prose-invert max-w-none p-4 focus:outline-none min-h-[200px]"
              />
            </ScrollArea>
          </div>
        </div>
      </CardContent>
      <CardFooter>
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Save Changes
        </Button>
      </CardFooter>
    </Card>
  );
}
