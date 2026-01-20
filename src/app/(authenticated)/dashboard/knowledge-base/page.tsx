
"use client";

import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { getKnowledgeBaseForUser, type KnowledgeBaseDocument } from '@/lib/firebase/firestoreService';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, PlusCircle, BookText } from 'lucide-react';
import Link from 'next/link';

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

    const { data: knowledgeBase, isLoading } = useQuery<KnowledgeBaseDocument | null, Error>({
        queryKey: ['knowledgeBase', user?.uid],
        queryFn: () => {
            if (!user?.uid) return null;
            return getKnowledgeBaseForUser(user.uid);
        },
        enabled: !!user,
    });
    
    const editorUrl = "/dashboard/knowledge-base/edit";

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
                {knowledgeBase && (
                    <Button asChild>
                        <Link href={editorUrl}>
                            <PlusCircle className="mr-2 h-4 w-4" /> Open Editor
                        </Link>
                    </Button>
                )}
            </div>

            {!knowledgeBase ? (
                <Card className="text-center">
                    <CardHeader>
                        <CardTitle>No Knowledge Base Found</CardTitle>
                        <CardDescription>Get started by creating your knowledge base.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p className="text-muted-foreground">Store your notes, guidelines, and reference material for the AI to use.</p>
                    </CardContent>
                    <CardFooter className="justify-center">
                        <Button asChild>
                            <Link href={editorUrl}>
                                <PlusCircle className="mr-2 h-4 w-4" /> Create Knowledge Base
                            </Link>
                        </Button>
                    </CardFooter>
                </Card>
            ) : (
                <div className="grid gap-6">
                    <Card key={knowledgeBase.id} className="shadow-lg">
                        <CardHeader>
                            <CardTitle className="font-headline text-lg line-clamp-2">{knowledgeBase.title}</CardTitle>
                            <CardDescription className="text-xs">
                                Last updated: {knowledgeBase.updatedAt.toDate().toLocaleDateString()}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <p className="text-sm text-muted-foreground line-clamp-4">
                                {createSnippetFromHtml(knowledgeBase.contentHtml)}
                            </p>
                        </CardContent>
                        <CardFooter className="flex justify-end gap-2 mt-auto pt-4">
                            <Button asChild>
                                <Link href={editorUrl}>
                                    Open Editor
                                </Link>
                            </Button>
                        </CardFooter>
                    </Card>
                </div>
            )}
        </div>
    );
}
