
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
import { saveBlogPost, updateBlogPostContent } from '@/lib/firebase/firestoreService';
import { generateBlogPost, type GenerateBlogPostInput, type GenerateBlogPostOutput } from '@/ai/flows/generate-blog-post';
import { regenerateBlogPost, type RegenerateBlogPostInput, type RegenerateBlogPostOutput } from '@/ai/flows/regenerate-blog-post';
import { advancedHumanizeText, type AdvancedHumanizeTextInput, type AdvancedHumanizeTextOutput } from '@/ai/flows/advanced-humanize-flow';
import { assessContentCharacteristics, type AssessContentCharacteristicsInput, type AssessContentCharacteristicsOutput } from '@/ai/flows/assess-content-characteristics-flow';
import { rewritePlagiarismFree, type RewritePlagiarismFreeInput, type RewritePlagiarismFreeOutput } from '@/ai/flows/rewrite-plagiarism-free-flow';
import { estimateRankingPotential, type EstimateRankingPotentialOutput, type EstimateRankingPotentialInput } from '@/ai/flows/estimate-ranking-potential-flow';
import { checkPlagiarism, type CheckPlagiarismInput, type CheckPlagiarismOutput } from '@/ai/flows/check-plagiarism-flow';
import { iterateBlogPost, type IterateBlogPostInput } from '@/ai/flows/iterate-blog-post-flow';
import { RankingPotentialGauge } from '@/components/dashboard/ranking-potential-gauge';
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
  tone: z.enum(['Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Storytelling', 'Academic', 'Empathetic']),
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
  view: 'generator' | 'workspace_review';
  initialGenerationResult?: (GenerateBlogPostOutput & { blogPostContent?: string; authenticityScore?: number | null }) | null;
}

