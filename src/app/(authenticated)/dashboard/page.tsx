
"use client";

import { useState, useRef, useEffect, ChangeEvent } from "react";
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
import { 
  Loader2, FileText, Bold, Italic, Underline, List, ListOrdered, Pilcrow, Undo, Redo, Copy, Save, 
  BarChartHorizontalBig, ShieldCheck, Wand2, Settings2, RotateCcw, Info, UploadCloud, Strikethrough, Heading1, Heading2, Heading3, Heading4, Link as LinkIcon, Link2Off, QuoteIcon, RemoveFormattingIcon
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const blogWriterSchema = z.object({
  blogTitle: z.string().min(1, "Blog title is required"),
  primaryKeyword: z.string().min(1, "Primary keyword is required"),
  secondaryKeyword: z.string().min(1, "Secondary keyword is required"),
  tone: z.enum(['Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Storytelling', 'Academic', 'Empathetic']),
  targetWordCount: z.coerce.number().min(50, "Target word count must be at least 50"),
  referenceBlogUrl1: z.string().url().optional().or(z.literal('')),
  referenceBlogUrl2: z.string().url().optional().or(z.literal('')),
  referenceBlogUrl3: z.string().url().optional().or(z.literal('')),
  knowledgeBase: z.custom<File | null>((val) => val === null || val === undefined || (val instanceof FileList && val.length === 0) || val instanceof File, "Invalid file").optional().nullable(),
  brandGuidelines: z.custom<File | null>((val) => val === null || val === undefined || (val instanceof FileList && val.length === 0) || val instanceof File, "Invalid file").optional().nullable(),
});

type BlogWriterFormValues = z.infer<typeof blogWriterSchema>;

const TONES: BlogWriterFormValues['tone'][] = ['Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Storytelling', 'Academic', 'Empathetic'];

const MAX_META_TITLE_LENGTH = 70;
const MAX_META_DESC_LENGTH = 160;

interface FileUploadBoxProps {
  id: string;
  title: string;
  description: string;
  fileInfo: string;
  icon: React.ElementType;
  fileName: string | null;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  accept?: string;
  error?: string;
}

const FileUploadBox: React.FC<FileUploadBoxProps> = ({ id, title, description, fileInfo, icon: Icon, fileName, onFileChange, accept, error }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className="border-2 border-dashed border-muted-foreground/50 rounded-lg p-6 text-center cursor-pointer hover:border-primary transition-colors h-full flex flex-col justify-center items-center bg-muted/20"
      onClick={() => fileInputRef.current?.click()}
    >
      <Icon className="h-10 w-10 text-primary mb-3" />
      <h4 className="text-lg font-semibold mb-1">{title}</h4>
      <p className="text-xs text-muted-foreground mb-2">{description}</p>
      <input
        type="file"
        id={id}
        ref={fileInputRef}
        onChange={onFileChange}
        className="hidden"
        accept={accept || ".txt"}
      />
      <p className="text-xs text-muted-foreground mt-1">
        {fileName ? `Selected: ${fileName}` : "No file chosen"}
      </p>
      <p className="text-xs text-muted-foreground/80">{fileInfo}</p>
      {error && <p className="text-xs text-destructive mt-1">{error}</p>}
    </div>
  );
};


