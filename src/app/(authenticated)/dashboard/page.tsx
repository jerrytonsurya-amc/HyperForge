
'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useAuth, ROLES } from '@/contexts/AuthContext';
import { saveBlogPost, getKnowledgeBasesForUser, type KnowledgeBaseDocument } from '@/lib/firebase/firestoreService';
import { generateBlogPost, type GenerateBlogPostInput, type GenerateBlogPostOutput } from '@/ai/flows/generate-blog-post';
import { generateBlogFromPrompt } from '@/ai/flows/generate-blog-from-prompt-flow';
import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Loader2, Wand2, FileCheck, ListChecks, Upload, Info, BookText, LayoutList
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useRouter } from 'next/navigation';
import { AiToolsPanel } from '@/components/dashboard/blogs/AiToolsPanel';
import * as XLSX from 'xlsx';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import Link from 'next/link';

const blogGenerationSchema = z.object({
  blogTitle: z.string().min(5, { message: 'Blog title must be at least 5 characters.' }),
  primaryKeyword: z.string().min(2, { message: 'Primary keyword must be at least 2 characters.' }),
  secondaryKeyword: z.string().min(2, { message: 'Secondary keyword must be at least 2 characters.' }),
  tone: z.enum(['Conversational', 'Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Academic', 'Empathetic']),
  targetWordCount: z.coerce.number().int().positive({ message: 'Target word count must be a positive number.' }).min(50, { message: 'Target word count must be at least 50.'}),
  referenceUrls: z.string().optional(),
  blogStructure: z.string().optional(),
  knowledgeBaseId: z.string().optional(),
});

type BlogGenerationFormValues = z.infer<typeof blogGenerationSchema>;

const toneOptions: BlogGenerationFormValues['tone'][] = ['Conversational', 'Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Academic', 'Empathetic'];

