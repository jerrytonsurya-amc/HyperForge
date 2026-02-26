
'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useAuth, ROLES } from '@/contexts/AuthContext';
import { createBlogBrief, getUserWorkspaces, type Workspace } from '@/lib/firebase/firestoreService';
import { generateContentBrief, type GenerateContentBriefInput, type GenerateContentBriefOutput } from '@/ai/flows/generate-content-brief-flow';
import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Wand2, Info, ClipboardList, Save, CheckCircle, Brain, Search, MessageSquare, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useRouter } from 'next/navigation';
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

interface BriefResultDisplayProps {
    brief: GenerateContentBriefOutput;
    onSave: () => void;
    isSaving: boolean;
}

const BriefResultDisplay: React.FC<BriefResultDisplayProps> = ({ brief, onSave, isSaving }) => {
    return (
        <div className="mt-8">
            <Card className="shadow-lg rounded-xl">
                <CardHeader>
                    <CardTitle className="text-2xl flex items-center gap-2"><CheckCircle className="h-6 w-6 text-green-500" /> Brief Generated</CardTitle>
                    <CardDescription>Review the AI-generated brief below. You can save it to your selected workspace.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Accordion type="multiple" defaultValue={['outline', 'titles']} className="w-full space-y-2">
                        <AccordionItem value="titles">
                            <AccordionTrigger className="font-semibold text-base">Title Suggestions</AccordionTrigger>
                            <AccordionContent>
                                <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                                    {brief.titleSuggestions.map((title, i) => <li key={i}>{title}</li>)}
                                </ul>
                            </AccordionContent>
                        </AccordionItem>

                        <AccordionItem value="keywords">
                            <AccordionTrigger className="font-semibold text-base">SEO Keywords</AccordionTrigger>
                            <AccordionContent>
                                <p className="font-medium">Primary Keyword: <span className="font-normal text-muted-foreground">{brief.suggestedPrimaryKeyword}</span></p>
                                <p className="font-medium mt-2">Secondary Keywords:</p>
                                <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                                    {brief.suggestedSecondaryKeywords.map((kw, i) => <li key={i}>{kw}</li>)}
                                </ul>
                            </AccordionContent>
                        </AccordionItem>

                        <AccordionItem value="outline">
                            <AccordionTrigger className="font-semibold text-base">Detailed Content Outline</AccordionTrigger>
                            <AccordionContent className="prose prose-sm dark:prose-invert max-w-none">
                                <div dangerouslySetInnerHTML={{ __html: brief.detailedContentOutline.replace(/\n/g, '<br />') }} />
                            </AccordionContent>
                        </AccordionItem>

                        <AccordionItem value="talking-points">
                            <AccordionTrigger className="font-semibold text-base">Key Talking Points</AccordionTrigger>
                            <AccordionContent>
                                <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                                    {brief.keyTalkingPoints.map((point, i) => <li key={i}>{point}</li>)}
                                </ul>
                            </AccordionContent>
                        </AccordionItem>
                        
                        <AccordionItem value="seo-recs">
                            <AccordionTrigger className="font-semibold text-base">SEO Recommendations</AccordionTrigger>
                            <AccordionContent className="whitespace-pre-wrap text-muted-foreground">{brief.seoRecommendations}</AccordionContent>
                        </AccordionItem>

                        <AccordionItem value="faq">
                            <AccordionTrigger className="font-semibold text-base">FAQ Section</AccordionTrigger>
                            <AccordionContent>
                                <ul className="space-y-3">
                                    {brief.faqSection.map((faq, i) => (
                                        <li key={i}>
                                            <p className="font-medium">{faq.question}</p>
                                            <p className="text-muted-foreground text-sm">{faq.answer}</p>
                                        </li>
                                    ))}
                                </ul>
                            </AccordionContent>
                        </AccordionItem>
                    </Accordion>
                </CardContent>
                <CardContent>
                    <Button onClick={onSave} className="w-full" disabled={isSaving}>
                        {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                        Save Brief to Workspace
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
};


export default function BriefWriterPage() {
  const { toast } = useToast();
  const { user: currentUser, userRole, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();

  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [generationResult, setGenerationResult] = useState<GenerateContentBriefOutput | null>(null);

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
    },
  });

  useEffect(() => {
    if (!authLoading && userRole && ![ROLES.ADMIN, ROLES.WRITER].includes(userRole)) {
      router.replace('/dashboard');
    }
  }, [userRole, authLoading, router]);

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
    setGenerationResult(null);

    try {
      const input: GenerateContentBriefInput = {
        topic: values.topic,
        primaryKeywords: values.primaryKeywords,
        targetAudience: values.targetAudience,
        contentLength: values.contentLength,
        tone: values.tone,
        purpose: values.purpose,
        competitorUrls: values.competitorUrls,
      };

      const result = await generateContentBrief(input);
      setGenerationResult(result);
      toast({ title: 'Brief Generated!', description: 'Review the detailed brief below.' });

    } catch (error: any) {
      toast({ title: 'Generation Failed', description: error.message || 'Could not generate the brief.', variant: 'destructive' });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveBrief = async () => {
      if (!generationResult || !currentUser?.uid || !currentUser.email) {
          toast({title: "Error", description: "Cannot save brief. Missing data or user info.", variant: "destructive"});
          return;
      }
      setIsSaving(true);
      try {
          const formValues = form.getValues();
          
          let combinedStructure = `## Content Outline\n${generationResult.detailedContentOutline}`;
          combinedStructure += `\n\n## Key Talking Points\n- ${generationResult.keyTalkingPoints.join('\n- ')}`;
          combinedStructure += `\n\n## SEO Recommendations\n${generationResult.seoRecommendations}`;
          combinedStructure += `\n\n## FAQ Section\n`;
          generationResult.faqSection.forEach(faq => {
              combinedStructure += `### ${faq.question}\n${faq.answer}\n`;
          });
          
          const briefToSave = {
              title: generationResult.titleSuggestions[0],
              primaryKeyword: generationResult.suggestedPrimaryKeyword,
              secondaryKeyword: generationResult.suggestedSecondaryKeywords.join(', '),
              targetWordCount: formValues.contentLength || 1000,
              blogStructure: combinedStructure,
              dueDate: formValues.dueDate,
          };

          await createBlogBrief(formValues.workspaceId, currentUser.uid, currentUser.email, briefToSave);
          
          toast({title: "Brief Saved!", description: `The brief "${briefToSave.title}" has been saved to your workspace.`});
          queryClient.invalidateQueries({ queryKey: ['workspaceBlogs', formValues.workspaceId] });
          setGenerationResult(null); // Clear result after saving
          router.push(`/dashboard/workspaces/${formValues.workspaceId}`);

      } catch(error: any) {
          toast({ title: "Save Failed", description: error.message, variant: "destructive"});
      } finally {
          setIsSaving(false);
      }
  };

  if (authLoading || (!authLoading && userRole && ![ROLES.ADMIN, ROLES.WRITER].includes(userRole))) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8 max-w-4xl">
      <Card className="shadow-lg rounded-xl">
        <CardHeader>
          <CardTitle className="text-2xl flex items-center gap-2"><ClipboardList className="h-6 w-6 text-primary" /> AI Brief Writer</CardTitle>
          <CardDescription>Generate a comprehensive content brief using AI, with optional competitor analysis.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleGenerate)} className="space-y-6">
              <FormField control={form.control} name="topic" render={({ field }) => (
                  <FormItem><FormLabel>Main Topic</FormLabel><FormControl><Input placeholder="e.g., The Impact of AI on Modern SEO" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="primaryKeywords" render={({ field }) => (
                  <FormItem><FormLabel>Primary Keywords</FormLabel><FormControl><Input placeholder="e.g., AI in SEO, search engine optimization, machine learning" {...field} /></FormControl><FormDescription>Comma-separated keywords.</FormDescription><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="targetAudience" render={({ field }) => (
                  <FormItem><FormLabel>Target Audience</FormLabel><FormControl><Textarea rows={2} placeholder="e.g., Marketing managers at mid-size tech companies, SEO professionals looking to upskill." {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField control={form.control} name="contentLength" render={({ field }) => (
                    <FormItem><FormLabel>Desired Length (words)</FormLabel><FormControl><Input type="number" placeholder="e.g., 1500" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                 <FormField control={form.control} name="tone" render={({ field }) => (
                    <FormItem><FormLabel>Tone</FormLabel><FormControl><Input placeholder="e.g., Professional, Casual, Humorous" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
              
               <FormField control={form.control} name="purpose" render={({ field }) => (
                    <FormItem><FormLabel>Purpose of Article</FormLabel><FormControl><Input placeholder="e.g., To inform readers about new trends, to persuade them to try a service" {...field} /></FormControl><FormMessage /></FormItem>
                )} />

              <FormField control={form.control} name="competitorUrls" render={({ field }) => (
                  <FormItem>
                      <FormLabel className="flex items-center gap-2">Competitor URLs (Optional)
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild><Info className="h-4 w-4 text-muted-foreground" /></TooltipTrigger>
                                <TooltipContent><p>Provide up to 3 top-ranking URLs for a competitive analysis.</p></TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                      </FormLabel>
                      <FormControl><Textarea rows={3} placeholder="https://example.com/competitor-1&#x0a;https://example.com/competitor-2" {...field} /></FormControl>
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
                    <FormItem className="flex flex-col"><FormLabel>Due Date</FormLabel>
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
                Generate Brief
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
      
      {isGenerating && (
          <div className="text-center p-8 space-y-3">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
              <p className="text-muted-foreground">AI is generating your content brief...</p>
              <p className="text-xs text-muted-foreground">This may take a moment, especially with competitor analysis.</p>
          </div>
      )}
      
      {generationResult && (
        <BriefResultDisplay brief={generationResult} onSave={handleSaveBrief} isSaving={isSaving} />
      )}
    </div>
  );
}
