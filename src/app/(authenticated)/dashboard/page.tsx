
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
import { saveBlogPost } from '@/lib/firebase/firestoreService';
import { generateBlogPost, type GenerateBlogPostInput, type GenerateBlogPostOutput } from '@/ai/flows/generate-blog-post';
import { generateBlogFromPrompt, type GenerateBlogFromPromptInput, type GenerateBlogFromPromptOutput } from '@/ai/flows/generate-blog-from-prompt-flow';
import React, { useState, useRef, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Loader2, Wand2, FileCheck, ListChecks, Upload, Info,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useRouter } from 'next/navigation';
import { AiToolsPanel } from '@/components/dashboard/blogs/AiToolsPanel';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";


const blogGenerationSchema = z.discriminatedUnion("generationMode", [
  z.object({
    generationMode: z.literal("direct"),
    blogTitle: z.string().min(5, { message: 'Blog title must be at least 5 characters.' }),
    primaryKeyword: z.string().min(2, { message: 'Primary keyword must be at least 2 characters.' }),
    secondaryKeyword: z.string().min(2, { message: 'Secondary keyword must be at least 2 characters.' }),
    tone: z.enum(['Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Storytelling', 'Academic', 'Empathetic']),
    targetWordCount: z.coerce.number().int().positive({ message: 'Target word count must be a positive number.' }).min(50, { message: 'Target word count must be at least 50.'}),
    referenceUrls: z.string().optional(),
    blogStructure: z.string().optional(),
    generationPrompt: z.string().optional(), // Must be optional here
  }),
  z.object({
    generationMode: z.literal("prompt"),
    generationPrompt: z.string().min(10, { message: "Prompt must be at least 10 characters." }),
    // All direct fields are optional for prompt mode
    blogTitle: z.string().optional(),
    primaryKeyword: z.string().optional(),
    secondaryKeyword: z.string().optional(),
    tone: z.enum(['Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Storytelling', 'Academic', 'Empathetic']).optional(),
    targetWordCount: z.coerce.number().optional(),
    referenceUrls: z.string().optional(),
    blogStructure: z.string().optional(),
  })
]);


type BlogGenerationFormValues = z.infer<typeof blogGenerationSchema>;

const toneOptions: Exclude<BlogGenerationFormValues['tone'], undefined>[] = ['Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Storytelling', 'Academic', 'Empathetic'];


