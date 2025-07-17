
'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useAuth, ROLES } from '@/contexts/AuthContext';
import { saveBlogPost } from '@/lib/firebase/firestoreService';
import { generateBlogFromPrompt, type GenerateBlogFromPromptInput, type GenerateBlogFromPromptOutput } from '@/ai/flows/generate-blog-from-prompt-flow';
import React, { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Loader2, Wand2,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { AiToolsPanel } from '@/components/dashboard/blogs/AiToolsPanel';

const blogGenerationSchema = z.object({
  generationPrompt: z.string().min(10, { message: "Prompt must be at least 10 characters." }),
  blogTitle: z.string().optional(),
  primaryKeyword: z.string().optional(),
  secondaryKeyword: z.string().optional(),
  tone: z.enum(['Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Storytelling', 'Academic', 'Empathetic']).optional(),
  targetWordCount: z.coerce.number().optional(),
  referenceUrls: z.string().optional(),
  blogStructure: z.string().optional(),
});


type BlogGenerationFormValues = z.infer<typeof blogGenerationSchema>;

export default function PromptBlogWriterPage() {
  const { toast } = useToast();
  const { user: currentUser, userRole, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationResult, setGenerationResult] = useState<(GenerateBlogFromPromptOutput & { blogPostContent: string; blogTitle: string; }) | null>(null);

  const form = useForm<BlogGenerationFormValues>({
    resolver: zodResolver(blogGenerationSchema),
    defaultValues: {
      generationPrompt: '',
    },
  });

  useEffect(() => {
    if (!authLoading && userRole && userRole !== ROLES.ADMIN && userRole !== ROLES.WRITER) {
      router.replace(userRole === ROLES.COMPLIANCE ? '/dashboard/compliance' : (userRole === ROLES.REVIEWER ? '/dashboard/workspaces' : '/dashboard'));
    }
  }, [userRole, authLoading, router]);

  const handleGenerate = async (values: BlogGenerationFormValues) => {
    setIsGenerating(true);
    setGenerationResult(null);

    try {
      const inputForAI: GenerateBlogFromPromptInput = {
        prompt: values.generationPrompt,
      };
      const result = await generateBlogFromPrompt(inputForAI);

      setGenerationResult(result);
      toast({ title: 'Blog Post Generated!', description: 'Your content and meta tags are ready for review.' });

      if (currentUser && currentUser.uid) {
        try {
          const writerName = currentUser?.displayName || currentUser?.email || 'Anonymous';
          await saveBlogPost(
            currentUser.uid,
            result.blogTitle,
            result.blogPostContent,
            result.metaTitle,
            result.metaDescription,
            writerName,
            undefined // Tone is inferred by AI
          );
          toast({ title: 'Blog Saved!', description: 'The generated blog has been automatically saved to "My Blogs".' });
          queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser.uid] });
        } catch (saveError: any) {
          toast({ title: 'Auto-Save Failed', description: saveError.message || 'Could not automatically save the generated blog.', variant: 'destructive' });
        }
      } else {
        toast({ title: 'Auto-Save Skipped', description: 'You must be logged in to save content.', variant: 'destructive' });
      }

    } catch (error: any) {
      toast({ title: 'Generation Failed', description: error.message || 'Could not generate blog post.', variant: 'destructive' });
    } finally {
      setIsGenerating(false);
    }
  };


  if (authLoading) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (!userRole) {
    return (
      <Card className="max-w-lg mx-auto mt-10">
          <CardHeader>
              <CardTitle>Workspace Access Required</CardTitle>
              <CardDescription>
                You must be a member of a workspace to use the blog generator.
              </CardDescription>
          </CardHeader>
          <CardContent>
              <p className="text-sm text-muted-foreground">
                  Please use an invitation link to join a workspace. If you don't have one, please contact your administrator.
              </p>
          </CardContent>
      </Card>
    );
  }

  if (userRole !== ROLES.ADMIN && userRole !== ROLES.WRITER) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  const allOperationsDisabled = isGenerating;

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
      <Card className="lg:col-span-1 shadow-lg rounded-xl">
        <CardHeader>
          <CardTitle className="text-2xl flex items-center gap-2"><Wand2 className="h-6 w-6 text-primary" /> Prompt Blog Writer</CardTitle>
          <CardDescription>Describe the blog post you want to generate.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleGenerate)} className="space-y-6">
              <div className="space-y-6">
                <FormField
                    control={form.control}
                    name="generationPrompt"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Your Prompt</FormLabel>
                        <FormControl>
                            <Textarea
                                placeholder="e.g., Write a blog post about the benefits of using AI for content marketing, targeting small business owners. Include a section on potential pitfalls."
                                rows={10}
                                {...field}
                                value={field.value ?? ''}
                            />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                />
              </div>

              <Button type="submit" className="w-full bg-primary hover:bg-primary/90" disabled={allOperationsDisabled}>
                  {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                  Generate Blog
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      <div className="lg:col-span-2">
         <AiToolsPanel
            form={form}
            view="generator"
            initialGenerationResult={generationResult}
         />
      </div>
    </div>
  );
}
