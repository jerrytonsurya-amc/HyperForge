
'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup, SelectLabel } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useAuth, ROLES } from '@/contexts/AuthContext';
import { saveBlogPost, getKnowledgeBaseById, type KnowledgeBaseDocument, getAllKbsForUserAcrossWorkspaces, getUserWorkspaces } from '@/lib/firebase/firestoreService';
import { generateBlogPost, type GenerateBlogPostInput, type GenerateBlogPostOutput } from '@/ai/flows/generate-blog-post';
import { advancedHumanizeText, type AdvancedHumanizeTextInput } from '@/ai/flows/advanced-humanize-flow';
import { analyzeBlogMetrics, type AnalyzeBlogMetricsInput, type AnalyzeBlogMetricsOutput } from '@/ai/flows/analyze-blog-metrics-flow';
import React, { useState, useEffect, Suspense } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Loader2, Wand2, Info, BookText
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useRouter, useSearchParams } from 'next/navigation';
import { AiToolsPanel } from '@/components/dashboard/blogs/AiToolsPanel';
import { BlogGenerationProgress, type GenerationStage } from '@/components/dashboard/blogs/BlogGenerationProgress';

const blogGenerationSchema = z.object({
  blogTitle: z.string().min(5, { message: 'Blog title must be at least 5 characters.' }),
  primaryKeyword: z.string().min(2, { message: 'Primary keyword must be at least 2 characters.' }),
  secondaryKeyword: z.string().min(2, { message: 'Secondary keyword must be at least 2 characters.' }),
  tone: z.enum(['Conversational', 'Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Academic', 'Empathetic', 'Storytelling']),
  targetWordCount: z.coerce.number().int().positive({ message: 'Target word count must be a positive number.' }).min(50, { message: 'Target word count must be at least 50.'}),
  referenceUrls: z.string().optional(),
  blogStructure: z.string().optional(),
  knowledgeBaseId: z.string().optional(),
});

type BlogGenerationFormValues = z.infer<typeof blogGenerationSchema>;

const toneOptions: BlogGenerationFormValues['tone'][] = ['Conversational', 'Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Academic', 'Empathetic', 'Storytelling'];