export default function BlogPostEditor() {
  const { toast } = useToast();
  const { user: currentUser, userRole, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();

  const [generationMode, setGenerationMode] = useState<'direct' | 'prompt'>('direct');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationResult, setGenerationResult] = useState<(GenerateBlogPostOutput & { blogPostContent: string }) | null>(null);

  const [knowledgeFileName, setKnowledgeFileName] = useState('');
  const [knowledgeFileContent, setKnowledgeFileContent] = useState<string | null>(null);
  const [brandGuidelinesFileName, setBrandGuidelinesFileName] = useState('');
  const [brandGuidelinesFileContent, setBrandGuidelinesFileContent] = useState<string | null>(null);

  const knowledgeFileRef = useRef<HTMLInputElement>(null);
  const brandFileRef = useRef<HTMLInputElement>(null);

  const form = useForm<BlogGenerationFormValues>({
    resolver: zodResolver(blogGenerationSchema),
    defaultValues: {
      generationMode: 'direct',
      blogTitle: '',
      primaryKeyword: '',
      secondaryKeyword: '',
      tone: 'Informative',
      targetWordCount: 500,
      referenceUrls: '',
      blogStructure: '',
      generationPrompt: '',
    },
  });

  useEffect(() => {
    form.setValue('generationMode', generationMode);
    form.clearErrors();
  }, [generationMode, form]);


  useEffect(() => {
    if (!authLoading && userRole && userRole !== ROLES.ADMIN && userRole !== ROLES.WRITER) {
      router.replace(userRole === ROLES.COMPLIANCE ? '/dashboard/compliance' : (userRole === ROLES.REVIEWER ? '/dashboard/workspaces' : '/dashboard'));
    }
  }, [userRole, authLoading, router]);

  const readFileContent = (file: File, setContent: (content: string | null) => void, setFileName: (name: string) => void) => {
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast({ title: 'File Too Large', description: 'Please upload a .txt file smaller than 5MB.', variant: 'destructive' });
        setContent(null);
        setFileName('');
        if (setContent === setKnowledgeFileContent && knowledgeFileRef.current) {
            knowledgeFileRef.current.value = '';
        } else if (setContent === setBrandGuidelinesFileContent && brandFileRef.current) {
            brandFileRef.current.value = '';
        }
        return;
      }
      if (file.type !== 'text/plain') {
        toast({ title: 'Invalid File Type', description: 'Please upload a .txt file.', variant: 'destructive' });
        setContent(null);
        setFileName('');
         if (setContent === setKnowledgeFileContent && knowledgeFileRef.current) {
            knowledgeFileRef.current.value = '';
        } else if (setContent === setBrandGuidelinesFileContent && brandFileRef.current) {
            brandFileRef.current.value = '';
        }
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        setContent(e.target?.result as string);
        setFileName(file.name);
        toast({ title: 'File Loaded', description: `${file.name} has been loaded.` });
      };
      reader.onerror = () => {
        toast({ title: 'File Read Error', description: `Could not read ${file.name}.`, variant: 'destructive' });
        setContent(null);
        setFileName('');
      };
      reader.readAsText(file);
    } else {
      setContent(null);
      setFileName('');
    }
  };

  const handleKnowledgeFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      readFileContent(file, setKnowledgeFileContent, setKnowledgeFileName);
    } else {
      setKnowledgeFileContent(null);
      setKnowledgeFileName('');
    }
  };

  const handleBrandGuidelinesFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      readFileContent(file, setBrandGuidelinesFileContent, setBrandGuidelinesFileName);
    } else {
      setBrandGuidelinesFileContent(null);
      setBrandGuidelinesFileName('');
    }
  };

  const handleGenerate = async (values: BlogGenerationFormValues) => {
    setIsGenerating(true);
    setGenerationResult(null);

    let result: (GenerateBlogPostOutput | GenerateBlogFromPromptOutput) & { blogPostContent: string };
    let finalBlogTitle: string;
    let finalBlogTone: BlogGenerationFormValues['tone'];

    try {
      if (values.generationMode === 'prompt') {
        const inputForAI: GenerateBlogFromPromptInput = {
          prompt: values.generationPrompt!,
        };
        result = await generateBlogFromPrompt(inputForAI);
        finalBlogTitle = result.blogTitle || 'Untitled Blog';
        finalBlogTone = undefined; // Tone is inferred by AI in prompt mode
      } else {
        const inputForAI: GenerateBlogPostInput = {
          blogTitle: values.blogTitle!,
          primaryKeyword: values.primaryKeyword!,
          secondaryKeyword: values.secondaryKeyword!,
          tone: values.tone!,
          targetWordCount: Number(values.targetWordCount!),
          referenceUrls: values.referenceUrls,
          knowledgeBaseFileContent: knowledgeFileContent ?? undefined,
          brandGuidelinesFileContent: brandGuidelinesFileContent ?? undefined,
          blogStructure: values.blogStructure ?? undefined,
        };
        result = await generateBlogPost(inputForAI);
        finalBlogTitle = result.blogTitle;
        finalBlogTone = values.tone;
      }

      setGenerationResult(result);
      toast({ title: 'Blog Post Generated!', description: 'Your content and meta tags are ready for review.' });

      if (currentUser && currentUser.uid) {
        try {
          const writerName = currentUser?.displayName || currentUser?.email || 'Anonymous';
          await saveBlogPost(
            currentUser.uid,
            finalBlogTitle,
            result.blogPostContent,
            result.metaTitle,
            result.metaDescription,
            writerName,
            finalBlogTone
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
          <CardTitle className="text-2xl flex items-center gap-2"><Wand2 className="h-6 w-6 text-primary" /> Blog Generator</CardTitle>
          <CardDescription>Fill in the details to generate your blog post.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <Tabs value={generationMode} onValueChange={(value) => setGenerationMode(value as 'direct' | 'prompt')} className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="direct">Direct Generation</TabsTrigger>
                <TabsTrigger value="prompt">Prompt Mode</TabsTrigger>
              </TabsList>
              <form onSubmit={form.handleSubmit(handleGenerate)} className="space-y-6 mt-4">

                <TabsContent value="direct" className="m-0 space-y-6">
                  <FormField
                    control={form.control}
                    name="blogTitle"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Blog Title</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g., The Future of AI Writing" {...field} value={field.value ?? ''} />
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
                          <Input placeholder="e.g., AI writing tools" {...field} value={field.value ?? ''} />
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
                          <Input placeholder="e.g., content creation" {...field} value={field.value ?? ''} />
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
                          <p className="text-xs text-muted-foreground">(Choose Casual or Storytelling for EEAT)</p>
                        </div>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                          <Input type="number" placeholder="e.g., 500" {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                </TabsContent>

                <TabsContent value="prompt" className="m-0 space-y-6">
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
                </TabsContent>
                
                <div className="space-y-4">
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

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card className="shadow-md">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <FileCheck className="h-5 w-5 text-primary" />
                        Knowledge Base
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Upload a .txt file with specific SEO instructions or content guidelines.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Input
                            id="knowledgeFile"
                            type="file"
                            accept=".txt"
                            className="hidden"
                            onChange={handleKnowledgeFileChange}
                            ref={knowledgeFileRef}
                          />
                          <Button variant="outline" size="icon" asChild className="flex-shrink-0">
                            <label htmlFor="knowledgeFile" className="cursor-pointer flex items-center justify-center w-full h-full">
                              <Upload className="h-4 w-4" />
                            </label>
                          </Button>
                          <span className="text-xs text-muted-foreground flex-1 min-w-0 truncate" title={knowledgeFileName || 'No file chosen'}>
                            {knowledgeFileName || 'No file chosen'}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Max 5MB. For SEO instructions, keywords, or content guidelines.
                        </p>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="shadow-md">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <ListChecks className="h-5 w-5 text-primary" />
                        Brand Guidelines
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Upload a .txt file with compliance rules, do's & don'ts for your brand.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Input
                            id="brandFile"
                            type="file"
                            accept=".txt"
                            className="hidden"
                            onChange={handleBrandGuidelinesFileChange}
                            ref={brandFileRef}
                          />
                          <Button variant="outline" size="icon" asChild className="flex-shrink-0">
                            <label htmlFor="brandFile" className="cursor-pointer flex items-center justify-center w-full h-full">
                              <Upload className="h-4 w-4" />
                            </label>
                          </Button>
                          <span className="text-xs text-muted-foreground flex-1 min-w-0 truncate" title={brandGuidelinesFileName || 'No file chosen'}>
                            {brandGuidelinesFileName || 'No file chosen'}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Max 5MB. For compliance, brand voice, or other specific requirements.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
                 <Button type="submit" className="w-full bg-primary hover:bg-primary/90" disabled={allOperationsDisabled}>
                    {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                    Generate Blog
                  </Button>
              </form>
            </Tabs>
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
