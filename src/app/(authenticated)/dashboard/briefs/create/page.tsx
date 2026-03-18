'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, FormProvider } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useAuth, ROLES } from '@/contexts/AuthContext';
import { createBlogBrief, getUserWorkspaces, type Workspace } from '@/lib/firebase/firestoreService';
import { generateContentBrief, type GenerateContentBriefOutput } from '@/ai/flows/generate-content-brief-flow';
import { generateTopicIdeas } from '@/ai/flows/generate-topic-ideas-flow';
import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, Wand2, Info, ClipboardList, Save, Brain, MessageSquare, ChevronRight, Calendar as CalendarIcon, Edit } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useRouter, useSearchParams } from 'next/navigation';
import { format } from "date-fns"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

const briefGenerationSchema = z.object({
  topic: z.string().min(5, { message: 'Topic must be at least 5 characters.' }),
  primaryKeywords: z.string().min(2, { message: 'Please provide at least one primary keyword.' }),
  targetAudience: z.string().min(10, { message: 'Please describe the target audience.' }),
  contentLength: z.coerce.number().int().positive().min(100).optional(),
  tone: z.string().optional(),
  purpose: z.string().optional(),
  competitorUrls: z.string().optional(),
  workspaceId: z.string().min(1, { message: "Please select a workspace." }),
  dueDate: z.date({ required_error: "A due date is required." }),
});

type BriefGenerationFormValues = z.infer<typeof briefGenerationSchema>;


const editableBriefSchema = z.object({
    title: z.string().min(1, "Title is required."),
    primaryKeyword: z.string().min(1, "Primary keyword is required."),
    secondaryKeywords: z.string().optional(),
    detailedContentOutline: z.string().min(1, "Outline is required."),
    keyTalkingPoints: z.string().optional(),
    seoRecommendations: z.string().optional(),
    faqSection: z.string().optional(),
});
type EditableBriefFormValues = z.infer<typeof editableBriefSchema>;


interface EditableBriefCardProps {
    initialBrief: GenerateContentBriefOutput;
    workspaceId: string;
    dueDate: Date;
    targetWordCount: number;
    onSaveSuccess: () => void;
}