export default function AiBlogWriterPage() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [generatedContent, setGeneratedContent] = useState({
    metaTitle: "",
    metaDescription: "",
    blogPostContent: "",
  });
  const [wordCount, setWordCount] = useState(0);
  
  const [analysisStatus, setAnalysisStatus] = useState({
    aiScoreChecked: false,
    seoScoreChecked: false,
    plagiarismScoreChecked: false,
  });
  
  const [aiScore, setAiScore] = useState<number | null>(null);
  const [_aiScoreJustification, setAiScoreJustification] = useState<string | null>(null); 
  const [_plagiarismScore, setPlagiarismScore] = useState<number | null>(null); 
  const [_seoScore, setSeoScore] = useState<{ score: number; justification: string; positivePoints: string[]; areasForImprovement: string[] } | null>(null);


  const contentEditableRef = useRef<HTMLDivElement>(null);

  const [knowledgeBaseFileName, setKnowledgeBaseFileName] = useState<string | null>(null);
  const [brandGuidelinesFileName, setBrandGuidelinesFileName] = useState<string | null>(null);


  const form = useForm<BlogWriterFormValues>({
    resolver: zodResolver(blogWriterSchema),
    defaultValues: {
      tone: 'Informative',
      targetWordCount: 500,
      blogTitle: "",
      primaryKeyword: "",
      secondaryKeyword: "",
      referenceBlogUrl1: "",
      referenceBlogUrl2: "",
      referenceBlogUrl3: "",
      knowledgeBase: null,
      brandGuidelines: null,
    },
  });

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>, fieldName: "knowledgeBase" | "brandGuidelines", setFileName: (name: string | null) => void) => {
    const file = event.target.files?.[0];
    if (file) {
      form.setValue(fieldName, file as any); // Use 'as any' or ensure FileList[0] is correctly typed as File
      setFileName(file.name);
    } else {
      form.setValue(fieldName, null);
      setFileName(null);
    }
  };


  useEffect(() => {
    if (contentEditableRef.current) {
      const text = contentEditableRef.current.innerText || "";
      setWordCount(text.trim().split(/\s+/).filter(Boolean).length);
    }
  }, [generatedContent.blogPostContent]);

  const handleGenerateBlog = async (values: BlogWriterFormValues) => {
    setIsLoading(true);
    setGeneratedContent({ metaTitle: "", metaDescription: "", blogPostContent: "" });
    setAnalysisStatus({ aiScoreChecked: false, seoScoreChecked: false, plagiarismScoreChecked: false });
    setAiScore(null); set_plagiarismScore(null); set_seoScore(null);

    try {
      let knowledgeBaseContent: string | undefined;
      let brandGuidelinesContent: string | undefined;

      const knowledgeBaseFile = values.knowledgeBase instanceof File ? values.knowledgeBase : null;
      const brandGuidelinesFile = values.brandGuidelines instanceof File ? values.brandGuidelines : null;

      if (knowledgeBaseFile) {
        knowledgeBaseContent = await knowledgeBaseFile.text();
      }
      if (brandGuidelinesFile) {
        brandGuidelinesContent = await brandGuidelinesFile.text();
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
    if (command === 'createLink') {
      const url = prompt('Enter the URL:');
      if (url) {
        document.execCommand(command, false, url);
      }
    } else {
      document.execCommand(command, false, value);
    }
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
      set_aiScoreJustification(result.justification);
      setAnalysisStatus(prev => ({ ...prev, aiScoreChecked: true }));
      toast({ title: "AI Content Score Checked", description: `Likelihood of AI generation: ${result.score}%. Justification: ${result.justification}` });
    } catch (error) {
      toast({ title: "Error", description: "Failed to check AI score.", variant: "destructive" });
      setAnalysisStatus(prev => ({ ...prev, aiScoreChecked: false }));
    } finally {
      setIsLoading(false);
    }
  };

  const handleCheckPlagiarismScore = () => {
    setIsLoading(true);
    setTimeout(() => {
      const score = Math.floor(Math.random() * 10) + 1; 
      set_plagiarismScore(score);
      setAnalysisStatus(prev => ({ ...prev, plagiarismScoreChecked: true }));
      toast({ title: "Plagiarism Score Checked", description: `Simulated plagiarism: ${score}%` });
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
      set_seoScore(result);
      setAnalysisStatus(prev => ({ ...prev, seoScoreChecked: true }));
      toast({ title: "On-Page SEO Score Checked", description: `Score: ${result.score}/100. ${result.justification}` });
    } catch (error) {
      toast({ title: "Error", description: "Failed to check SEO score.", variant: "destructive" });
       setAnalysisStatus(prev => ({ ...prev, seoScoreChecked: false }));
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleCopyToClipboard = () => {
    if (contentEditableRef.current?.innerHTML) { 
      navigator.clipboard.writeText(contentEditableRef.current.innerHTML)
        .then(() => toast({ title: "Copied!", description: "Blog HTML content copied to clipboard." }))
        .catch(() => toast({ title: "Error", description: "Failed to copy content.", variant: "destructive" }));
    }
  };
  
  const handleSaveContent = () => {
     toast({ title: "Content Saved (Simulated)", description: "Blog post would be saved to database." });
  };
  
  const handleHumanize = () => toast({ title: "Humanize Content", description: "Humanize functionality to be implemented."});
  const handleRewrite = () => toast({ title: "Rewrite Content", description: "Rewrite functionality to be implemented."});

  return (
    <div className="container mx-auto py-8">
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <Card className="lg:col-span-2 shadow-lg h-fit">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Wand2 className="h-6 w-6 text-primary" />
              <CardTitle className="font-headline text-xl">Blog Generator</CardTitle>
            </div>
            <CardDescription>Fill in the details to generate your blog post.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={form.handleSubmit(handleGenerateBlog)} className="space-y-6">
              <div>
                <Label htmlFor="blogTitle">Blog Title</Label>
                <Input id="blogTitle" {...form.register("blogTitle")} placeholder="e.g., The Future of AI Writing" />
                {form.formState.errors.blogTitle && <p className="text-sm text-destructive mt-1">{form.formState.errors.blogTitle.message}</p>}
              </div>
              <div>
                <Label htmlFor="primaryKeyword">Primary Keyword</Label>
                <Input id="primaryKeyword" {...form.register("primaryKeyword")} placeholder="e.g., AI writing tools" />
                {form.formState.errors.primaryKeyword && <p className="text-sm text-destructive mt-1">{form.formState.errors.primaryKeyword.message}</p>}
              </div>
              <div>
                <Label htmlFor="secondaryKeyword">Secondary Keyword</Label>
                <Input id="secondaryKeyword" {...form.register("secondaryKeyword")} placeholder="e.g., content creation" />
                {form.formState.errors.secondaryKeyword && <p className="text-sm text-destructive mt-1">{form.formState.errors.secondaryKeyword.message}</p>}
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
                <Input id="targetWordCount" type="number" {...form.register("targetWordCount")} placeholder="500" />
                {form.formState.errors.targetWordCount && <p className="text-sm text-destructive mt-1">{form.formState.errors.targetWordCount.message}</p>}
              </div>
              
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Label>Reference Blogs (Optional)</Label>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild><Button variant="ghost" size="icon" className="h-5 w-5 p-0"><Info className="h-4 w-4 text-muted-foreground" /></Button></TooltipTrigger>
                      <TooltipContent><p>Provide URLs of blogs for structural or stylistic inspiration.</p></TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                <Input {...form.register("referenceBlogUrl1")} placeholder="Reference URL 1: https://example.com/blog-post-1"/>
                {form.formState.errors.referenceBlogUrl1 && <p className="text-sm text-destructive mt-1">{form.formState.errors.referenceBlogUrl1.message}</p>}
                <Input {...form.register("referenceBlogUrl2")} placeholder="Reference URL 2: https://example.com/blog-post-2"/>
                 {form.formState.errors.referenceBlogUrl2 && <p className="text-sm text-destructive mt-1">{form.formState.errors.referenceBlogUrl2.message}</p>}
                <Input {...form.register("referenceBlogUrl3")} placeholder="Reference URL 3: https://example.com/blog-post-3"/>
                 {form.formState.errors.referenceBlogUrl3 && <p className="text-sm text-destructive mt-1">{form.formState.errors.referenceBlogUrl3.message}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FileUploadBox
                  id="knowledgeBase"
                  title="Knowledge Base"
                  description="Upload a .txt file with specific SEO instructions or content guidelines."
                  fileInfo="Max 5MB. For SEO, keywords, guidelines."
                  icon={UploadCloud}
                  fileName={knowledgeBaseFileName}
                  onFileChange={(e) => handleFileChange(e, "knowledgeBase", setKnowledgeBaseFileName)}
                  error={form.formState.errors.knowledgeBase?.message}
                />
                <FileUploadBox
                  id="brandGuidelines"
                  title="Brand Guidelines"
                  description="Upload a .txt file with compliance rules, do's & don'ts for your brand."
                  fileInfo="Max 5MB. For compliance, brand voice."
                  icon={UploadCloud}
                  fileName={brandGuidelinesFileName}
                  onFileChange={(e) => handleFileChange(e, "brandGuidelines", setBrandGuidelinesFileName)}
                  error={form.formState.errors.brandGuidelines?.message}
                />
              </div>
              
              <Button type="submit" className="w-full bg-primary hover:bg-primary/90 text-primary-foreground" disabled={isLoading}>
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Generate Blog"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3 shadow-lg">
          <CardHeader>
            <CardTitle className="font-headline text-xl">Generated Content</CardTitle>
            <CardDescription>Review and edit your AI-generated blog post and meta tags below.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <Label htmlFor="metaTitleGenerated">Meta Title</Label>
              <Input 
                id="metaTitleGenerated" 
                value={generatedContent.metaTitle} 
                onChange={(e) => setGeneratedContent(p => ({...p, metaTitle: e.target.value.slice(0, MAX_META_TITLE_LENGTH)}))} 
                placeholder="Generated Meta Title will appear here..." 
              />
              <p className="text-xs text-muted-foreground text-right mt-1">{generatedContent.metaTitle.length}/{MAX_META_TITLE_LENGTH} characters</p>
            </div>
            <div>
              <Label htmlFor="metaDescriptionGenerated">Meta Description</Label>
              <Textarea 
                id="metaDescriptionGenerated" 
                value={generatedContent.metaDescription} 
                onChange={(e) => setGeneratedContent(p => ({...p, metaDescription: e.target.value.slice(0, MAX_META_DESC_LENGTH)}))} 
                placeholder="Generated Meta Description will appear here..." 
                rows={3} 
              />
              <p className="text-xs text-muted-foreground text-right mt-1">{generatedContent.metaDescription.length}/{MAX_META_DESC_LENGTH} characters</p>
            </div>
            
            <div>
              <Label>Blog Content</Label>
              <div className="mt-1 border rounded-md shadow-sm">
                <div className="flex flex-wrap items-center gap-1 p-2 border-b bg-muted rounded-t-md overflow-x-auto">
                  <Button variant="ghost" size="icon" onClick={() => execCommand('undo')} title="Undo"><Undo size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('redo')} title="Redo"><Redo size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('bold')} title="Bold"><Bold size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('italic')} title="Italic"><Italic size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('underline')} title="Underline"><Underline size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('strikeThrough')} title="Strikethrough"><Strikethrough size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'H1')} title="Heading 1"><Heading1 size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'H2')} title="Heading 2"><Heading2 size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'H3')} title="Heading 3"><Heading3 size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'H4')} title="Heading 4"><Heading4 size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'p')} title="Paragraph"><Pilcrow size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('insertUnorderedList')} title="Unordered List"><List size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('insertOrderedList')} title="Ordered List"><ListOrdered size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('formatBlock', 'blockquote')} title="Quote"><QuoteIcon size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('createLink')} title="Insert Link"><LinkIcon size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('unlink')} title="Unlink"><Link2Off size={18}/></Button>
                  <Button variant="ghost" size="icon" onClick={() => execCommand('removeFormat')} title="Clear Formatting"><RemoveFormattingIcon size={18}/></Button>
                </div>
                <ScrollArea className="h-[300px] sm:h-[400px]">
                <div
                  ref={contentEditableRef}
                  contentEditable
                  onInput={handleContentChange}
                  className="prose prose-sm dark:prose-invert max-w-none p-4 focus:outline-none min-h-[200px]"
                  dangerouslySetInnerHTML={{ __html: generatedContent.blogPostContent }}
                />
                </ScrollArea>
                <div className="text-xs text-muted-foreground text-right p-2 border-t">
                  Word Count: {wordCount}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-2 mt-4">
              <Button variant="outline" onClick={() => form.handleSubmit(handleGenerateBlog)()} disabled={isLoading} className="flex-1 sm:flex-none">
                <RotateCcw className="mr-2 h-4 w-4" />Regenerate
              </Button>
              <Button onClick={handleCopyToClipboard} disabled={!generatedContent.blogPostContent || isLoading} className="flex-1 sm:flex-none bg-green-600 hover:bg-green-700 text-white">
                <Copy className="mr-2 h-4 w-4" />Copy to Clipboard
              </Button>
            </div>


            <div className="mt-6 space-y-4">
               <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Button 
                  onClick={handleHumanize} 
                  disabled={isLoading || !generatedContent.blogPostContent}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Wand2 className="mr-2 h-4 w-4" />Humanize it
                </Button>
                <Button 
                  onClick={handleRewrite} 
                  disabled={isLoading || !generatedContent.blogPostContent}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Settings2 className="mr-2 h-4 w-4" />Rewrite (Plagiarism-Free)
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Button variant={analysisStatus.aiScoreChecked ? "default" : "outline"} onClick={handleCheckAiScore} disabled={isLoading || !generatedContent.blogPostContent} className="w-full justify-start text-left">
                  <ShieldCheck className={cn("mr-2 h-4 w-4", analysisStatus.aiScoreChecked && "text-green-500")} /> Check AI Score
                </Button>
                <Button variant={analysisStatus.seoScoreChecked ? "default" : "outline"} onClick={handleCheckSeoScore} disabled={isLoading || !generatedContent.blogPostContent} className="w-full justify-start text-left">
                  <BarChartHorizontalBig className={cn("mr-2 h-4 w-4", analysisStatus.seoScoreChecked && "text-green-500")} /> Check On-Page SEO Score
                </Button>
                <Button variant={analysisStatus.plagiarismScoreChecked ? "default" : "outline"} onClick={handleCheckPlagiarismScore} disabled={isLoading || !generatedContent.blogPostContent} className="w-full justify-start text-left">
                  <FileText className={cn("mr-2 h-4 w-4", analysisStatus.plagiarismScoreChecked && "text-green-500")} /> Check Plagiarism Score
                </Button>
              </div>
              
            </div>
          </CardContent>
          <CardFooter>
            <Button onClick={handleSaveContent} disabled={!generatedContent.blogPostContent || isLoading} className="w-full bg-blue-600 hover:bg-blue-700 text-white">
              <Save className="mr-2 h-4 w-4" />Save Content
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
    

    

    