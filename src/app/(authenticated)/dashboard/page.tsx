
"use client";

import { useState, useRef, useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { generateBlogPost, type GenerateBlogPostInput } from "@/ai/flows/generate-blog-post";
import { analyzeContentAuthenticity } from "@/ai/flows/analyze-content-authenticity";
import { estimateRankingPotential } from "@/ai/flows/estimate-ranking-potential";
import { Loader2, FileText, Bold, Italic, Underline, List, ListOrdered, Pilcrow, Undo, Redo, Copy, Save, BarChartHorizontalBig, ShieldCheck, Wand2, Settings2, RotateCcw } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";

const blogWriterSchema = z.object({
  blogTitle: z.string().min(1, "Blog title is required"),
  primaryKeyword: z.string().min(1, "Primary keyword is required"),
  secondaryKeyword: z.string().min(1, "Secondary keyword is required"),
  tone: z.enum(['Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Storytelling', 'Academic', 'Empathetic']),
  targetWordCount: z.coerce.number().min(50, "Target word count must be at least 50"),
  referenceBlogUrl1: z.string().url().optional().or(z.literal('')),
  referenceBlogUrl2: z.string().url().optional().or(z.literal('')),
  referenceBlogUrl3: z.string().url().optional().or(z.literal('')),
  knowledgeBase: z.instanceof(FileList)
    .transform(val => (val.length > 0 ? val.item(0) : null))
    .nullable()
    .optional(),
  brandGuidelines: z.instanceof(FileList)
    .transform(val => (val.length > 0 ? val.item(0) : null))
    .nullable()
    .optional(),
});

type BlogWriterFormValues = z.infer<typeof blogWriterSchema>;

const TONES: BlogWriterFormValues['tone'][] = ['Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Storytelling', 'Academic', 'Empathetic'];

export default function AiBlogWriterPage() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [generatedContent, setGeneratedContent] = useState({
    metaTitle: "",
    metaDescription: "",
    blogPostContent: "",
  });
  const [wordCount, setWordCount] = useState(0);
  const [aiScore, setAiScore] = useState<number | null>(null);
  const [aiScoreJustification, setAiScoreJustification] = useState<string | null>(null);
  const [plagiarismScore, setPlagiarismScore] = useState<number | null>(null);
  const [seoScore, setSeoScore] = useState<{ score: number; justification: string; positivePoints: string[]; areasForImprovement: string[] } | null>(null);
  
  const contentEditableRef = useRef<HTMLDivElement>(null);

  const form = useForm<BlogWriterFormValues>({
    resolver: zodResolver(blogWriterSchema),
    defaultValues: {
      tone: 'Informative',
      targetWordCount: 1000,
    },
  });

  useEffect(() => {
    if (contentEditableRef.current) {
      const text = contentEditableRef.current.innerText || "";
      setWordCount(text.trim().split(/\s+/).filter(Boolean).length);
    }
  }, [generatedContent.blogPostContent]);


  const handleGenerateBlog = async (values: BlogWriterFormValues) => {
    setIsLoading(true);
    setGeneratedContent({ metaTitle: "", metaDescription: "", blogPostContent: ""});
    setAiScore(null); setPlagiarismScore(null); setSeoScore(null);

    try {
      let knowledgeBaseContent: string | undefined;
      let brandGuidelinesContent: string | undefined;

      if (values.knowledgeBase) {
        knowledgeBaseContent = await values.knowledgeBase.text();
      }
      if (values.brandGuidelines) {
        brandGuidelinesContent = await values.brandGuidelines.text();
      }

      const referenceBlogUrls = [values.referenceBlogUrl1, values.referenceBlogUrl2, values.referenceBlogUrl3].filter(url => url && url.trim() !== '') as string[];
      
      const input: GenerateBlogPostInput = {
        blogTitle: values.blogTitle,
        primaryKeyword: values.primaryKeyword,
        secondaryKeyword: values.secondaryKeyword,
        tone: values.tone,
        targetWordCount: values.targetWordCount,
        referenceBlogUrls: referenceBlogUrls.length > 0 ? referenceBlogUrls : undefined,
        knowledgeBase: knowledgeBaseContent,
        brandGuidelines: brandGuidelinesContent,
      };

      const result = await generateBlogPost(input);
      setGeneratedContent(result);
      if (contentEditableRef.current) {
        contentEditableRef.current.innerHTML = result.blogPostContent;
      }
      toast({ title: "Blog Post Generated", description: "Your blog post has been successfully generated." });
    } catch (error) {
      console.error("Error generating blog post:", error);
      toast({ title: "Error", description: "Failed to generate blog post.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleContentChange = () => {
    if (contentEditableRef.current) {
      const text = contentEditableRef.current.innerText || "";
      setWordCount(text.trim().split(/\s+/).filter(Boolean).length);
      setGeneratedContent(prev => ({...prev, blogPostContent: contentEditableRef.current?.innerHTML || ""}));
    }
  };

  const execCommand = (command: string, value?: string) => {
    document.execCommand(command, false, value);
    handleContentChange();
    contentEditableRef.current?.focus();
  };
  
  const handleCheckAiScore = async () => {
    if (!contentEditableRef.current?.innerText) {
      toast({ title: "Error", description: "No content to analyze.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      const result = await analyzeContentAuthenticity({ content: contentEditableRef.current.innerText });
      setAiScore(result.score);
      setAiScoreJustification(result.justification);
      toast({ title: "AI Content Score", description: `Likelihood of AI generation: ${result.score}%` });
    } catch (error) {
      toast({ title: "Error", description: "Failed to check AI score.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCheckPlagiarismScore = () => {
    // Simulated
    setIsLoading(true);
    setTimeout(() => {
      const score = Math.floor(Math.random() * 10) + 1; // Random low percentage
      setPlagiarismScore(score);
      toast({ title: "Plagiarism Score", description: `Simulated plagiarism: ${score}%` });
      setIsLoading(false);
    }, 1000);
  };

  const handleCheckSeoScore = async () => {
    if (!contentEditableRef.current?.innerHTML || !generatedContent.metaTitle || !form.getValues("primaryKeyword")) {
      toast({ title: "Error", description: "Missing content, meta title, or primary keyword for SEO analysis.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      const result = await estimateRankingPotential({
        blogHtml: contentEditableRef.current.innerHTML,
        primaryKeyword: form.getValues("primaryKeyword"),
        metaTitle: generatedContent.metaTitle,
        metaDescription: generatedContent.metaDescription,
        targetWordCount: form.getValues("targetWordCount"),
      });
      setSeoScore(result);
      toast({ title: "On-Page SEO Score", description: `Score: ${result.score}/100` });
    } catch (error) {
      toast({ title: "Error", description: "Failed to check SEO score.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleCopyToClipboard = () => {
    if (contentEditableRef.current?.innerText) {
      navigator.clipboard.writeText(contentEditableRef.current.innerText)
        .then(() => toast({ title: "Copied!", description: "Blog content copied to clipboard." }))
        .catch(() => toast({ title: "Error", description: "Failed to copy content.", variant: "destructive" }));
    }
  };
  
  // Placeholder for save to Firestore
  const handleSaveContent = () => {
    toast({ title: "Save Content", description: "Save functionality to be implemented." });
  };
  
  const handleHumanize = () => toast({ title: "Humanize Content", description: "Humanize functionality to be implemented."});
  const handleRewrite = () => toast({ title: "Rewrite Content", description: "Rewrite functionality to be implemented."});


  return (
    <div className="container mx-auto py-8">
      <Card className="mb-8 shadow-lg">
        <CardHeader>
          <CardTitle className="font-headline text-2xl">AI Blog Writer</CardTitle>
          <CardDescription>Generate compelling blog posts with the power of AI.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(handleGenerateBlog)} className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <Label htmlFor="blogTitle">Blog Title</Label>
                <Input id="blogTitle" {...form.register("blogTitle")} placeholder="e.g., The Future of AI in Marketing" />
                {form.formState.errors.blogTitle && <p className="text-sm text-destructive">{form.formState.errors.blogTitle.message}</p>}
              </div>
              <div>
                <Label htmlFor="primaryKeyword">Primary Keyword</Label>
                <Input id="primaryKeyword" {...form.register("primaryKeyword")} placeholder="e.g., AI Marketing" />
                {form.formState.errors.primaryKeyword && <p className="text-sm text-destructive">{form.formState.errors.primaryKeyword.message}</p>}
              </div>
              <div>
                <Label htmlFor="secondaryKeyword">Secondary Keyword</Label>
                <Input id="secondaryKeyword" {...form.register("secondaryKeyword")} placeholder="e.g., Artificial Intelligence Content" />
                {form.formState.errors.secondaryKeyword && <p className="text-sm text-destructive">{form.formState.errors.secondaryKeyword.message}</p>}
              </div>
              <div>
                <Label htmlFor="tone">Tone</Label>
                <Controller
                  name="tone"
                  control={form.control}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <SelectTrigger><SelectValue placeholder="Select tone" /></SelectTrigger>
                      <SelectContent>
                        {TONES.map(tone => <SelectItem key={tone} value={tone}>{tone}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div>
                <Label htmlFor="targetWordCount">Target Word Count</Label>
                <Input id="targetWordCount" type="number" {...form.register("targetWordCount")} placeholder="e.g., 1500" />
                {form.formState.errors.targetWordCount && <p className="text-sm text-destructive">{form.formState.errors.targetWordCount.message}</p>}
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <Label htmlFor="referenceBlogUrl1">Reference Blog URL 1 (Optional)</Label>
                <Input id="referenceBlogUrl1" {...form.register("referenceBlogUrl1")} placeholder="https://example.com/blog1"/>
                {form.formState.errors.referenceBlogUrl1 && <p className="text-sm text-destructive">{form.formState.errors.referenceBlogUrl1.message}</p>}
              </div>
               <div>
                <Label htmlFor="referenceBlogUrl2">Reference Blog URL 2 (Optional)</Label>
                <Input id="referenceBlogUrl2" {...form.register("referenceBlogUrl2")} placeholder="https://example.com/blog2"/>
                 {form.formState.errors.referenceBlogUrl2 && <p className="text-sm text-destructive">{form.formState.errors.referenceBlogUrl2.message}</p>}
              </div>
               <div>
                <Label htmlFor="referenceBlogUrl3">Reference Blog URL 3 (Optional)</Label>
                <Input id="referenceBlogUrl3" {...form.register("referenceBlogUrl3")} placeholder="https://example.com/blog3"/>
                 {form.formState.errors.referenceBlogUrl3 && <p className="text-sm text-destructive">{form.formState.errors.referenceBlogUrl3.message}</p>}
              </div>
              <div>
                <Label htmlFor="knowledgeBase">Knowledge Base (.txt, Optional)</Label>
                <Input id="knowledgeBase" type="file" accept=".txt" {...form.register("knowledgeBase")} />
                 {form.formState.errors.knowledgeBase && <p className="text-sm text-destructive">{form.formState.errors.knowledgeBase.message}</p>}
              </div>
              <div>
                <Label htmlFor="brandGuidelines">Brand Guidelines (.txt, Optional)</Label>
                <Input id="brandGuidelines" type="file" accept=".txt" {...form.register("brandGuidelines")} />
                {form.formState.errors.brandGuidelines && <p className="text-sm text-destructive">{form.formState.errors.brandGuidelines.message}</p>}
              </div>
            </div>
            <div className="md:col-span-2">
              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Generate Blog"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      { (generatedContent.blogPostContent || generatedContent.metaTitle || generatedContent.metaDescription) && (
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="font-headline text-xl">Generated Content</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <Label htmlFor="metaTitleGenerated">Meta Title</Label>
              <Input id="metaTitleGenerated" value={generatedContent.metaTitle} onChange={(e) => setGeneratedContent(p => ({...p, metaTitle: e.target.value}))} placeholder="Generated Meta Title" />
            </div>
            <div>
              <Label htmlFor="metaDescriptionGenerated">Meta Description</Label>
              <Textarea id="metaDescriptionGenerated" value={generatedContent.metaDescription} onChange={(e) => setGeneratedContent(p => ({...p, metaDescription: e.target.value}))} placeholder="Generated Meta Description" rows={3} />
            </div>
            
            <div>
              <Label>Blog Content (Word Count: {wordCount})</Label>
              <div className="mt-1 border rounded-md shadow-sm">
                <div className="flex items-center gap-1 p-2 border-b bg-muted rounded-t-md overflow-x-auto">
                  <Button variant="ghost" size="icon" onClick={() => execCommand('bold')} title="Bold"><Bold size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('italic')} title="Italic"><Italic size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('underline')} title="Underline"><Underline size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'H2')} title="Heading 2">H2</Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'H3')} title="Heading 3">H3</Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('insertUnorderedList')} title="Unordered List"><List size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('insertOrderedList')} title="Ordered List"><ListOrdered size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'p')} title="Paragraph"><Pilcrow size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('undo')} title="Undo"><Undo size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('redo')} title="Redo"><Redo size={18}/></Button>
                </div>
                <ScrollArea className="h-[400px]">
                <div
                  ref={contentEditableRef}
                  contentEditable
                  onInput={handleContentChange}
                  className="prose prose-sm dark:prose-invert max-w-none p-4 focus:outline-none min-h-[200px] "
                  dangerouslySetInnerHTML={{ __html: generatedContent.blogPostContent }}
                />
                </ScrollArea>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 mt-4">
              <Button variant="outline" onClick={handleHumanize} disabled={isLoading || !generatedContent.blogPostContent}><Wand2 className="mr-2 h-4 w-4" />Humanize</Button>
              <Button variant="outline" onClick={handleRewrite} disabled={isLoading || !generatedContent.blogPostContent}><Settings2 className="mr-2 h-4 w-4" />Rewrite</Button>
              <Button variant="outline" onClick={() => form.handleSubmit(handleGenerateBlog)()} disabled={isLoading}><RotateCcw className="mr-2 h-4 w-4" />Regenerate</Button>
            </div>


            <div className="mt-6 space-y-4">
              <h3 className="font-semibold text-lg font-headline">Analysis & Scores</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base font-medium flex items-center justify-between">
                      AI Content Score <Button variant="ghost" size="sm" onClick={handleCheckAiScore} disabled={isLoading || !generatedContent.blogPostContent}><ShieldCheck className="mr-1 h-4 w-4"/>Check</Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {aiScore !== null ? (
                      <>
                        <Progress value={aiScore} className="w-full h-3 mb-1" />
                        <p className="text-2xl font-bold text-center">{aiScore}%</p>
                        {aiScoreJustification && <p className="text-xs text-muted-foreground mt-1">{aiScoreJustification}</p>}
                      </>
                    ) : <p className="text-sm text-muted-foreground">Click check to see score.</p>}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base font-medium flex items-center justify-between">
                      Plagiarism Score <Button variant="ghost" size="sm" onClick={handleCheckPlagiarismScore} disabled={isLoading || !generatedContent.blogPostContent}><FileText className="mr-1 h-4 w-4"/>Check</Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                     {plagiarismScore !== null ? (
                      <>
                        <Progress value={plagiarismScore} className="w-full h-3 mb-1" />
                        <p className="text-2xl font-bold text-center">{plagiarismScore}%</p>
                        <p className="text-xs text-muted-foreground mt-1">(Simulated)</p>
                      </>
                    ) : <p className="text-sm text-muted-foreground">Click check to see score.</p>}
                  </CardContent>
                </Card>
                <Card className="md:col-span-2 lg:col-span-1">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base font-medium flex items-center justify-between">
                      On-Page SEO Score <Button variant="ghost" size="sm" onClick={handleCheckSeoScore} disabled={isLoading || !generatedContent.blogPostContent}><BarChartHorizontalBig className="mr-1 h-4 w-4"/>Check</Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {seoScore !== null ? (
                       <>
                        <Progress value={seoScore.score} className="w-full h-3 mb-1" />
                        <p className="text-2xl font-bold text-center">{seoScore.score}/100</p>
                        {/* <p className="text-xs text-muted-foreground mt-1">{seoScore.justification}</p> */}
                       </>
                    ) : <p className="text-sm text-muted-foreground">Click check to see score.</p>}
                  </CardContent>
                </Card>
              </div>
              {seoScore && (
                <Card>
                  <CardHeader><CardTitle className="text-md font-medium">SEO Details</CardTitle></CardHeader>
                  <CardContent className="text-sm space-y-2">
                    <p><strong>Justification:</strong> {seoScore.justification}</p>
                    <div><strong>Positive Points:</strong> <ul className="list-disc list-inside ml-4">{seoScore.positivePoints.map((p,i) => <li key={i}>{p}</li>)}</ul></div>
                    <div><strong>Areas for Improvement:</strong> <ul className="list-disc list-inside ml-4">{seoScore.areasForImprovement.map((p,i) => <li key={i}>{p}</li>)}</ul></div>
                  </CardContent>
                </Card>
              )}
            </div>
          </CardContent>
          <CardFooter className="gap-2">
            <Button variant="outline" onClick={handleCopyToClipboard} disabled={!generatedContent.blogPostContent}><Copy className="mr-2 h-4 w-4" />Copy Text</Button>
            <Button onClick={handleSaveContent} disabled={!generatedContent.blogPostContent}><Save className="mr-2 h-4 w-4" />Save Content</Button>
          </CardFooter>
        </Card>
      )}
    </div>
  );
}

    