export default function BlogPostEditor() {
  const { toast } = useToast();
  const { user: currentUser, userRole, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationResult, setGenerationResult] = useState<(GenerateBlogPostOutput & { blogPostContent: string }) | null>(null);

  // State for Bulk Generator
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvTitles, setCsvTitles] = useState<string[]>([]);
  const [isParsingCsv, setIsParsingCsv] = useState(false);
  const [isBulkGenerating, setIsBulkGenerating] = useState(false);
  const [bulkProgress, setBulkProgress] = useState({ total: 0, current: 0, title: '' });
  const [bulkResults, setBulkResults] = useState<{ title: string; blogId?: string; error?: string; }[]>([]);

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
  
  const { data: knowledgeBases, isLoading: isLoadingKnowledgeBases } = useQuery<KnowledgeBaseDocument[], Error>({
    queryKey: ['knowledgeBases', currentUser?.uid],
    queryFn: () => {
      if (!currentUser?.uid) return [];
      return getKnowledgeBasesForUser(currentUser.uid);
    },
    enabled: !!currentUser,
  });

  useEffect(() => {
    if (!authLoading && userRole && userRole !== ROLES.ADMIN && userRole !== ROLES.WRITER) {
      router.replace(userRole === ROLES.COMPLIANCE ? '/dashboard/compliance' : (userRole === ROLES.REVIEWER ? '/dashboard/workspaces' : '/dashboard'));
    }
  }, [userRole, authLoading, router]);


  const handleGenerate = async (values: BlogGenerationFormValues) => {
    setIsGenerating(true);
    setGenerationResult(null);

    if (!currentUser || !currentUser.uid) {
        toast({ title: 'Authentication Error', description: 'You must be logged in to generate a blog.', variant: 'destructive'});
        setIsGenerating(false);
        return;
    }
    
    const selectedKb = knowledgeBases?.find(kb => kb.id === values.knowledgeBaseId);
    const knowledgeBaseContent = selectedKb ? selectedKb.contentHtml : null;

    try {
      const inputForAI: GenerateBlogPostInput = {
        userId: currentUser.uid,
        blogTitle: values.blogTitle,
        primaryKeyword: values.primaryKeyword,
        secondaryKeyword: values.secondaryKeyword,
        tone: values.tone,
        targetWordCount: Number(values.targetWordCount),
        referenceUrls: values.referenceUrls,
        knowledgeBaseFileContent: knowledgeBaseContent ?? undefined,
        blogStructure: values.blogStructure ?? undefined,
      };
      const result = await generateBlogPost(inputForAI);

      if (!result || typeof result.blogPostContent === 'undefined') {
        throw new Error('AI service returned an invalid response. Missing blog content.');
      }

      setGenerationResult({ ...result, blogPostContent: result.blogPostContent || "" });
      toast({ title: 'Blog Post Generated!', description: 'Your content and meta tags are ready for review.' });

      result.referenceFetchResults?.forEach(fetchAttempt => {
        if (fetchAttempt.error) toast({ title: 'Reference URL Fetch Error', description: `Could not fetch ${fetchAttempt.url}: ${fetchAttempt.error}`, variant: 'destructive', duration: 7000 });
      });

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
            values.tone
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

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!file.name.endsWith('.csv')) {
        toast({ title: "Invalid File Type", description: "Please upload a .csv file.", variant: "destructive" });
        return;
      }
      setCsvFile(file);
      setIsParsingCsv(true);
      setCsvTitles([]);
      setBulkResults([]);

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = e.target?.result;
          const workbook = XLSX.read(data, { type: 'binary' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const json = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
          
          if (json.length === 0) {
            toast({ title: "Empty CSV", description: "The uploaded CSV file is empty.", variant: "destructive" });
            setIsParsingCsv(false);
            return;
          }

          const titles = json.map(row => (row as any)[0]).filter(title => typeof title === 'string' && title.trim() !== '');
          
          if (titles.length === 0) {
            toast({ title: "No Titles Found", description: "Could not find any blog titles in the first column of the CSV.", variant: "destructive" });
            setIsParsingCsv(false);
            return;
          }

          setCsvTitles(titles);
          toast({ title: "CSV Loaded", description: `Found ${titles.length} blog titles to generate.` });
        } catch (error) {
          toast({ title: "CSV Parse Error", description: "Could not read titles from the CSV file.", variant: "destructive" });
        } finally {
          setIsParsingCsv(false);
        }
      };
      reader.readAsBinaryString(file);
    }
  };

  const handleBulkGenerate = async () => {
    if (csvTitles.length === 0) {
      toast({ title: "No Titles to Generate", description: "Please upload a CSV with blog titles first.", variant: "destructive" });
      return;
    }
    if (!currentUser || !currentUser.uid) {
        toast({ title: 'Authentication Error', description: 'You must be logged in to generate a blog.', variant: 'destructive'});
        return;
    }

    setIsBulkGenerating(true);
    setBulkResults([]);
    setBulkProgress({ total: csvTitles.length, current: 0, title: '' });

    const results = [];
    for (let i = 0; i < csvTitles.length; i++) {
        const title = csvTitles[i];
        setBulkProgress({ total: csvTitles.length, current: i + 1, title });
        
        try {
            const result = await generateBlogFromPrompt({ prompt: title });
            const writerName = currentUser?.displayName || currentUser?.email || 'Anonymous';
            const blogId = await saveBlogPost(
                currentUser.uid,
                result.blogTitle,
                result.blogPostContent,
                result.metaTitle,
                result.metaDescription,
                writerName,
                undefined // Tone is inferred by AI in this flow
            );
            results.push({ title: result.blogTitle, blogId });
            setBulkResults([...results]); // Update results after each success
            queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser.uid] });

        } catch (error: any) {
            results.push({ title, error: error.message || 'Failed to generate or save.' });
            setBulkResults([...results]); // Update results after each failure
        }
    }

    setIsBulkGenerating(false);
    toast({ title: "Bulk Generation Complete", description: "Finished generating all blogs from the CSV." });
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

  const allOperationsDisabled = isGenerating || isBulkGenerating || isParsingCsv;

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
      <div className="lg:col-span-1 flex flex-col gap-8">
        <Card className="shadow-lg rounded-xl">
          <CardHeader>
            <CardTitle className="text-2xl flex items-center gap-2"><Wand2 className="h-6 w-6 text-primary" /> AI Blog Writer</CardTitle>
            <CardDescription>Fill in the details to generate your blog post.</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleGenerate)} className="space-y-6">
                <div className="space-y-6">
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
                        <div className="flex items-center gap-2">
                          <FormLabel>Tone</FormLabel>
                          <p className="text-xs text-muted-foreground">(Choose Conversational or Casual for EEAT)</p>
                        </div>
                        <Select onValueChange={field.onChange} defaultValue={field.value ?? 'Informative'} disabled={allOperationsDisabled}>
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
                          <Select onValueChange={field.onChange} defaultValue={field.value} disabled={isLoadingKnowledgeBases || allOperationsDisabled}>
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
                                  knowledgeBases?.map((kb) => (
                                  <SelectItem key={kb.id} value={kb.id}>
                                      {kb.title}
                                  </SelectItem>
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
        
        <Card className="shadow-lg rounded-xl">
            <CardHeader>
                <CardTitle className="text-2xl flex items-center gap-2"><LayoutList className="h-6 w-6 text-primary" /> Bulk Blog Generator</CardTitle>
                <CardDescription>Upload a .csv file with blog titles to generate multiple posts at once.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="csvUpload">Upload CSV File</Label>
                        <Input
                        id="csvUpload"
                        type="file"
                        accept=".csv"
                        onChange={handleFileChange}
                        disabled={allOperationsDisabled}
                        />
                        <p className="text-sm text-muted-foreground">
                          A .csv file with one column containing blog titles.
                        </p>
                    </div>
                    
                    {isParsingCsv && <p className="text-sm text-muted-foreground flex items-center"><Loader2 className="mr-2 h-4 w-4 animate-spin"/>Parsing CSV...</p>}

                    {csvTitles.length > 0 && !isBulkGenerating && (
                        <div className="text-sm text-muted-foreground p-2 bg-muted rounded-md">
                        Found {csvTitles.length} titles. Ready to generate.
                        </div>
                    )}

                    <Button onClick={handleBulkGenerate} className="w-full" disabled={allOperationsDisabled || csvTitles.length === 0}>
                        {isBulkGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                        Generate All Blogs
                    </Button>
                    
                    {isBulkGenerating && (
                        <div className="space-y-2 pt-2">
                        <Label>Generation Progress</Label>
                        <Progress value={(bulkProgress.current / bulkProgress.total) * 100} />
                        <p className="text-xs text-muted-foreground text-center truncate">
                            {bulkProgress.current} of {bulkProgress.total}: "{bulkProgress.title}"
                        </p>
                        </div>
                    )}

                    {bulkResults.length > 0 && (
                        <div className="space-y-2 pt-2">
                        <Label>Results</Label>
                        <ScrollArea className="h-40 w-full rounded-md border p-2">
                            <ul className="space-y-1">
                            {bulkResults.map((result, index) => (
                                <li key={index} className="text-sm flex justify-between items-center p-1 rounded-md hover:bg-muted/50">
                                <span className="truncate pr-2" title={result.title}>{result.title}</span>
                                {result.blogId && (
                                    <Button variant="link" size="sm" asChild className="h-auto p-0 flex-shrink-0">
                                    <Link href={`/dashboard/blogs/${result.blogId}`} target="_blank" rel="noopener noreferrer">View</Link>
                                    </Button>
                                )}
                                {result.error && <span className="text-destructive text-xs flex-shrink-0">Failed</span>}
                                </li>
                            ))}
                            </ul>
                        </ScrollArea>
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
      </div>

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
