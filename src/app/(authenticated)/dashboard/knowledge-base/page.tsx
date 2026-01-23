
"use client";

import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getKnowledgeBasesForWorkspace, deleteKnowledgeBase, type KnowledgeBaseDocument, getUserWorkspaces, type Workspace } from '@/lib/firebase/firestoreService';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, PlusCircle, BookText, Trash2, Briefcase } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { useState, useEffect } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';

const createSnippetFromHtml = (html: string | undefined, maxLength: number = 150): string => {
    if (typeof window === 'undefined' || !html) return "No content yet.";
    try {
      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = html;
      const text = tempDiv.textContent || tempDiv.innerText || "";
      if (!text.trim()) return "No content yet.";
      return text.length > maxLength ? text.substring(0, maxLength) + "..." : text;
    } catch (error) {
      return "Content preview unavailable.";
    }
  };

export default function KnowledgeBasePage() {
    const { user } = useAuth();
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>('');

    const { data: workspaces, isLoading: isLoadingWorkspaces } = useQuery<Workspace[], Error>({
        queryKey: ['userWorkspaces', user?.uid],
        queryFn: () => {
            if (!user?.uid) return [];
            return getUserWorkspaces(user.uid);
        },
        enabled: !!user,
    });

    useEffect(() => {
        if (workspaces && workspaces.length > 0 && !selectedWorkspaceId) {
            setSelectedWorkspaceId(workspaces[0].id);
        }
    }, [workspaces, selectedWorkspaceId]);

    const { data: knowledgeBases, isLoading: isLoadingKbs } = useQuery<KnowledgeBaseDocument[], Error>({
        queryKey: ['knowledgeBasesForWorkspace', selectedWorkspaceId],
        queryFn: () => {
            if (!selectedWorkspaceId) return [];
            return getKnowledgeBasesForWorkspace(selectedWorkspaceId);
        },
        enabled: !!selectedWorkspaceId,
    });

    const { mutate: performDelete, isPending: isDeleting } = useMutation({
        mutationFn: async (id: string) => {
            setDeletingId(id);
            await deleteKnowledgeBase(id);
        },
        onSuccess: () => {
            toast({ title: "Knowledge Base Deleted" });
            queryClient.invalidateQueries({ queryKey: ['knowledgeBasesForWorkspace', selectedWorkspaceId] });
        },
        onError: (error: Error) => {
            toast({ title: "Delete Failed", description: error.message, variant: "destructive" });
        },
        onSettled: () => {
            setDeletingId(null);
        }
    });

    const handleDelete = (id: string) => {
        if (window.confirm("Are you sure you want to delete this knowledge base article?")) {
            performDelete(id);
        }
    }
    
    const isLoading = isLoadingWorkspaces || (!!selectedWorkspaceId && isLoadingKbs);

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-headline font-semibold flex items-center gap-2">
                        <BookText className="h-6 w-6" />
                        Knowledge Base
                    </h1>
                    <p className="text-muted-foreground">Your workspace-specific knowledge repository for the AI.</p>
                </div>
                <div className="flex items-center gap-4 w-full sm:w-auto">
                    <div className="flex-grow w-full sm:w-64">
                         <Label htmlFor="workspace-select" className="sr-only">Select Workspace</Label>
                         {isLoadingWorkspaces ? (
                             <div className="flex items-center text-sm h-10 px-3 text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin"/></div>
                         ) : (
                            <Select
                                value={selectedWorkspaceId}
                                onValueChange={setSelectedWorkspaceId}
                                disabled={!workspaces || workspaces.length === 0}
                            >
                                <SelectTrigger id="workspace-select">
                                    <SelectValue placeholder="Select a workspace..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {workspaces?.map((ws) => (
                                        <SelectItem key={ws.id} value={ws.id}>
                                            {ws.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                         )}
                    </div>
                    <Button asChild disabled={!selectedWorkspaceId}>
                        <Link href={`/dashboard/knowledge-base/edit?workspaceId=${selectedWorkspaceId}`}>
                            <PlusCircle className="mr-2 h-4 w-4" /> Create New
                        </Link>
                    </Button>
                </div>
            </div>

            {isLoading ? (
                <div className="flex h-64 items-center justify-center">
                    <Loader2 className="h-12 w-12 animate-spin text-primary" />
                </div>
            ) : !selectedWorkspaceId ? (
                 <Card className="text-center">
                    <CardHeader>
                        <CardTitle>No Workspace Selected</CardTitle>
                        <CardDescription>Please select a workspace to view its knowledge base.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Briefcase className="h-12 w-12 mx-auto text-muted-foreground" />
                    </CardContent>
                </Card>
            ) : !knowledgeBases || knowledgeBases.length === 0 ? (
                <Card className="text-center">
                    <CardHeader>
                        <CardTitle>No Knowledge Base Found</CardTitle>
                        <CardDescription>Get started by creating your first knowledge base article for this workspace.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p className="text-muted-foreground">Store notes, guidelines, and reference material for the AI to use.</p>
                    </CardContent>
                    <CardFooter className="justify-center">
                        <Button asChild>
                            <Link href={`/dashboard/knowledge-base/edit?workspaceId=${selectedWorkspaceId}`}>
                                <PlusCircle className="mr-2 h-4 w-4" /> Create Knowledge Base
                            </Link>
                        </Button>
                    </CardFooter>
                </Card>
            ) : (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {knowledgeBases.map((kb) => (
                        <Card key={kb.id} className="shadow-lg flex flex-col">
                            <CardHeader>
                                <CardTitle className="font-headline text-lg line-clamp-2">{kb.title}</CardTitle>
                                <CardDescription className="text-xs">
                                    Last updated: {kb.updatedAt.toDate().toLocaleDateString()}
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="flex-grow">
                                <p className="text-sm text-muted-foreground line-clamp-4">
                                    {createSnippetFromHtml(kb.contentHtml)}
                                </p>
                            </CardContent>
                            <CardFooter className="flex justify-end gap-2 mt-auto pt-4">
                                <Button variant="destructive" size="sm" onClick={() => handleDelete(kb.id)} disabled={isDeleting && deletingId === kb.id}>
                                    {isDeleting && deletingId === kb.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                                    Delete
                                </Button>
                                <Button asChild>
                                    <Link href={`/dashboard/knowledge-base/edit?id=${kb.id}`}>
                                        Open Editor
                                    </Link>
                                </Button>
                            </CardFooter>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}