const EditableBriefCard: React.FC<EditableBriefCardProps> = ({ initialBrief, workspaceId, dueDate, targetWordCount, onSaveSuccess }) => {
    const { user } = useAuth();
    const { toast } = useToast();
    
    const editForm = useForm<EditableBriefFormValues>({
        resolver: zodResolver(editableBriefSchema),
        defaultValues: {
            title: initialBrief.titleSuggestions[0] || '',
            primaryKeyword: initialBrief.suggestedPrimaryKeyword,
            secondaryKeywords: initialBrief.suggestedSecondaryKeywords.join(', '),
            detailedContentOutline: initialBrief.detailedContentOutline,
            keyTalkingPoints: initialBrief.keyTalkingPoints.join('\n'),
            seoRecommendations: initialBrief.seoRecommendations,
            faqSection: initialBrief.faqSection.map(faq => `Q: ${faq.question}\nA: ${faq.answer}`).join('\n\n'),
        }
    });

    const { mutate: saveBrief, isPending: isSaving } = useMutation({
        mutationFn: async (values: EditableBriefFormValues) => {
            if (!user?.uid || !user.email) throw new Error("User not authenticated.");

            const briefToSave = {
                title: values.title,
                primaryKeyword: values.primaryKeyword,
                secondaryKeyword: values.secondaryKeywords || '',
                targetWordCount: targetWordCount,
                blogStructure: values.detailedContentOutline,
                dueDate: dueDate,
            };

            await createBlogBrief(workspaceId, user.uid, user.email, briefToSave);
        },
        onSuccess: () => {
            toast({ title: "Brief Saved!", description: "The brief has been saved to your workspace." });
            onSaveSuccess();
        },
        onError: (error: Error) => {
            toast({ title: "Save Failed", description: error.message, variant: "destructive" });
        }
    });
    
    const onEditFormSubmit = (values: EditableBriefFormValues) => {
        saveBrief(values);
    };

    return (
        <Card className="shadow-lg rounded-xl">
            <FormProvider {...editForm}>
                <form onSubmit={editForm.handleSubmit(onEditFormSubmit)}>
                    <CardHeader>
                        <FormField control={editForm.control} name="title" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-lg font-semibold">Title</FormLabel>
                                <FormControl><Input {...field} /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )} />
                    </CardHeader>
                    <CardContent>
                        <Accordion type="multiple" defaultValue={['outline']} className="w-full space-y-2">
                             <AccordionItem value="keywords">
                                <AccordionTrigger className="font-semibold">Keywords</AccordionTrigger>
                                <AccordionContent className="space-y-2">
                                     <FormField control={editForm.control} name="primaryKeyword" render={({ field }) => (
                                        <FormItem><FormLabel>Primary Keyword</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                                    )} />
                                     <FormField control={editForm.control} name="secondaryKeywords" render={({ field }) => (
                                        <FormItem><FormLabel>Secondary Keywords (comma-separated)</FormLabel><FormControl><Textarea rows={2} {...field} /></FormControl><FormMessage /></FormItem>
                                    )} />
                                </AccordionContent>
                            </AccordionItem>
                             <AccordionItem value="outline">
                                <AccordionTrigger className="font-semibold">Content Outline</AccordionTrigger>
                                <AccordionContent>
                                    <FormField control={editForm.control} name="detailedContentOutline" render={({ field }) => (
                                        <FormItem><FormControl><Textarea rows={10} className="font-mono text-xs" {...field} /></FormControl><FormMessage /></FormItem>
                                    )} />
                                </AccordionContent>
                            </AccordionItem>
                            <AccordionItem value="talking-points">
                                <AccordionTrigger className="font-semibold">Key Talking Points (one per line)</AccordionTrigger>
                                <AccordionContent>
                                    <FormField control={editForm.control} name="keyTalkingPoints" render={({ field }) => (
                                        <FormItem><FormControl><Textarea rows={5} {...field} /></FormControl><FormMessage /></FormItem>
                                    )} />
                                </AccordionContent>
                            </AccordionItem>
                             <AccordionItem value="seo">
                                <AccordionTrigger className="font-semibold">SEO Recommendations</AccordionTrigger>
                                <AccordionContent>
                                    <FormField control={editForm.control} name="seoRecommendations" render={({ field }) => (
                                        <FormItem><FormControl><Textarea rows={4} {...field} /></FormControl><FormMessage /></FormItem>
                                    )} />
                                </AccordionContent>
                            </AccordionItem>
                             <AccordionItem value="faq">
                                <AccordionTrigger className="font-semibold">FAQ Section</AccordionTrigger>
                                <AccordionContent>
                                    <FormField control={editForm.control} name="faqSection" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="sr-only">FAQ Section</FormLabel>
                                            <FormControl><Textarea rows={6} {...field} /></FormControl>
                                            <FormDescription>Format as Q: question A: answer, with blank lines between pairs.</FormDescription>
                                            <FormMessage />
                                        </FormItem>
                                    )} />
                                </AccordionContent>
                            </AccordionItem>
                        </Accordion>
                    </CardContent>
                    <CardFooter>
                        <Button type="submit" className="w-full" disabled={isSaving}>
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            Save This Brief to Workspace
                        </Button>
                    </CardFooter>
                </form>
            </FormProvider>
        </Card>
    );
};


