
"use client";

import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getKnowledgeBasesForUser, deleteKnowledgeBase, type KnowledgeBaseDocument } from '@/lib/firebase/firestoreService';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, PlusCircle, BookText, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { useState } from 'react';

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

    const { data: knowledgeBases, isLoading } = useQuery<KnowledgeBaseDocument[], Error>({
        queryKey: ['knowledgeBases', user?.uid],
        queryFn: () => {
            if (!user?.uid) return [];
            return getKnowledgeBasesForUser(user.uid);
        },
        enabled: !!user,
    });

    const { mutate: performDelete, isPending: isDeleting } = useMutation({
        mutationFn: async (id: string) => {
            setDeletingId(id);
            await deleteKnowledgeBase(id);
        },
        onSuccess: () => {
            toast({ title: "Knowledge Base Deleted" });
            queryClient.invalidateQueries({ queryKey: ['knowledgeBases', user?.uid] });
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
    
    if (isLoading) {
        return (
            <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-headline font-semibold flex items-center gap-2">
                        <BookText className="h-6 w-6" />
                        Knowledge Base
                    </h1>
                    <p className="text-muted-foreground">Your personal knowledge repository for the AI.</p>
                </div>
                <Button asChild>
                    <Link href="/dashboard/knowledge-base/edit">
                        <PlusCircle className="mr-2 h-4 w-4" /> Create New
                    </Link>
                </Button>
            </div>

            {!knowledgeBases || knowledgeBases.length === 0 ? (
                <Card className="text-center">
                    <CardHeader>
                        <CardTitle>No Knowledge Base Found</CardTitle>
                        <CardDescription>Get started by creating your first knowledge base article.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p className="text-muted-foreground">Store your notes, guidelines, and reference material for the AI to use.</p>
                    </CardContent>
                    <CardFooter className="justify-center">
                        <Button asChild>
                            <Link href="/dashboard/knowledge-base/edit">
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
