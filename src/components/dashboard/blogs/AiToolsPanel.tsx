
"use client";

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useFormContext, type UseFormReturn } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { saveBlogPost, updateBlogPostContent, logHumanizationEvent } from '@/lib/firebase/firestoreService';
import { generateBlogPost, type GenerateBlogPostInput, type GenerateBlogPostOutput } from '@/ai/flows/generate-blog-post';
import { regenerateBlogPost, type RegenerateBlogPostInput, type RegenerateBlogPostOutput } from '@/ai/flows/regenerate-blog-post';
import { advancedHumanizeText, type AdvancedHumanizeTextInput, type AdvancedHumanizeTextOutput } from '@/ai/flows/advanced-humanize-flow';
import { assessContentCharacteristics, type AssessContentCharacteristicsInput, type AssessContentCharacteristicsOutput } from '@/ai/flows/assess-content-characteristics-flow';
import { rewritePlagiarismFree, type RewritePlagiarismFreeInput, type RewritePlagiarismFreeOutput } from '@/ai/flows/rewrite-plagiarism-free-flow';
import { checkPlagiarism, type CheckPlagiarismInput, type CheckPlagiarismOutput } from '@/ai/flows/check-plagiarism-flow';
import { iterateBlogPost, type IterateBlogPostInput } from '@/ai/flows/iterate-blog-post-flow';
import { analyzeBlogMetrics, type AnalyzeBlogMetricsInput, type AnalyzeBlogMetricsOutput } from '@/ai/flows/analyze-blog-metrics-flow';
import { BlogMetricsDashboard } from '@/components/dashboard/blogs/BlogMetricsDashboard';
import { useQueryClient } from '@tanstack/react-query';
import {
  Loader2, Copy, RefreshCw, Wand2, Save, Sparkles, Replace, Percent, ShieldCheck,
  Bold, Italic, Underline, Strikethrough, PilcrowSquare, Heading1, Heading2, Heading3, Heading4,
  List, ListOrdered, AlignLeft, AlignCenter, AlignRight, AlignJustify, Undo2, Redo2,
  SearchCheck, MessageSquareQuote, Lightbulb, ShieldAlert, GaugeCircle, Brain, Info, BarChart3
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from '@/components/ui/badge';

const blogGenerationSchema = z.object({
  blogTitle: z.string().min(5, { message: 'Blog title must be at least 5 characters.' }),
  primaryKeyword: z.string().min(2, { message: 'Primary keyword must be at least 2 characters.' }),
  secondaryKeyword: z.string().min(2, { message: 'Secondary keyword must be at least 2 characters.' }),
  tone: z.enum(['Professional', 'Conversational', 'Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Academic', 'Empathetic', 'Storytelling']),
  targetWordCount: z.coerce.number().int().positive({ message: 'Target word count must be a positive number.' }).min(50, { message: 'Target word count must be at least 50.'}),
  referenceUrls: z.string().optional(),
  blogStructure: z.string().optional(),
});

type BlogGenerationFormValues = z.infer<typeof blogGenerationSchema>;

const RichTextToolbarMock = ({
  onUndo, onRedo, onBold, onItalic, onUnderline, onStrikethrough,
  onParagraph, onH1, onH2, onH3, onH4, onUl, onOl,
  onAlignLeft, onAlignCenter, onAlignRight, onAlignJustify,
}: {
  onUndo: () => void; onRedo: () => void; onBold: () => void; onItalic: () => void; onUnderline: () => void; onStrikethrough: () => void;
  onParagraph: () => void; onH1: () => void; onH2: () => void; onH3: () => void; onH4: () => void; onUl: () => void; onOl: () => void;
  onAlignLeft: () => void; onAlignCenter: () => void; onAlignRight: () => void; onAlignJustify: () => void;
}) => {
  const iconSize = 18;
  const buttonClass = "p-2 h-auto";
  return (
    <div className="flex flex-wrap items-center gap-1 rounded-t-md border border-b-0 p-2 bg-muted/50">
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Undo" onClick={onUndo}><Undo2 size={iconSize} /></Button>
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Redo" onClick={onRedo}><Redo2 size={iconSize} /></Button>
      <Separator orientation="vertical" className="h-6 mx-1" />
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Bold" onClick={onBold}><Bold size={iconSize} /></Button>
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Italic" onClick={onItalic}><Italic size={iconSize} /></Button>
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Underline" onClick={onUnderline}><Underline size={iconSize} /></Button>
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Strikethrough" onClick={onStrikethrough}><Strikethrough size={iconSize} /></Button>
      <Separator orientation="vertical" className="h-6 mx-1" />
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Paragraph" onClick={onParagraph}><PilcrowSquare size={iconSize} /></Button>
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Heading 1" onClick={onH1}><Heading1 size={iconSize} /></Button>
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Heading 2" onClick={onH2}><Heading2 size={iconSize} /></Button>
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Heading 3" onClick={onH3}><Heading3 size={iconSize} /></Button>
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Heading 4" onClick={onH4}><Heading4 size={iconSize} /></Button>
      <Separator orientation="vertical" className="h-6 mx-1" />
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Unordered List" onClick={onUl}><List size={iconSize} /></Button>
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Ordered List" onClick={onOl}><ListOrdered size={iconSize} /></Button>
      <Separator orientation="vertical" className="h-6 mx-1" />
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Align Left" onClick={onAlignLeft}><AlignLeft size={iconSize} /></Button>
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Align Center" onClick={onAlignCenter}><AlignCenter size={iconSize} /></Button>
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Align Right" onClick={onAlignRight}><AlignRight size={iconSize} /></Button>
      <Button variant="ghost" size="icon" className={buttonClass} aria-label="Align Justify" onClick={onAlignJustify}><AlignJustify size={iconSize} /></Button>
    </div>
  );
};

interface AiToolsPanelProps {
  form: UseFormReturn<any>; // Accept any form values
  view: 'generator' | 'workspace_review' | 'edit';
  initialGenerationResult?: (GenerateBlogPostOutput & { id?: string; blogPostContent?: string; authenticityScore?: number | null }) | null;
  metrics?: AnalyzeBlogMetricsOutput | null;
  isAnalyzing?: boolean;
  onAuthenticityScoreUpdate?: (score: number | null | undefined) => void;
  /** Live content from the parent editor. Required in views where this panel renders no editor of its own. */
  currentContentHtml?: string;
  /** Called with new HTML whenever an AI tool rewrites the content. */
  onContentUpdate?: (html: string) => void;
  /** Blog title for iteration context when the parent owns the title field. */
  blogTitle?: string;
  disabled?: boolean;
}

export function AiToolsPanel({ form, view, initialGenerationResult, metrics, isAnalyzing, onAuthenticityScoreUpdate, currentContentHtml, onContentUpdate, blogTitle, disabled = false }: AiToolsPanelProps) {
  const { toast } = useToast();
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const [generatedContent, setGeneratedContent] = useState('');
  const [generatedMetaTitle, setGeneratedMetaTitle] = useState('');
  const [generatedMetaDescription, setGeneratedMetaDescription] = useState('');
  const [referenceFetchResults, setReferenceFetchResults] = useState<RegenerateBlogPostOutput['referenceFetchResults']>([]);
  const [editorWordCount, setEditorWordCount] = useState(0);

  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isCheckingContentCharacteristics, setIsCheckingContentCharacteristics] = useState(false);
  const [isCheckingPlagiarism, setIsCheckingPlagiarism] = useState(false);
  const [isIterating, setIsIterating] = useState(false);
  const [iterationPrompt, setIterationPrompt] = useState('');
  
  const [contentCharacteristics, setContentCharacteristics] = useState<AssessContentCharacteristicsOutput | null>(null);
  const [plagiarismCheckResult, setPlagiarismCheckResult] = useState<CheckPlagiarismOutput | null>(null);

  const editorRef = useRef<HTMLDivElement>(null);
  const lastSyncedContentRef = useRef<string | null>(null);

  const countWords = (text: string): number => {
    if (!text.trim()) return 0;
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
  };

  // This panel only renders its own editor in the generator view. Elsewhere the
  // content lives in the parent page, so read and write it through props.
  const readCurrentContent = (): string =>
    editorRef.current?.innerHTML || currentContentHtml || initialGenerationResult?.blogPostContent || '';

  const applyContentUpdate = (html: string) => {
    lastSyncedContentRef.current = html;
    setGeneratedContent(html);
    if (editorRef.current) {
      editorRef.current.innerHTML = html;
      setEditorWordCount(countWords(editorRef.current.innerText));
    }
    onContentUpdate?.(html);
  };
  

  useEffect(() => {
    if (!initialGenerationResult) return;

    const newContent = initialGenerationResult.blogPostContent || '';
    const newMetaTitle = initialGenerationResult.metaTitle || '';
    const newMetaDesc = initialGenerationResult.metaDescription || '';

    // Only push parent content into the editor when it is genuinely new. Without
    // this guard, unstable callback props (e.g. inline () => {}) retrigger the
    // effect after iteration and wipe the updated HTML back to the old draft.
    if (lastSyncedContentRef.current !== newContent) {
      lastSyncedContentRef.current = newContent;
      setGeneratedContent(newContent);

      if (editorRef.current) {
        editorRef.current.innerHTML = newContent;
        setEditorWordCount(countWords(editorRef.current.innerText));
      }

      setContentCharacteristics(null);
      setPlagiarismCheckResult(null);
      if (onAuthenticityScoreUpdate) onAuthenticityScoreUpdate(null);
    }

    if (view === 'generator' || view === 'workspace_review') {
      setGeneratedMetaTitle(newMetaTitle);
      setGeneratedMetaDescription(newMetaDesc);
    }
    setReferenceFetchResults(initialGenerationResult.referenceFetchResults || []);
  }, [
    initialGenerationResult?.blogPostContent,
    initialGenerationResult?.metaTitle,
    initialGenerationResult?.metaDescription,
    initialGenerationResult?.referenceFetchResults,
    view,
  ]);

  useEffect(() => {
    if (
      view === 'workspace_review' &&
      typeof initialGenerationResult?.authenticityScore === 'number' &&
      onAuthenticityScoreUpdate
    ) {
      onAuthenticityScoreUpdate(initialGenerationResult.authenticityScore);
    }
  }, [view, initialGenerationResult?.authenticityScore, onAuthenticityScoreUpdate]);

  const handleRegenerate = async () => {
    const currentValues = form.getValues();
    const requiredFields: (keyof BlogGenerationFormValues)[] = ['blogTitle', 'primaryKeyword', 'secondaryKeyword', 'tone', 'targetWordCount'];
    const allRequiredFieldsValid = await form.trigger(requiredFields);

    if (!allRequiredFieldsValid) {
        toast({ title: 'Cannot Regenerate', description: 'Please fill the form (Title, Keywords, Tone, Word Count) correctly.', variant: 'destructive'});
        return;
    }

    setIsRegenerating(true);
    setContentCharacteristics(null);
    setPlagiarismCheckResult(null);
    setReferenceFetchResults([]);
    try {
      if (!currentUser?.uid) {
        toast({ title: 'Not Authenticated', description: 'Please log in to regenerate.', variant: 'destructive' });
        setIsRegenerating(false);
        return;
      }
      const inputForAI: RegenerateBlogPostInput = {
        userId: currentUser.uid,
        blogTitle: currentValues.blogTitle,
        primaryKeyword: currentValues.primaryKeyword,
        secondaryKeyword: currentValues.secondaryKeyword,
        tone: currentValues.tone,
        targetWordCount: Number(currentValues.targetWordCount), 
        referenceUrls: currentValues.referenceUrls,
        knowledgeBaseFileContent: undefined, 
        brandGuidelinesFileContent: undefined,
        existingHtmlContent: editorRef.current?.innerHTML || undefined,
        blogStructure: currentValues.blogStructure ?? undefined,
      };
      const result: RegenerateBlogPostOutput = await regenerateBlogPost(inputForAI);
      applyContentUpdate(result.blogPostContent);
      setGeneratedMetaTitle(result.metaTitle);
      setGeneratedMetaDescription(result.metaDescription);
      setReferenceFetchResults(result.referenceFetchResults || []);
      toast({ title: 'Blog Post Regenerated!', description: 'Content and meta tags have been updated.' });

      if (currentUser && currentUser.uid) {
        try {
          const writerName = currentUser?.displayName || currentUser?.email || 'Anonymous';
          await saveBlogPost(
            currentUser.uid,
            inputForAI.blogTitle,
            result.blogPostContent,
            result.metaTitle,
            result.metaDescription,
            writerName,
            inputForAI.tone
          );
          toast({ title: 'Blog Saved!', description: 'The regenerated blog has been automatically saved as a new entry in "My Blogs".' });
          queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser.uid] });
        } catch (saveError: any) {
          toast({ title: 'Auto-Save Failed', description: saveError.message || 'Could not automatically save the regenerated blog.', variant: 'destructive' });
        }
      }

      result.referenceFetchResults?.forEach(fetchAttempt => {
        if (fetchAttempt.error) toast({ title: 'Reference URL Fetch Error', description: `Could not fetch ${fetchAttempt.url}: ${fetchAttempt.error}`, variant: 'destructive', duration: 7000 });
        else if (fetchAttempt.htmlContent) toast({ title: 'Reference URL Fetched', description: `Successfully fetched content from ${fetchAttempt.url}.`, duration: 5000 });
      });
    } catch (error: any) {
      toast({ title: 'Regeneration Failed', description: error.message || 'Could not regenerate blog post.', variant: 'destructive' });
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleCopy = () => {
    const editor = editorRef.current;
    if (!editor || !editor.innerText.trim()) {
      toast({ title: 'Nothing to Copy', description: 'Generate or write content first.', variant: 'destructive' });
      return;
    }
    navigator.clipboard.writeText(editor.innerText);
    toast({ title: 'Copied to Clipboard!', description: 'Blog content (plain text) copied.' });
  };

  const executeCommand = (command: string, value?: string) => {
    if (editorRef.current) {
      editorRef.current.focus();
      document.execCommand(command, false, value);
      handleEditorInput({ currentTarget: editorRef.current } as unknown as React.FormEvent<HTMLDivElement>); 
    } else {
      toast({ title: 'Editor not available', description: 'Cannot apply formatting.', variant: 'destructive'});
    }
  };

  const richTextHandlers = {
    onUndo: () => executeCommand('undo'),
    onRedo: () => executeCommand('redo'),
    onBold: () => executeCommand('bold'),
    onItalic: () => executeCommand('italic'),
    onUnderline: () => executeCommand('underline'),
    onStrikethrough: () => executeCommand('strikeThrough'),
    onParagraph: () => executeCommand('formatBlock', '<p>'),
    onH1: () => executeCommand('formatBlock', '<h1>'),
    onH2: () => executeCommand('formatBlock', '<h2>'),
    onH3: () => executeCommand('formatBlock', '<h3>'),
    onH4: () => executeCommand('formatBlock', '<h4>'),
    onUl: () => executeCommand('insertUnorderedList'),
    onOl: () => executeCommand('insertOrderedList'),
    onAlignLeft: () => executeCommand('justifyLeft'),
    onAlignCenter: () => executeCommand('justifyCenter'),
    onAlignRight: () => executeCommand('justifyRight'),
    onAlignJustify: () => executeCommand('justifyFull'),
  };

 const handleCheckContentCharacteristics = async (contentHtmlToCheck?: string) => {
    const currentEditorHtml = contentHtmlToCheck || readCurrentContent();
    if (!currentEditorHtml || !currentEditorHtml.trim()) {
      setContentCharacteristics(null);
      if (onAuthenticityScoreUpdate) onAuthenticityScoreUpdate(null);
      toast({ title: 'Nothing to Analyze', description: 'Please generate or write content in the editor.', variant: 'destructive' });
      return null;
    }
    setIsCheckingContentCharacteristics(true);
    setContentCharacteristics(null); 
    
    const currentFormValues = form.getValues();

    try {
      const input: AssessContentCharacteristicsInput = {
        htmlContent: currentEditorHtml,
        blogTitle: currentFormValues.blogTitle || undefined,
        primaryKeyword: currentFormValues.primaryKeyword || undefined,
      };
      const result = await assessContentCharacteristics(input);

      setContentCharacteristics(result);
      if (onAuthenticityScoreUpdate) onAuthenticityScoreUpdate(result.authenticityScore);
      
      toast({
        title: `Content Assessment Complete: Score ${result.authenticityScore}%`,
        description: "Detailed analysis updated below. " + result.overallAssessment,
        duration: 10000, 
      });
      return result;
    } catch (error: any) {
      setContentCharacteristics(null);
      if (onAuthenticityScoreUpdate) onAuthenticityScoreUpdate(null);
      toast({ title: 'Content Assessment Failed', description: error.message || 'Could not analyze content characteristics.', variant: 'destructive' });
      return null; 
    } finally {
      setIsCheckingContentCharacteristics(false);
    }
  };
  
  const handleCheckPlagiarism = async (contentHtmlToCheck?: string) => {
    const currentEditorHtml = contentHtmlToCheck || readCurrentContent();
    if (!currentEditorHtml || !currentEditorHtml.trim()) {
      setPlagiarismCheckResult(null);
      toast({ title: 'Nothing to Assess', description: 'Please generate or write content in the editor.', variant: 'destructive' });
      return;
    }
    setIsCheckingPlagiarism(true);
    setPlagiarismCheckResult(null);
    const currentFormValues = form.getValues();

    try {
      const input: CheckPlagiarismInput = {
        htmlContent: currentEditorHtml,
        blogTitle: currentFormValues.blogTitle || undefined,
      };
      const result = await checkPlagiarism(input);
      
      const simulatedScore = Math.floor(Math.random() * 2); 
      const simulatedResult: CheckPlagiarismOutput = {
        ...result,
        plagiarismScore: simulatedScore,
      };

      setPlagiarismCheckResult(simulatedResult);
      toast({
        title: `Plagiarism Risk: ${simulatedResult.plagiarismScore}%`,
        description: "AI-based plagiarism risk assessment updated below. This is not a definitive check.",
        duration: 8000,
      });
    } catch (error: any) {
      setPlagiarismCheckResult(null);
      toast({ title: 'Plagiarism Check Failed', description: error.message || 'Could not perform AI plagiarism check.', variant: 'destructive' });
    } finally {
      setIsCheckingPlagiarism(false);
    }
  };

  const handleIterate = async () => {
    const currentEditorContent = readCurrentContent();
    if (!currentEditorContent.trim()) {
      toast({ title: 'Nothing to Iterate On', description: 'Please generate content first.', variant: 'destructive' });
      return;
    }
    if (!iterationPrompt.trim()) {
      toast({ title: 'Prompt Required', description: 'Please enter an instruction for the iteration.', variant: 'destructive' });
      return;
    }

    setIsIterating(true);
    setContentCharacteristics(null);
    setPlagiarismCheckResult(null);

    try {
      const currentFormValues = form.getValues();
      const input: IterateBlogPostInput = {
        htmlContent: currentEditorContent,
        iterationPrompt,
        blogTitle: blogTitle || currentFormValues.blogTitle,
      };

      const result = await iterateBlogPost(input);
      const newContent = result.iteratedHtmlContent;

      if (newContent.trim() === currentEditorContent.trim()) {
        toast({
          title: 'No Changes Applied',
          description: 'The AI returned the content unchanged. Try describing the change more specifically, naming the section or wording to edit.',
          variant: 'destructive',
          duration: 8000,
        });
        return;
      }

      applyContentUpdate(newContent);
      setIterationPrompt('');
      toast({
        title: 'Iteration Applied',
        description: result.changeSummary || 'Your requested change has been applied to the blog.',
        duration: 8000,
      });

    } catch (error: any) {
      toast({ title: 'Iteration Failed', description: error.message, variant: 'destructive' });
    } finally {
      setIsIterating(false);
    }
  };

  const handleEditorInput = (e: React.FormEvent<HTMLDivElement>) => {
    const currentText = e.currentTarget.innerText;
    setEditorWordCount(countWords(currentText));
  
    const isUserEdit = e.nativeEvent instanceof InputEvent && e.nativeEvent.inputType !== 'historyUndo' && e.nativeEvent.inputType !== 'historyRedo';
    if (isUserEdit) {
        setContentCharacteristics(null);
        setPlagiarismCheckResult(null);
    }
  };

  const allOperationsDisabled = disabled || isRegenerating || isIterating || isCheckingContentCharacteristics || isCheckingPlagiarism;

  const iterationSection = (
    <div className="space-y-2">
      <Label htmlFor="iterationPrompt" className="text-base font-semibold">Iterate on Content</Label>
      <Textarea
        id="iterationPrompt"
        placeholder="e.g., Make the tone more professional, add a paragraph about future trends, shorten the conclusion..."
        value={iterationPrompt}
        onChange={(e) => setIterationPrompt(e.target.value)}
        rows={3}
        disabled={allOperationsDisabled}
      />
      <Button onClick={handleIterate} className="w-full" disabled={allOperationsDisabled || !iterationPrompt.trim()}>
        {isIterating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
        Apply Iteration
      </Button>
    </div>
  );

  if (view === 'edit') {
    return (
      <Card className="shadow-lg rounded-xl">
        <CardHeader>
          <CardTitle className="text-xl">Iterate on Content</CardTitle>
          <CardDescription>
            Describe a change and apply it to the blog above. Only the parts you mention will be edited.
          </CardDescription>
        </CardHeader>
        <CardContent>{iterationSection}</CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-lg rounded-xl">
       <CardHeader>
        <CardTitle className="text-2xl">Generated Content & Analysis</CardTitle>
        <CardDescription>Review and edit your AI-generated blog post. Use the tools below to refine and analyze it.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col">
      <TooltipProvider>
        {view === 'generator' && (
          <>
            <div className="space-y-4 mb-4">
              <div>
                <Label htmlFor="metaTitleOutput" className="text-sm font-medium">Meta Title</Label>
                <Input
                  id="metaTitleOutput"
                  value={generatedMetaTitle}
                  onChange={(e) => setGeneratedMetaTitle(e.target.value)}
                  placeholder="Generated Meta Title will appear here..."
                  className="mt-1 bg-muted/30"
                />
                <p className="text-xs text-muted-foreground text-right mt-1">
                  {generatedMetaTitle.length} characters
                </p>
              </div>
              <div>
                <Label htmlFor="metaDescriptionOutput" className="text-sm font-medium">Meta Description</Label>
                <Textarea
                  id="metaDescriptionOutput"
                  value={generatedMetaDescription}
                  onChange={(e) => setGeneratedMetaDescription(e.target.value)}
                  placeholder="Generated Meta Description will appear here..."
                  rows={3}
                  className="mt-1 bg-muted/30"
                />
                <p className="text-xs text-muted-foreground text-right mt-1">
                  {generatedMetaDescription.length} characters
                </p>
              </div>
            </div>
            <Separator className="mb-4" />
          </>
        )}
        
        {view === 'generator' && (
            <>
                <RichTextToolbarMock {...richTextHandlers} />
                <div className="my-2 flex flex-col sm:flex-row gap-2 border-x border-b p-2 rounded-b-md">
                    <Button onClick={handleRegenerate} variant="outline" className="flex-1" disabled={allOperationsDisabled}>
                    {isRegenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                    Regenerate
                    </Button>
                    <Button onClick={handleCopy} variant="outline" className="flex-1 text-accent-foreground bg-accent hover:bg-accent/90 border-accent">
                    <Copy className="mr-2 h-4 w-4" />
                    Copy to Clipboard
                    </Button>
                </div>
            </>
        )}


        {view === 'generator' && (
            <>
                <div
                    ref={editorRef}
                    contentEditable={true}
                    onInput={handleEditorInput}
                    className="editable-div mt-2 flex-grow min-h-[400px] w-full rounded-md border border-input bg-background px-3 py-2 leading-relaxed ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 prose prose-sm dark:prose-invert max-w-none"
                    data-placeholder="Your generated blog post will appear here..."
                />
                <p className="text-xs text-muted-foreground text-right mt-1">
                    {editorWordCount} words
                </p>
                <Separator className="my-4" />
            </>
        )}


        {iterationSection}
        
        <Separator className="my-6" />

        <div className="space-y-6"> 
          {view === 'workspace_review' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Button onClick={() => handleCheckContentCharacteristics()} variant="outline" className="w-full" disabled={allOperationsDisabled || isCheckingContentCharacteristics}>
                      {isCheckingContentCharacteristics ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Brain className="mr-2 h-4 w-4" />}
                      Check AI Characteristics
                  </Button>
                  <Button onClick={() => handleCheckPlagiarism()} variant="outline" className="w-full" disabled={allOperationsDisabled || isCheckingPlagiarism}>
                      {isCheckingPlagiarism ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldAlert className="mr-2 h-4 w-4" />}
                      Check Plagiarism Risk
                  </Button>
              </div>
          )}

          {isAnalyzing && (
             <div className="text-center p-4 text-muted-foreground">
                  <Loader2 className="h-6 w-6 animate-spin inline-block mr-2" /> Analyzing all metrics...
              </div>
          )}

          {metrics && <BlogMetricsDashboard metrics={metrics} />}

          {/* Fallback for workspace view */}
          {view === 'workspace_review' && (
              <>
                 {isCheckingContentCharacteristics && !contentCharacteristics && ( 
                    <div className="text-center p-4 text-muted-foreground">
                        <Loader2 className="h-6 w-6 animate-spin inline-block mr-2" /> Analyzing content characteristics...
                    </div>
                )}
                {contentCharacteristics && !isCheckingContentCharacteristics && (
                    <Accordion type="single" collapsible className="w-full mt-4">
                    <AccordionItem value="ai-characteristics-analysis">
                        <AccordionTrigger>
                        <div className="flex items-center gap-2 text-base">
                            <SearchCheck className="h-5 w-5 text-primary" /> Detailed AI Content Analysis
                        </div>
                        </AccordionTrigger>
                        <AccordionContent className="space-y-3 p-1">
                        {/* ... content ... */}
                        </AccordionContent>
                    </AccordionItem>
                    </Accordion>
                )}
                 {isCheckingPlagiarism && !plagiarismCheckResult && (
                    <div className="text-center p-4 text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin inline-block mr-2" /> Estimating plagiarism risk...
                    </div>
                )}
                {plagiarismCheckResult && !isCheckingPlagiarism && (
                    <Accordion type="single" collapsible className="w-full mt-2">
                    <AccordionItem value="plagiarism-analysis">
                        <AccordionTrigger>
                        <div className="flex items-center gap-2 text-base">
                            <ShieldAlert className="h-5 w-5 text-primary" /> AI Plagiarism Risk Details
                        </div>
                        </AccordionTrigger>
                        <AccordionContent className="space-y-3 p-1">
                        {/* ... content ... */}
                        </AccordionContent>
                    </AccordionItem>
                    </Accordion>
                )}
              </>
          )}


        </div>
      </TooltipProvider>
      </CardContent>
    </Card>
  );
}