export default function BriefWriterPage() {
  const { toast } = useToast();
  const { user: currentUser, userRole, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [isGenerating, setIsGenerating] = useState(false);
  const [briefSuggestions, setBriefSuggestions] = useState<GenerateContentBriefOutput[] | null>(null);
  const [isSuggestingTopics, setIsSuggestingTopics] = useState(false);
  const [suggestedTopics, setSuggestedTopics] = useState<string[]>([]);

  const form = useForm<BriefGenerationFormValues>({
    resolver: zodResolver(briefGenerationSchema),
    defaultValues: {
        topic: '',
        primaryKeywords: '',
        targetAudience: '',
        contentLength: 1500,
        tone: '',
        purpose: '',
        competitorUrls: '',
        workspaceId: '',
        dueDate: undefined,
    },
  });

  useEffect(() => {
    if (!authLoading && userRole && userRole !== ROLES.ADMIN && userRole !== ROLES.WRITER) {
      router.replace('/dashboard');
    }
  }, [userRole, authLoading, router]);

  useEffect(() => {
    const titleFromUrl = searchParams.get('title');
    const primaryKeywordFromUrl = searchParams.get('primaryKeyword');

    if (titleFromUrl) {
      form.setValue('topic', titleFromUrl);
    }
    if (primaryKeywordFromUrl) {
      form.setValue('primaryKeywords', primaryKeywordFromUrl);
    }

    if(titleFromUrl || primaryKeywordFromUrl) {
        toast({
            title: "Details Pre-filled",
            description: "Topic and keywords loaded from previous page.",
        });
    }
  }, [searchParams, form, toast]);

  const { data: workspaces, isLoading: isLoadingWorkspaces } = useQuery<Workspace[], Error>({
    queryKey: ['userWorkspaces', currentUser?.uid],
    queryFn: () => {
      if (!currentUser?.uid) return [];
      return getUserWorkspaces(currentUser.uid);
    },
    enabled: !!currentUser,
  });

  const handleGenerate = async (values: BriefGenerationFormValues) => {
    setIsGenerating(true);
    setBriefSuggestions(null);

    try {
      const result = await generateContentBrief(values);
      setBriefSuggestions(result.briefs);
      toast({ title: '5 Brief Suggestions Generated!', description: 'Review and save your preferred brief below.' });

    } catch (error: any) {
      toast({ title: 'Generation Failed', description: error.message || 'Could not generate the brief.', variant: 'destructive' });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveSuccess = () => {
      const workspaceId = form.getValues('workspaceId');
      queryClient.invalidateQueries({ queryKey: ['workspaceBlogs', workspaceId] });
      setBriefSuggestions(null);
      router.push('/dashboard/workspaces/' + workspaceId);
  }

  const handleSuggestTopics = async () => {
    const keywords = form.getValues('primaryKeywords');
    if (!keywords.trim()) {
        toast({
            title: "Keywords required",
            description: "Please enter at least one keyword to get topic suggestions.",
            variant: "destructive"
        });
        return;
    }

    setIsSuggestingTopics(true);
    setSuggestedTopics([]);

    try {
        const result = await generateTopicIdeas({ keywords });
        if (result.topics && result.topics.length > 0) {
            setSuggestedTopics(result.topics);
            toast({ title: "Topics Suggested", description: "Click a topic to use it as your main topic." });
        } else {
            toast({ title: "No topics found", description: "The AI couldn't generate topics for the given keywords." });
        }
    } catch (error: any) {
        toast({ title: "Failed to suggest topics", description: error.message, variant: "destructive" });
    } finally {
        setIsSuggestingTopics(false);
    }
  };

  const handleTopicClick = (topic: string) => {
      form.setValue('topic', topic);
      toast({ title: "Topic Selected", description: `"${topic}" has been set as the main topic.` });
  };

  if (authLoading || (!authLoading && userRole && userRole !== ROLES.ADMIN && userRole !== ROLES.WRITER)) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  const generationFormValues = form.watch();

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8 max-w-4xl">
      <Card className="shadow-lg rounded-xl">
        <CardHeader>
          <CardTitle className="text-2xl flex items-center gap-2"><ClipboardList className="h-6 w-6 text-primary" /> AI Brief Writer</CardTitle>
          <CardDescription>Generate up to 5 comprehensive content briefs using AI, with optional competitor analysis.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleGenerate)} className="space-y-6">
              <FormField control={form.control} name="topic" render={({ field }) => (
                  <FormItem><FormLabel>Main Topic</FormLabel><FormControl><Input placeholder="e.g., The Impact of AI on Modern SEO" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              
              <FormField
                control={form.control}
                name="primaryKeywords"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Primary Keywords</FormLabel>
                        <div className="flex items-center gap-2">
                            <FormControl>
                                <Input placeholder="e.g., AI in SEO, machine learning" {...field} />
                            </FormControl>
                            <Button type="button" onClick={handleSuggestTopics} disabled={isSuggestingTopics || isGenerating}>
                                {isSuggestingTopics ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Brain className="mr-2 h-4 w-4" />}
                                Suggest Topics
                            </Button>
                        </div>
                        <FormDescription>Enter a keyword and click "Suggest Topics" to get ideas.</FormDescription>
                        <FormMessage />
                    </FormItem>
                )}
              />

              {isSuggestingTopics && (
                  <div className="text-center p-4">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" />
                      <p className="text-sm text-muted-foreground mt-2">Generating topic ideas...</p>
                  </div>
              )}

              {suggestedTopics.length > 0 && (
                  <Card className="bg-muted/30">
                      <CardHeader className="pb-2 pt-4">
                          <CardTitle className="text-base font-semibold flex items-center gap-2">
                              <MessageSquare className="h-5 w-5 text-primary"/>
                              Topic Suggestions
                          </CardTitle>
                          <CardDescription className="text-xs">Click a topic to use it as your main topic.</CardDescription>
                      </CardHeader>
                      <CardContent className="pb-4">
                          <div className="flex flex-wrap gap-2">
                              {suggestedTopics.map((topic, i) => (
                                  <Button
                                      key={i}
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => handleTopicClick(topic)}
                                      className="h-auto py-1 px-2.5 text-left bg-background"
                                  >
                                      {topic} <ChevronRight className="ml-2 h-4 w-4" />
                                  </Button>
                              ))}
                          </div>
                      </CardContent>
                  </Card>
              )}

              <FormField control={form.control} name="targetAudience" render={({ field }) => (
                  <FormItem><FormLabel>Target Audience</FormLabel><FormControl><Textarea rows={2} placeholder="e.g., Marketing managers at mid-size tech companies, SEO professionals looking to upskill." {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField control={form.control} name="contentLength" render={({ field }) => (
                    <FormItem><FormLabel>Desired Length (words)</FormLabel><FormControl><Input type="number" placeholder="e.g., 1500" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.value === '' ? undefined : Number(e.target.value))} /></FormControl><FormMessage /></FormItem>
                )} />
                 <FormField control={form.control} name="tone" render={({ field }) => (
                    <FormItem><FormLabel>Tone</FormLabel><FormControl><Input placeholder="e.g., Professional, Casual, Humorous" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
              
               <FormField control={form.control} name="purpose" render={({ field }) => (
                    <FormItem><FormLabel>Purpose of Article</FormLabel><FormControl><Input placeholder="e.g., To inform readers about new trends, to persuade them to try a service" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                )} />

              <FormField control={form.control} name="competitorUrls" render={({ field }) => (
                  <FormItem>
                      <FormLabel className="flex items-center gap-2">Competitor URLs (Optional)
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild><button type="button" onClick={e => e.preventDefault()}><Info className="h-4 w-4 text-muted-foreground" /></button></TooltipTrigger>
                                <TooltipContent><p>Provide up to 3 top-ranking URLs for a competitive analysis.</p></TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                      </FormLabel>
                      <FormControl><Textarea rows={3} placeholder="https://example.com/competitor-1&#x0a;https://example.com/competitor-2" {...field} value={field.value ?? ''} /></FormControl>
                      <FormMessage />
                  </FormItem>
              )} />
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField control={form.control} name="workspaceId" render={({ field }) => (
                    <FormItem><FormLabel>Save to Workspace</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value} disabled={isLoadingWorkspaces}>
                        <FormControl><SelectTrigger>{isLoadingWorkspaces ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <SelectValue placeholder="Select a workspace" />}</SelectTrigger></FormControl>
                        <SelectContent>
                            {workspaces?.map(ws => <SelectItem key={ws.id} value={ws.id}>{ws.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <FormMessage />
                    </FormItem>
                )} />

                <FormField control={form.control} name="dueDate" render={({ field }) => (
                    <FormItem className="flex flex-col pt-2"><FormLabel>Due Date</FormLabel>
                        <Popover>
                            <PopoverTrigger asChild>
                                <FormControl>
                                <Button variant={"outline"} className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")}>
                                    {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}
                                    <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                </Button>
                                </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                                <Calendar mode="single" selected={field.value} onSelect={field.onChange} disabled={(date) => date < new Date(new Date().setHours(0,0,0,0))} initialFocus />
                            </PopoverContent>
                        </Popover>
                    <FormMessage />
                    </FormItem>
                )} />
              </div>

              <Button type="submit" className="w-full" disabled={isGenerating}>
                {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                Generate Briefs
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
      
      {isGenerating && (
          <div className="text-center p-8 space-y-3">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
              <p className="text-muted-foreground">AI is generating your content briefs...</p>
              <p className="text-xs text-muted-foreground">This may take a moment.</p>
          </div>
      )}
      
      {briefSuggestions && (
        <div className="mt-8 space-y-6">
            <div className="text-center">
                <h2 className="text-2xl font-bold flex items-center justify-center gap-2"><Edit className="h-6 w-6 text-primary"/> Edit & Save Your Chosen Brief</h2>
                <p className="text-muted-foreground">Five suggestions have been generated. Review, edit, and save the one you like best.</p>
            </div>
            <div className="grid grid-cols-1 gap-6">
                 {briefSuggestions.map((brief, index) => (
                    <EditableBriefCard 
                        key={index}
                        initialBrief={brief}
                        workspaceId={generationFormValues.workspaceId}
                        dueDate={generationFormValues.dueDate}
                        targetWordCount={generationFormValues.contentLength || 1000}
                        onSaveSuccess={handleSaveSuccess}
                    />
                ))}
            </div>
        </div>
      )}
    </div>
  );
}