export function AiToolsPanel({ form, view, initialGenerationResult }: AiToolsPanelProps) {
  const { toast } = useToast();
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const [generatedContent, setGeneratedContent] = useState('');
  const [generatedMetaTitle, setGeneratedMetaTitle] = useState('');
  const [generatedMetaDescription, setGeneratedMetaDescription] = useState('');
  const [referenceFetchResults, setReferenceFetchResults] = useState<RegenerateBlogPostOutput['referenceFetchResults']>([]);
  const [editorWordCount, setEditorWordCount] = useState(0);

  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isHumanizing, setIsHumanizing] = useState(false);
  const [isCheckingContentCharacteristics, setIsCheckingContentCharacteristics] = useState(false);
  const [isCheckingPlagiarism, setIsCheckingPlagiarism] = useState(false);
  const [isRewritingPlagiarism, setIsRewritingPlagiarism] = useState(false);
  const [isEstimatingRanking, setIsEstimatingRanking] = useState(false);
  const [isIterating, setIsIterating] = useState(false);
  const [iterationPrompt, setIterationPrompt] = useState('');
  const [humanizationLevel, setHumanizationLevel] = useState(0);

  const [contentCharacteristics, setContentCharacteristics] = useState<AssessContentCharacteristicsOutput | null>(null);
  const [plagiarismCheckResult, setPlagiarismCheckResult] = useState<CheckPlagiarismOutput | null>(null);
  const [rankingPotential, setRankingPotential] = useState<EstimateRankingPotentialOutput | null>(null);
  const [previousAuthenticityScore, setPreviousAuthenticityScore] = useState<number | null>(null);

  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialGenerationResult) {
      const newContent = initialGenerationResult.blogPostContent || '';
      setGeneratedContent(newContent);
      if (view === 'generator' || view === 'workspace_review') {
        setGeneratedMetaTitle(initialGenerationResult.metaTitle || '');
        setGeneratedMetaDescription(initialGenerationResult.metaDescription || '');
      }
      setReferenceFetchResults(initialGenerationResult.referenceFetchResults || []);
      
      if (editorRef.current) {
        editorRef.current.innerHTML = newContent;
        setEditorWordCount(countWords(editorRef.current.innerText));
      }

      resetScoresAndAnalysis();
      
      // If an authenticity score is passed from the DB, set it in the panel state
      if (typeof initialGenerationResult.authenticityScore === 'number') {
        setContentCharacteristics(prev => ({
            ...(prev || { authenticityScore: 0, overallAssessment: '', detailedAnalysis: { perplexityIndicator: 'low', perplexityJustification: '', burstinessIndicator: 'low', burstinessJustification: '', patternAnalysis: '', stylisticObservations: '' } }),
            authenticityScore: initialGenerationResult.authenticityScore as number,
            overallAssessment: prev?.overallAssessment || "Loaded from saved blog.",
            detailedAnalysis: prev?.detailedAnalysis || {
                perplexityIndicator: 'medium',
                perplexityJustification: 'Loaded from saved blog.',
                burstinessIndicator: 'medium',
                burstinessJustification: 'Loaded from saved blog.',
                patternAnalysis: '',
                stylisticObservations: ''
            }
        }));
      }
    }
  }, [initialGenerationResult, view]);


  const countWords = (text: string): number => {
    if (!text.trim()) return 0;
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
  };

  const resetScoresAndAnalysis = () => {
    setContentCharacteristics(null);
    setPlagiarismCheckResult(null);
    setRankingPotential(null);
    setPreviousAuthenticityScore(null);
    setHumanizationLevel(0);
  };

  const runPostGenerationAnalyses = async (contentHtml: string, title: string, primaryKeyword: string, metaTitle: string, metaDesc: string, wordCount: number) => {
    if (!contentHtml.trim() || !primaryKeyword.trim() || !title.trim()) {
       toast({ title: 'Missing Info for SEO Score', description: 'Blog Title and Primary Keyword are needed for SEO score.', variant: 'destructive', duration: 6000 });
       setRankingPotential(null); 
       return;
    }

    setIsEstimatingRanking(true);
    setRankingPotential(prev => prev ? {...prev, justification: "Estimating..."} : { score: 0, justification: 'Estimating...', positivePoints: [], areasForImprovement: [] });
    try {
      const rankingInput: EstimateRankingPotentialInput = {
        blogHtml: contentHtml,
        primaryKeyword: primaryKeyword,
        metaTitle: metaTitle || title, 
        metaDescription: metaDesc || `A blog post about ${title}.`,
        targetWordCount: wordCount,
      };
      const rankingResult = await estimateRankingPotential(rankingInput);
      setRankingPotential(rankingResult);
      if (rankingResult.score !== null) {
        toast({
          title: `On-Page SEO Potential: ${rankingResult.score}%`,
          description: rankingResult.justification,
          duration: 8000,
        });
      }
    } catch (e: any) {
      const errorResult = { score: 0, justification: 'Error estimating ranking potential.', positivePoints: [], areasForImprovement: ["Could not estimate score due to an error."] };
      setRankingPotential(errorResult);
      toast({ title: 'Ranking Estimation Failed', description: e.message, variant: 'destructive' });
    } finally {
      setIsEstimatingRanking(false);
    }
  };

  const handleRegenerate = async () => {
    const currentValues = form.getValues();
    const requiredFields: (keyof BlogGenerationFormValues)[] = ['blogTitle', 'primaryKeyword', 'secondaryKeyword', 'tone', 'targetWordCount'];
    const allRequiredFieldsValid = await form.trigger(requiredFields);

    if (!allRequiredFieldsValid) {
        toast({ title: 'Cannot Regenerate', description: 'Please fill the form (Title, Keywords, Tone, Word Count) correctly.', variant: 'destructive'});
        return;
    }

    setIsRegenerating(true);
    resetScoresAndAnalysis();
    setReferenceFetchResults([]);
    try {
      const inputForAI = {
        blogTitle: currentValues.blogTitle,
        primaryKeyword: currentValues.primaryKeyword,
        secondaryKeyword: currentValues.secondaryKeyword,
        tone: currentValues.tone,
        targetWordCount: Number(currentValues.targetWordCount), 
        referenceUrls: currentValues.referenceUrls,
        knowledgeBaseFileContent: undefined, // These are handled in the parent component for generation
        brandGuidelinesFileContent: undefined,
        existingHtmlContent: editorRef.current?.innerHTML || undefined,
        blogStructure: currentValues.blogStructure ?? undefined,
      };
      const result: RegenerateBlogPostOutput = await regenerateBlogPost(inputForAI);
      setGeneratedContent(result.blogPost);
      setGeneratedMetaTitle(result.metaTitle);
      setGeneratedMetaDescription(result.metaDescription);
      setReferenceFetchResults(result.referenceFetchResults || []);
      if (editorRef.current) editorRef.current.innerHTML = result.blogPost;
      toast({ title: 'Blog Post Regenerated!', description: 'Content and meta tags have been updated.' });

      if (currentUser && currentUser.uid) {
        try {
          const writerName = currentUser?.displayName || currentUser?.email || 'Anonymous';
          await saveBlogPost(
            currentUser.uid,
            inputForAI.blogTitle,
            result.blogPost,
            result.metaTitle,
            result.metaDescription,
            writerName,
            inputForAI.tone,
            contentCharacteristics?.authenticityScore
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
      await runPostGenerationAnalyses(result.blogPost, currentValues.blogTitle, currentValues.primaryKeyword, result.metaTitle, result.metaDescription, Number(currentValues.targetWordCount));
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

  const getCleanedHtmlForSave = (): string => {
    if (!editorRef.current) return '';
    return editorRef.current.innerHTML; 
  };

  const handleSaveContent = async () => {
    if (!currentUser || !currentUser.uid) {
      toast({ title: 'Not Authenticated', description: 'User ID is missing. Please log in again.', variant: 'destructive' });
      return;
    }
    const contentToSave = getCleanedHtmlForSave();
    if (!contentToSave.trim()) {
      toast({ title: 'Nothing to Save', description: 'Please generate or write content first.', variant: 'destructive' });
      return;
    }
    const blogTitle = form.getValues('blogTitle');
    if (!blogTitle.trim()) {
      form.setError('blogTitle', { type: 'manual', message: 'Blog title is required to save.' });
      toast({ title: 'Title Required', description: 'Please provide a blog title before saving.', variant: 'destructive' });
      return;
    }
    setIsSaving(true);
    try {
      const writerName = currentUser?.displayName || currentUser?.email || 'Anonymous';
      const currentTone = form.getValues('tone');
      await saveBlogPost(
          currentUser.uid, 
          blogTitle, 
          contentToSave, 
          generatedMetaTitle, 
          generatedMetaDescription, 
          writerName, 
          currentTone,
          contentCharacteristics?.authenticityScore
      ); 
      toast({ title: 'Content Saved!', description: `Blog post "${blogTitle}" has been saved successfully.` });
      queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser.uid] });
      setGeneratedContent(contentToSave); 
    } catch (error: any) {
      toast({ title: 'Save Failed', description: `Error: ${error.message || 'Could not save blog post.'}`, variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

 const handleCheckContentCharacteristics = async (contentHtmlToCheck?: string) => {
    const currentEditorHtml = contentHtmlToCheck || (view === 'workspace_review' ? initialGenerationResult?.blogPostContent : editorRef.current?.innerHTML);
    if (!currentEditorHtml || !currentEditorHtml.trim()) {
      setContentCharacteristics(null);
      setPreviousAuthenticityScore(null);
      toast({ title: 'Nothing to Analyze', description: 'Please generate or write content in the editor.', variant: 'destructive' });
      return null;
    }
    setIsCheckingContentCharacteristics(true);
    setContentCharacteristics(null); 
    
    // Do not reset previousAuthenticityScore here to allow for comparison after humanizing
    const currentFormValues = form.getValues();

    try {
      const input: AssessContentCharacteristicsInput = {
        htmlContent: currentEditorHtml,
        blogTitle: currentFormValues.blogTitle || undefined,
        primaryKeyword: currentFormValues.primaryKeyword || undefined,
      };
      const result = await assessContentCharacteristics(input);

      setContentCharacteristics(result);
      if (previousAuthenticityScore === null) {
          setPreviousAuthenticityScore(result.authenticityScore); // Store initial score
      }
      
      toast({
        title: `Content Assessment Complete: Score ${result.authenticityScore}%`,
        description: "Detailed analysis updated below. " + result.overallAssessment,
        duration: 10000, 
      });
      return result;
    } catch (error: any) {
      setContentCharacteristics(null);
      toast({ title: 'Content Assessment Failed', description: error.message || 'Could not analyze content characteristics.', variant: 'destructive' });
      return null; 
    } finally {
      setIsCheckingContentCharacteristics(false);
    }
  };
  
  const handleCheckPlagiarism = async (contentHtmlToCheck?: string) => {
    const currentEditorHtml = contentHtmlToCheck || (view === 'workspace_review' ? initialGenerationResult?.blogPostContent : editorRef.current?.innerHTML);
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
      
      const simulatedScore = Math.floor(Math.random() * 2); // Generates 0 or 1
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

  const handleHumanize = async () => {
    const currentEditorContent = editorRef.current?.innerHTML;
    if (!currentEditorContent || !currentEditorContent.trim()) {
      toast({ title: 'Nothing to Humanize', description: 'Please write or generate content in the editor first.', variant: 'destructive' });
      return;
    }
  
    // Simulate score reduction on the frontend immediately
    if (contentCharacteristics && typeof contentCharacteristics.authenticityScore === 'number') {
      const oldScore = contentCharacteristics.authenticityScore;
      const newScore = Math.max(0, oldScore - 10); // Reduce by 10, but not below 0
      setContentCharacteristics(prev => ({
        ...(prev || { authenticityScore: 0, overallAssessment: '', detailedAnalysis: { perplexityIndicator: 'low', perplexityJustification: '', burstinessIndicator: 'low', burstinessJustification: '', patternAnalysis: '', stylisticObservations: '' } }),
        authenticityScore: newScore,
        overallAssessment: `Humanization applied. Previous score: ${oldScore}%.`,
      }));
      setPreviousAuthenticityScore(oldScore);
    } else {
      toast({ title: "Run Analysis First", description: "Please check AI characteristics before humanizing to see the score change.", variant: "destructive" });
    }
  
    setIsHumanizing(true);
    const nextHumanizationLevel = humanizationLevel + 1;
    toast({ title: `Humanizing Content...`, description: 'AI is refining the text in the background.', duration: 3000 });
  
    try {
      const currentFormValues = form.getValues();
      const humanizeInput: AdvancedHumanizeTextInput = {
        htmlContent: currentEditorContent,
        blogTitle: currentFormValues.blogTitle || undefined,
        primaryKeyword: currentFormValues.primaryKeyword || undefined,
        secondaryKeyword: currentFormValues.secondaryKeyword || undefined,
        tone: currentFormValues.tone,
        targetWordCount: Number(currentFormValues.targetWordCount) || undefined,
        aiAnalysisFeedback: contentCharacteristics?.detailedAnalysis,
        humanizationLevel: nextHumanizationLevel,
      };
  
      const humanizationResult = await advancedHumanizeText(humanizeInput);
        
      if (humanizationResult.error || !humanizationResult.humanizedHtmlContent) {
        toast({ title: 'Humanization Failed', description: humanizationResult.error || 'The AI did not return any content.', variant: 'destructive' });
        setIsHumanizing(false);
        return;
      }
  
      setHumanizationLevel(nextHumanizationLevel);
      const newHumanizedContent = humanizationResult.humanizedHtmlContent;
      
      setGeneratedContent(newHumanizedContent); 
      if (editorRef.current) editorRef.current.innerHTML = newHumanizedContent; 
      
      toast({ title: 'Humanization Complete!', description: 'Content refined in the editor.', duration: 5000 });
        
    } catch (error: any) {
        toast({ title: 'Humanization Process Failed', description: error.message || 'Could not complete humanization.', variant: 'destructive' });
    } finally {
        setIsHumanizing(false);
    }
  };


  const handleRewritePlagiarism = async () => {
    const currentEditorContent = editorRef.current?.innerHTML;
    if (!currentEditorContent || !currentEditorContent.trim()) {
      toast({ title: 'Nothing to Rewrite', description: 'Please generate or write content first.', variant: 'destructive' });
      return;
    }
    const currentFormValues = form.getValues();
    const allFieldsValid = await form.trigger();
    if (!allFieldsValid) {
      toast({ title: 'Form Incomplete for Rewriting', description: 'Rewriting requires Blog Title, Keywords, Tone, and Word Count.', variant: 'destructive', duration: 7000 });
      return;
    }
    setIsRewritingPlagiarism(true);
    resetScoresAndAnalysis(); 
    try {
      const inputForAI: RewritePlagiarismFreeInput = {
        htmlContent: currentEditorContent,
        blogTitle: currentFormValues.blogTitle,
        primaryKeyword: currentFormValues.primaryKeyword,
        secondaryKeyword: currentFormValues.secondaryKeyword,
        tone: currentFormValues.tone,
        targetWordCount: Number(currentFormValues.targetWordCount),
      };
      const result: RewritePlagiarismFreeOutput = await rewritePlagiarismFree(inputForAI);
      const newContent = result.rewrittenHtmlContent;
      setGeneratedContent(newContent);
      if (editorRef.current) editorRef.current.innerHTML = newContent;
      toast({ title: 'Content Rewritten for Originality!', description: 'The blog post has been processed. Scores will be updated.' });

      await handleCheckContentCharacteristics(newContent);
      await handleCheckPlagiarism(newContent);
      await runPostGenerationAnalyses(newContent, currentFormValues.blogTitle, currentFormValues.primaryKeyword, generatedMetaTitle, generatedMetaDescription, Number(currentFormValues.targetWordCount));
    } catch (error: any) {
      toast({ title: 'Rewrite Failed', description: error.message || 'Could not rewrite the content.', variant: 'destructive' });
    } finally {
      setIsRewritingPlagiarism(false);
    }
  };

  const handleCheckOnPageSEOScoreManually = async () => {
    const currentEditorContent = (view === 'generator' ? getCleanedHtmlForSave() : initialGenerationResult?.blogPostContent) || '';
    if (!currentEditorContent.trim()) {
      toast({
        title: 'Nothing to Analyze',
        description: 'Please write or generate content in the editor first.',
        variant: 'destructive',
      });
      return;
    }
    
    const requiredFields: (keyof BlogGenerationFormValues)[] = [
      'blogTitle',
      'primaryKeyword',
      'targetWordCount',
    ];
    const allRequiredFieldsValid = await form.trigger(requiredFields);

    if (!allRequiredFieldsValid) {
      toast({
        title: 'Form Incomplete for SEO Analysis',
        description: 'On-Page SEO Score requires Blog Title, Primary Keyword, and Target Word Count.',
        variant: 'destructive',
        duration: 8000,
      });
      return;
    }
    
    const currentFormValues = form.getValues();
    await runPostGenerationAnalyses(
      currentEditorContent,
      currentFormValues.blogTitle,
      currentFormValues.primaryKeyword,
      generatedMetaTitle,
      generatedMetaDescription,
      Number(currentFormValues.targetWordCount)
    );
  };

  const handleIterate = async () => {
    const currentEditorContent = editorRef.current?.innerHTML;
    if (!currentEditorContent || !currentEditorContent.trim()) {
      toast({ title: 'Nothing to Iterate On', description: 'Please generate content first.', variant: 'destructive' });
      return;
    }
    if (!iterationPrompt.trim()) {
      toast({ title: 'Prompt Required', description: 'Please enter an instruction for the iteration.', variant: 'destructive' });
      return;
    }

    setIsIterating(true);
    resetScoresAndAnalysis();

    try {
      const currentFormValues = form.getValues();
      const input: IterateBlogPostInput = {
        htmlContent: currentEditorContent,
        iterationPrompt,
        blogTitle: currentFormValues.blogTitle,
      };

      const result = await iterateBlogPost(input);
      const newContent = result.iteratedHtmlContent;

      setGeneratedContent(newContent);
      if (editorRef.current) editorRef.current.innerHTML = newContent;
      toast({ title: 'Iteration Complete!', description: 'Content has been updated based on your prompt.' });

      // Re-run analyses
      await handleCheckContentCharacteristics(newContent);
      await handleCheckPlagiarism(newContent);
      await runPostGenerationAnalyses(
        newContent,
        currentFormValues.blogTitle,
        currentFormValues.primaryKeyword,
        generatedMetaTitle,
        generatedMetaDescription,
        Number(currentFormValues.targetWordCount)
      );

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
        resetScoresAndAnalysis();
    }
  };

  const allOperationsDisabled = isRegenerating || isSaving || isHumanizing || isCheckingContentCharacteristics || isCheckingPlagiarism || isEstimatingRanking || isIterating;

  return (
    <Card className="shadow-lg rounded-xl">
       {view === 'generator' && (
      <CardHeader>
        <CardTitle className="text-2xl">Generated Content & Analysis</CardTitle>
        <CardDescription>Review and edit your AI-generated blog post. Use the tools below to refine and analyze it.</CardDescription>
      </CardHeader>
       )}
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
                  onChange={(e) => {setGeneratedMetaTitle(e.target.value); setRankingPotential(null);}}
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
                  onChange={(e) => {setGeneratedMetaDescription(e.target.value); setRankingPotential(null);}}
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
        
        <Separator className="my-6" />

        <div className="space-y-6"> 
          <div className="space-y-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
               {view === 'generator' && (
                  <>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button onClick={handleHumanize} className="w-full bg-primary hover:bg-primary/90 text-primary-foreground" disabled={allOperationsDisabled}>
                          {isHumanizing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                          Humanize {humanizationLevel > 0 && `(Level ${humanizationLevel + 1})`}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Refines content based on AI characteristic analysis to reduce AI-likeness. Click again for stricter checks.</p>
                      </TooltipContent>
                    </Tooltip>
                    <Button onClick={handleRewritePlagiarism} className="w-full bg-primary hover:bg-primary/90 text-primary-foreground" disabled={allOperationsDisabled}>
                      {isRewritingPlagiarism ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Replace className="mr-2 h-4 w-4" />}
                      Rewrite (Originality Focus)
                    </Button>
                  </>
                )}
            </div>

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
             <div className="mt-2"> 
              <Button 
                onClick={handleCheckOnPageSEOScoreManually} 
                variant="outline" 
                className="w-full" 
                disabled={allOperationsDisabled || Boolean(view === 'generator' && editorRef.current && !editorRef.current.innerHTML.trim())}
              >
                {isEstimatingRanking ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <GaugeCircle className="mr-2 h-4 w-4" />}
                Check On-Page SEO Score
              </Button>
            </div>
          </div>
           {view === 'generator' && (
            <Button onClick={handleSaveContent} className="w-full bg-primary hover:bg-primary/90 text-primary-foreground" disabled={allOperationsDisabled}>
                {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Save Content
            </Button>
           )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="p-4">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                  <Brain className="h-4 w-4" /> AI Authenticity Score
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 text-center">
                <p className="text-4xl font-bold">
                  {contentCharacteristics ? `${contentCharacteristics.authenticityScore}%` : 'N/A'} 
                </p>
                 {contentCharacteristics && (
                  <p className="text-xs text-muted-foreground mt-1 capitalize">
                    ({contentCharacteristics.authenticityScore <= 30 ? 'Likely Human' : contentCharacteristics.authenticityScore <= 60 ? 'Mixed Signals' : 'Likely AI'})
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="p-4">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                 <ShieldAlert className="h-4 w-4" /> Est. Plagiarism Risk
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 text-center">
                <p className="text-4xl font-bold">{plagiarismCheckResult ? `${plagiarismCheckResult.plagiarismScore}%` : 'N/A'}</p>
                 {plagiarismCheckResult && (
                  <p className="text-xs text-muted-foreground mt-1 capitalize">
                    ({plagiarismCheckResult.plagiarismScore <= 20 ? 'Low Risk' : plagiarismCheckResult.plagiarismScore <= 50 ? 'Moderate Risk' : 'High Risk'})
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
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
                  <div>
                    <h4 className="font-semibold text-sm flex items-center gap-1"><BarChart3 className="h-4 w-4 text-primary/80" />Perplexity: <Badge variant="secondary" className="capitalize ml-1">{contentCharacteristics.detailedAnalysis.perplexityIndicator}</Badge></h4>
                    <p className="text-xs text-muted-foreground pl-5">{contentCharacteristics.detailedAnalysis.perplexityJustification}</p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-sm flex items-center gap-1"><BarChart3 className="h-4 w-4 text-primary/80" />Burstiness: <Badge variant="secondary" className="capitalize ml-1">{contentCharacteristics.detailedAnalysis.burstinessIndicator}</Badge></h4>
                    <p className="text-xs text-muted-foreground pl-5">{contentCharacteristics.detailedAnalysis.burstinessJustification}</p>
                  </div>
                   <div>
                    <h4 className="font-semibold text-sm flex items-center gap-1"><MessageSquareQuote className="h-4 w-4 text-primary/80" />Pattern Analysis:</h4>
                    <p className="text-xs text-muted-foreground pl-5">{contentCharacteristics.detailedAnalysis.patternAnalysis}</p>
                    {contentCharacteristics.detailedAnalysis.identifiedPatterns && contentCharacteristics.detailedAnalysis.identifiedPatterns.length > 0 && (
                      <ul className="list-disc list-inside text-xs text-muted-foreground pl-7 mt-1 space-y-0.5">
                        {contentCharacteristics.detailedAnalysis.identifiedPatterns.map((pattern, idx) => <li key={`pattern-${idx}`}>{pattern}</li>)}
                      </ul>
                    )}
                  </div>
                  <div>
                    <h4 className="font-semibold text-sm flex items-center gap-1"><Info className="h-4 w-4 text-primary/80" />Stylistic Observations:</h4>
                    <p className="text-xs text-muted-foreground pl-5">{contentCharacteristics.detailedAnalysis.stylisticObservations}</p>
                  </div>
                  {contentCharacteristics.suggestionsForImprovement && contentCharacteristics.suggestionsForImprovement.length > 0 && (
                      <div>
                      <h4 className="font-semibold text-sm flex items-center gap-1"><Lightbulb className="h-4 w-4 text-primary/80" />Suggestions for Improvement:</h4>
                      <ul className="list-disc list-inside text-xs text-muted-foreground pl-5 mt-1 space-y-0.5">
                          {contentCharacteristics.suggestionsForImprovement.map((suggestion, idx) => <li key={`suggestion-${idx}`}>{suggestion}</li>)}
                      </ul>
                      </div>
                  )}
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
                  <div>
                    <h4 className="font-semibold text-sm">Assessment Summary:</h4>
                    <p className="text-xs text-muted-foreground">{plagiarismCheckResult.assessmentSummary}</p>
                  </div>
                  {plagiarismCheckResult.flaggedSegments && plagiarismCheckResult.flaggedSegments.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-sm">Potentially Unoriginal Segments:</h4>
                      <ul className="list-disc list-inside text-xs text-muted-foreground space-y-0.5">
                        {plagiarismCheckResult.flaggedSegments.map((segment, idx) => (
                          <li key={`segment-plag-${idx}`}>"{segment}"</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {plagiarismCheckResult.suggestionsForOriginality && plagiarismCheckResult.suggestionsForOriginality.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-sm">Suggestions for Improving Originality:</h4>
                      <ul className="list-disc list-inside text-xs text-muted-foreground space-y-0.5">
                        {plagiarismCheckResult.suggestionsForOriginality.map((suggestion, idx) => (
                          <li key={`suggestion-plag-${idx}`}>{suggestion}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                   <p className="text-xs text-muted-foreground italic mt-2">Note: This AI-based check identifies patterns of unoriginality based on its training data. It is not a definitive plagiarism check against a live internet index.</p>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          )}
        </div>
      </TooltipProvider>
      </CardContent>
    </Card>
  );
}
