
"use client";

import { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Save, Bold, Italic, Underline, List, ListOrdered, Pilcrow, Undo, Redo, BookText, ArrowLeft, Trash2 } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { getKnowledgeBaseById, saveKnowledgeBase, deleteKnowledgeBase, getUserWorkspaces, type Workspace } from '@/lib/firebase/firestoreService';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';


function KnowledgeBaseEditor() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();

  const knowledgeBaseId = searchParams.get('id') || undefined;
  const workspaceIdFromUrl = searchParams.get('workspaceId');
  const isCreatingNew = !knowledgeBaseId;

  const contentEditableRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState("");
  const [editorContentHtml, setEditorContentHtml] = useState("");
  const [wordCount, setWordCount] = useState(0);
  const [currentWorkspaceId, setCurrentWorkspaceId] = useState<string | null>(workspaceIdFromUrl);

  const { data: knowledgeBase, isLoading: isLoadingData, error: kbError } = useQuery({
    queryKey: ['knowledgeBase', knowledgeBaseId],
    queryFn: () => {
      if (isCreatingNew || !user?.uid || !knowledgeBaseId) return null;
      return getKnowledgeBaseById(knowledgeBaseId);
    },
    enabled: !!user && !isCreatingNew,
  });

  const { data: workspaces, isLoading: isLoadingWorkspaces } = useQuery({
    queryKey: ['userWorkspaces', user?.uid],
    queryFn: () => {
        if (!user?.uid) return [];
        return getUserWorkspaces(user.uid);
    },
    enabled: !!user,
  });

  const { mutate: saveContent, isPending: isSaving } = useMutation({
    mutationFn: async (data: { title: string; content: string; workspaceId: string }) => {
      if (!user?.uid) throw new Error("User not authenticated.");
      const savedId = await saveKnowledgeBase(user.uid, data.workspaceId, data.title, data.content, knowledgeBaseId);
      return savedId;
    },
    onSuccess: (savedId) => {
      toast({ title: "Knowledge Base Saved", description: "Your changes have been saved." });
      queryClient.invalidateQueries({ queryKey: ['knowledgeBasesForWorkspace', currentWorkspaceId] });
      queryClient.invalidateQueries({ queryKey: ['knowledgeBase', savedId] });
      if (isCreatingNew) {
        router.replace(`/dashboard/knowledge-base/edit?id=${savedId}`);
      }
    },
    onError: (error: Error) => {
      toast({ title: "Save Failed", description: error.message, variant: "destructive" });
    },
  });

  const { mutate: deleteContent, isPending: isDeleting } = useMutation({
    mutationFn: async () => {
        if (isCreatingNew || !knowledgeBaseId) return;
        await deleteKnowledgeBase(knowledgeBaseId);
    },
    onSuccess: () => {
        toast({ title: "Knowledge Base Deleted" });
        queryClient.invalidateQueries({ queryKey: ['knowledgeBasesForWorkspace', currentWorkspaceId] });
        router.push("/dashboard/knowledge-base");
    },
    onError: (error: Error) => {
        toast({ title: "Delete Failed", description: error.message, variant: "destructive" });
    }
  });

  useEffect(() => {
    if (!isCreatingNew && knowledgeBase) {
      setCurrentWorkspaceId(knowledgeBase.workspaceId);
    }
  }, [knowledgeBase, isCreatingNew]);

  useEffect(() => {
    if (!isLoadingData && !isCreatingNew && (kbError || !knowledgeBase)) {
        toast({title: "Error", description: "Could not load knowledge base article or you don't have access.", variant: "destructive"});
        router.push('/dashboard/knowledge-base');
    }
    if (!isLoadingData && isCreatingNew && !workspaceIdFromUrl) {
         toast({title: "Workspace Required", description: "Please select a workspace before creating a new article.", variant: "destructive"});
         router.push('/dashboard/knowledge-base');
    }
  }, [isLoadingData, isCreatingNew, knowledgeBase, kbError, workspaceIdFromUrl, router, toast]);


  const updateWordCount = useCallback((htmlContent: string) => {
    if (typeof window !== 'undefined') {
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = htmlContent;
      const text = tempDiv.textContent || tempDiv.innerText || "";
      setWordCount(text.trim().split(/\s+/).filter(Boolean).length);
    }
  }, []);

  useEffect(() => {
    if (knowledgeBase) {
        setTitle(knowledgeBase.title || "My Knowledge Base");
        const currentContent = knowledgeBase.contentHtml || "";
        if (contentEditableRef.current && contentEditableRef.current.innerHTML !== currentContent) {
            contentEditableRef.current.innerHTML = currentContent;
        }
        setEditorContentHtml(currentContent);
        updateWordCount(currentContent);
    } else if (isCreatingNew) {
        setTitle("New Knowledge Base Article");
        setEditorContentHtml("");
        if(contentEditableRef.current) contentEditableRef.current.innerHTML = "";
        updateWordCount("");
    }
  }, [knowledgeBase, isCreatingNew, updateWordCount]);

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
    if (!currentWorkspaceId) {
        toast({ title: "Workspace Missing", description: "A workspace must be associated with this article.", variant: "destructive"});
        return;
    }
    if (!title.trim()) {
        toast({ title: "Title Required", description: "Please provide a title for your knowledge base.", variant: "destructive" });
        return;
    }
    saveContent({ title, content: editorContentHtml, workspaceId: currentWorkspaceId });
  };
  
  const handleDelete = () => {
    if (!isCreatingNew && window.confirm("Are you sure you want to delete this article?")) {
        deleteContent();
    }
  }

  if (isLoadingData || isLoadingWorkspaces) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  const currentWorkspaceName = workspaces?.find(ws => ws.id === currentWorkspaceId)?.name || 'Unknown Workspace';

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
                  <CardTitle className="font-headline text-2xl">
                    {isCreatingNew ? "Create Knowledge Base Article" : "Edit Knowledge Base"}
                  </CardTitle>
                  <CardDescription>
                  For Workspace: <span className="font-semibold text-primary">{currentWorkspaceName}</span>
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
        <CardFooter className="flex justify-between">
          <Button onClick={handleManualSave} disabled={isSaving || isDeleting}>
            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save Knowledge Base
          </Button>
          {!isCreatingNew && (
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting || isSaving}>
                {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                Delete
            </Button>
          )}
        </CardFooter>
      </Card>
    </>
  );
};


export default function KnowledgeBaseEditorPage() {
  return (
    <Suspense fallback={<div className="flex h-screen items-center justify-center"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>}>
      <KnowledgeBaseEditor />
    </Suspense>
  )
}
