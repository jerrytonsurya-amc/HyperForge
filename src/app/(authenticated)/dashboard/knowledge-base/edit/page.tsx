
"use client";

import { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Save, Bold, Italic, Underline, List, ListOrdered, Pilcrow, Undo, Redo, BookText, ArrowLeft } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { getKnowledgeBaseForUser, saveKnowledgeBaseForUser } from '@/lib/firebase/firestoreService';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';

const KnowledgeBaseEditorPage = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const contentEditableRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState("My Knowledge Base");
  const [editorContentHtml, setEditorContentHtml] = useState("");
  const [wordCount, setWordCount] = useState(0);

  const { data: knowledgeBase, isLoading: isLoadingData } = useQuery({
    queryKey: ['knowledgeBase', user?.uid],
    queryFn: () => {
      if (!user?.uid) return null;
      return getKnowledgeBaseForUser(user.uid);
    },
    enabled: !!user,
  });

  const { mutate: saveContent, isPending: isSaving } = useMutation({
    mutationFn: async (data: { title: string; content: string }) => {
      if (!user?.uid) throw new Error("User not authenticated.");
      await saveKnowledgeBaseForUser(user.uid, data.title, data.content);
    },
    onSuccess: () => {
      toast({ title: "Knowledge Base Saved", description: "Your changes have been saved." });
      queryClient.invalidateQueries({ queryKey: ['knowledgeBase', user?.uid] });
    },
    onError: (error: Error) => {
      toast({ title: "Save Failed", description: error.message, variant: "destructive" });
    },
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
    if (knowledgeBase && contentEditableRef.current) {
        setTitle(knowledgeBase.title || "My Knowledge Base");
        const currentContent = knowledgeBase.contentHtml || "";
        if (contentEditableRef.current.innerHTML !== currentContent) {
            contentEditableRef.current.innerHTML = currentContent;
        }
        setEditorContentHtml(currentContent);
        updateWordCount(currentContent);
    }
  }, [knowledgeBase, updateWordCount]);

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
    if (!title.trim()) {
        toast({
            title: "Title Required",
            description: "Please provide a title for your knowledge base.",
            variant: "destructive"
        });
        return;
    }
    saveContent({ title, content: editorContentHtml });
  };
  
  if (isLoadingData) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      <Button variant="outline" size="sm" asChild className="mb-4">
          <Link href="/dashboard/knowledge-base">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Knowledge Base
          </Link>
      </Button>
      <Card className="shadow-lg">
        <CardHeader>
          <div className="flex items-start gap-2">
            <BookText className="h-8 w-8 text-primary mt-1" />
            <div>
                  <CardTitle className="font-headline text-2xl">Knowledge Base Editor</CardTitle>
                  <CardDescription>
                  Add or edit the content for your personal knowledge base. This information can be used by the AI to generate better content.
                  </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="kbTitle">Title</Label>
            <Input id="kbTitle" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., My SEO Guidelines" />
          </div>
          <div>
            <Label>Content Editor (Word Count: {wordCount})</Label>
            <div className="mt-1 border rounded-md shadow-sm">
              <div className="flex items-center gap-1 p-2 border-b bg-muted rounded-t-md overflow-x-auto">
                <Button variant="ghost" size="icon" onClick={() => execCommand('bold')} title="Bold"><Bold size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('italic')} title="Italic"><Italic size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('underline')} title="Underline"><Underline size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('insertUnorderedList')} title="Unordered List"><List size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('insertOrderedList')} title="Ordered List"><ListOrdered size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'p')} title="Paragraph"><Pilcrow size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('undo')} title="Undo"><Undo size={18}/></Button>
                <Button variant="ghost" size="icon" onClick={() => execCommand('redo')} title="Redo"><Redo size={18}/></Button>
              </div>
              <ScrollArea className="h-[500px]">
                <div
                  ref={contentEditableRef}
                  contentEditable={true}
                  onInput={handleEditorInput}
                  className="prose prose-sm dark:prose-invert max-w-none p-4 focus:outline-none min-h-[200px]"
                  suppressContentEditableWarning={true}
                />
              </ScrollArea>
            </div>
          </div>
        </CardContent>
        <CardFooter>
          <Button onClick={handleManualSave} disabled={isSaving}>
            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save Knowledge Base
          </Button>
        </CardFooter>
      </Card>
    </>
  );
};

export default KnowledgeBaseEditorPage;