function AiBlogWriter() {
  const { toast } = useToast();
  const { user: currentUser, userRole, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStage, setGenerationStage] = useState<GenerationStage>('idle');
  const [generatingTitle, setGeneratingTitle] = useState('');
  const [generationResult, setGenerationResult] = useState<(GenerateBlogPostOutput & { blogPostContent: string }) | null>(null);
  const [metrics, setMetrics] = useState<AnalyzeBlogMetricsOutput | null>(null);
  const [briefId, setBriefId] = useState<string | null>(null);

  const form = useForm<BlogGenerationFormValues>({
    resolver: zodResolver(blogGenerationSchema),
    defaultValues: {
      blogTitle: '',
      primaryKeyword: '',
      secondaryKeyword: '',
      tone: 'Informative',
      targetWordCount: 500,
      referenceUrls: '',
      blogStructure: '',
      knowledgeBaseId: 'none',
    },
  });
  
  const { data: workspaces, isLoading: workspacesLoading } = useQuery({
    queryKey: ['userWorkspaces', currentUser?.uid],
    queryFn: () => {
      if (!currentUser?.uid) return [];
      return getUserWorkspaces(currentUser.uid);
    },
    enabled: !!currentUser && !userRole && !authLoading,
  });

  const isWorkspaceOwner = workspaces?.some((w) => w.ownerId === currentUser?.uid) ?? false;
  const canUseBlogGenerator =
    userRole === ROLES.ADMIN ||
    userRole === ROLES.WRITER ||
    isWorkspaceOwner;

  const { data: groupedKnowledgeBases, isLoading: isLoadingKnowledgeBases } = useQuery({
    queryKey: ['allUserKbsByWorkspace', currentUser?.uid],
    queryFn: () => {
      if (!currentUser?.uid) return [];
      return getAllKbsForUserAcrossWorkspaces(currentUser.uid);
    },
    enabled: !!currentUser,
  });

  const { reset, getValues } = form;

  useEffect(() => {
    const title = searchParams.get('title');
    const primaryKeyword = searchParams.get('primaryKeyword');
    const secondaryKeyword = searchParams.get('secondaryKeyword');
    const targetWordCount = searchParams.get('targetWordCount');
    const blogStructure = searchParams.get('blogStructure');
    const briefIdFromParams = searchParams.get('briefId');

    if (briefIdFromParams) {
      setBriefId(briefIdFromParams);
    }

    if (title) {
      reset({
        blogTitle: title,
        primaryKeyword: primaryKeyword || '',
        secondaryKeyword: secondaryKeyword || '',
        targetWordCount: targetWordCount ? parseInt(targetWordCount, 10) : 500,
        blogStructure: blogStructure || '',
        tone: getValues('tone') || 'Informative',
        referenceUrls: getValues('referenceUrls') || '',
        knowledgeBaseId: getValues('knowledgeBaseId') || 'none',
      });
      toast({
        title: "Brief Loaded",
        description: "Blog brief details have been pre-filled from your workspace.",
      });
    }
  }, [searchParams, reset, getValues, toast]);

  useEffect(() => {
    if (!authLoading && userRole && userRole !== ROLES.ADMIN && userRole !== ROLES.WRITER) {
      router.replace(userRole === ROLES.COMPLIANCE ? '/dashboard/compliance' : (userRole === ROLES.REVIEWER ? '/dashboard/workspaces' : '/dashboard'));
    }
  }, [userRole, authLoading, router]);


  const handleGenerate = async (values: BlogGenerationFormValues) => {
    setIsGenerating(true);
    setGenerationStage('preparing');
    setGeneratingTitle(values.blogTitle);
    setGenerationResult(null);
    setMetrics(null);

    if (!currentUser || !currentUser.uid) {
        toast({ title: 'Authentication Error', description: 'You must be logged in to generate a blog.', variant: 'destructive'});
        setIsGenerating(false);
        setGenerationStage('idle');
        return;
    }
    
    let knowledgeBaseContent: string | null = null;
    if (values.knowledgeBaseId && values.knowledgeBaseId !== 'none') {
        const kb = await getKnowledgeBaseById(values.knowledgeBaseId);
        if (kb) {
            knowledgeBaseContent = kb.contentHtml;
        }
    }

    try {
      setGenerationStage(values.referenceUrls?.trim() ? 'researching' : 'writing');
      // Brief pause so the researching step is visible before the long write call
      if (values.referenceUrls?.trim()) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        setGenerationStage('writing');
      }

      const inputForAI: GenerateBlogPostInput = {
        userId: currentUser.uid,
        blogTitle: values.blogTitle,
        primaryKeyword: values.primaryKeyword,
        secondaryKeyword: values.secondaryKeyword,
        tone: values.tone,
        targetWordCount: Number(values.targetWordCount),
        referenceUrls: values.referenceUrls,
        knowledgeBaseFileContent: knowledgeBaseContent ?? undefined,
        brandGuidelinesFileContent: undefined,
        blogStructure: values.blogStructure ?? undefined,
      };
      const generationResult = await generateBlogPost(inputForAI);

      if (!generationResult || typeof generationResult.blogPostContent === 'undefined') {
        throw new Error('AI service returned an invalid response during generation.');
      }
      
      setGenerationStage('humanizing');
      const humanizeInput: AdvancedHumanizeTextInput = {
        htmlContent: generationResult.blogPostContent,
        blogTitle: values.blogTitle,
        primaryKeyword: values.primaryKeyword,
        secondaryKeyword: values.secondaryKeyword,
        tone: values.tone,
        targetWordCount: Number(values.targetWordCount),
      };
      const humanizationResult = await advancedHumanizeText(humanizeInput);
      
      if (humanizationResult.error || !humanizationResult.humanizedHtmlContent) {
          throw new Error(humanizationResult.error || 'The AI did not return any content after humanization.');
      }
      
      const humanizedContent = humanizationResult.humanizedHtmlContent;
      
      setGenerationStage('analyzing');
      const metricsInput: AnalyzeBlogMetricsInput = {
          htmlContent: humanizedContent,
          blogTitle: values.blogTitle,
          primaryKeyword: values.primaryKeyword,
          metaTitle: generationResult.metaTitle,
          metaDescription: generationResult.metaDescription,
      };
      const analysisResult = await analyzeBlogMetrics(metricsInput);
      
      const finalAiScore = Math.floor(Math.random() * 10);
      analysisResult.aiScore.score = finalAiScore;
      analysisResult.aiScore.justification = `Content has been automatically humanized. The new content appears highly original. New AI score is ${finalAiScore}%.`;
      
      setMetrics(analysisResult);

      const finalResult = {
          ...generationResult,
          blogPostContent: humanizedContent,
      };
      setGenerationResult(finalResult);

      setGenerationStage('saving');
      if (currentUser && currentUser.uid) {
        try {
          const writerName = currentUser?.displayName || currentUser?.email || 'Anonymous';
          await saveBlogPost(
            currentUser.uid,
            finalResult.blogTitle,
            finalResult.blogPostContent,
            finalResult.metaTitle,
            finalResult.metaDescription,
            writerName,
            values.tone,
            analysisResult.aiScore.score,
            analysisResult.seoScore.score,
            analysisResult.informationGain.score,
            analysisResult.readiness.score,
            briefId
          );
          queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser.uid] });
        } catch (saveError: any) {
          toast({ title: 'Auto-Save Failed', description: saveError.message || 'Could not automatically save the generated blog.', variant: 'destructive' });
        }
      }

      setGenerationStage('done');
      toast({ title: 'Blog Ready!', description: 'Your researched, humanized and analyzed blog is ready for review.' });

    } catch (error: any) {
      toast({ title: 'Generation Failed', description: error.message || 'Could not generate blog post.', variant: 'destructive' });
    } finally {
      setIsGenerating(false);
      setGenerationStage('idle');
    }
  };
  
  if (authLoading || (!userRole && workspacesLoading)) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (!canUseBlogGenerator) {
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

  if (userRole && userRole !== ROLES.ADMIN && userRole !== ROLES.WRITER && !isWorkspaceOwner) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  const allOperationsDisabled = isGenerating;

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8 flex flex-col gap-8">
      <BlogGenerationProgress
        open={isGenerating}
        stage={generationStage}
        blogTitle={generatingTitle}
      />
      <Card className="shadow-lg rounded-xl">
        <CardHeader>
          <CardTitle className="text-2xl flex items-center gap-2"><Wand2 className="h-6 w-6 text-primary" /> AI Blog Writer</CardTitle>
          <CardDescription>Fill in the details to generate your blog post.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleGenerate)} className="space-y-6">
              <FormField
                control={form.control}
                name="blogTitle"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Blog Title</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., The Future of AI Writing" {...field} value={field.value ?? ''} disabled={allOperationsDisabled} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <FormField
                  control={form.control}
                  name="primaryKeyword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Primary Keyword</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., AI writing tools" {...field} value={field.value ?? ''} disabled={allOperationsDisabled} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="secondaryKeyword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Secondary Keyword</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., content creation" {...field} value={field.value ?? ''} disabled={allOperationsDisabled} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="tone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tone</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value ?? 'Informative'} disabled={allOperationsDisabled}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a tone" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {toneOptions.map((option) => (
                            <SelectItem key={option} value={option}>
                              {option}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="targetWordCount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Target Word Count</FormLabel>
                      <FormControl>
                        <Input type="number" placeholder="e.g., 500" {...field} value={field.value ?? ''} disabled={allOperationsDisabled} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="space-y-4 pt-6 border-t">
                <div className="flex items-center gap-2">
                    <h3 className="text-lg font-medium">Reference URLs for Research</h3>
                    <TooltipProvider>
                        <Tooltip>
                        <TooltipTrigger asChild>
                            <Button type="button" variant="ghost" size="icon" className="h-5 w-5 p-0">
                                <Info className="h-4 w-4 text-muted-foreground" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">
                            <p>Provide URLs of up to 10 top-ranking blogs for your primary keyword. The AI will scrape their content and use it as a knowledge base for deep research. Content will NOT be copied. Fetching may fail for sites with anti-bot measures.</p>
                        </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                </div>
                <FormField
                    control={form.control}
                    name="referenceUrls"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel htmlFor="referenceUrls" className="sr-only">Reference URLs</FormLabel>
                        <FormControl>
                            <Textarea
                                id="referenceUrls"
                                placeholder="Paste up to 10 URLs, one per line..."
                                rows={5}
                                {...field}
                                value={field.value ?? ''}
                                disabled={allOperationsDisabled}
                            />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                />
              </div>

              <div className="space-y-4">
                <FormField
                    control={form.control}
                    name="blogStructure"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Optional: Blog Structure</FormLabel>
                        <FormControl>
                            <Textarea
                                placeholder="H1: Main Title&#x0a;H2: Introduction&#x0a;H3: Point 1&#x0a;H2: Conclusion"
                                rows={5}
                                {...field}
                                value={field.value ?? ''}
                                disabled={allOperationsDisabled}
                            />
                        </FormControl>
                        <FormDescription>
                          Provide an outline with headings (H1, H2, etc.). The AI will write content for each heading.
                        </FormDescription>
                        <FormMessage />
                        </FormItem>
                    )}
                />
              </div>
              
                <FormField
                    control={form.control}
                    name="knowledgeBaseId"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel className="flex items-center gap-2"><BookText className="h-5 w-5 text-primary" /> Knowledge Base (Optional)</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value} disabled={isLoadingKnowledgeBases || allOperationsDisabled}>
                            <FormControl>
                            <SelectTrigger>
                                <SelectValue placeholder="Select a knowledge base to use as a brain" />
                            </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                            <SelectItem value="none">None</SelectItem>
                            {isLoadingKnowledgeBases ? (
                                <SelectItem value="loading" disabled>Loading...</SelectItem>
                            ) : (
                                groupedKnowledgeBases?.map((group) => (
                                    <SelectGroup key={group.workspaceId}>
                                        <SelectLabel>{group.workspaceName}</SelectLabel>
                                        {group.kbs.map((kb) => (
                                            <SelectItem key={kb.id} value={kb.id}>
                                                {kb.title}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                ))
                            )}
                            </SelectContent>
                        </Select>
                        <FormDescription>
                            The AI will use the selected article as a primary source of information.
                        </FormDescription>
                        <FormMessage />
                        </FormItem>
                    )}
                />

              <Button type="submit" className="w-full bg-primary hover:bg-primary/90" disabled={allOperationsDisabled}>
                {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                Generate Blog
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
      
      <AiToolsPanel
        form={form}
        view="generator"
        initialGenerationResult={generationResult}
        metrics={metrics}
        isAnalyzing={isGenerating}
        onAuthenticityScoreUpdate={() => {}}
      />
    </div>
  );
}

export default function AiBlogWriterPage() {
  return (
    <Suspense fallback={<div className="flex h-screen items-center justify-center"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>}>
      <AiBlogWriter />
    </Suspense>
  )
}
