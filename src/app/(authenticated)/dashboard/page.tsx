
'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext'; // Corrected import path
import { saveBlogPost } from '@/lib/firebase/firestoreService';
import { generateBlogPost, type GenerateBlogPostInput, type GenerateBlogPostOutput } from '@/ai/flows/generate-blog-post';
import { regenerateBlogPost, type RegenerateBlogPostInput, type RegenerateBlogPostOutput } from '@/ai/flows/regenerate-blog-post';
import { advancedHumanizeText, type AdvancedHumanizeTextInput, type AdvancedHumanizeTextOutput } from '@/ai/flows/advanced-humanize-flow';
import { analyzeContentAuthenticity, type AnalyzeContentAuthenticityOutput, type FlaggedSegment } from '@/ai/flows/analyze-content-authenticity-flow';
import { rewritePlagiarismFree, type RewritePlagiarismFreeInput } from '@/ai/flows/rewrite-plagiarism-free-flow';
import { estimateRankingPotential, type EstimateRankingPotentialOutput, type EstimateRankingPotentialInput } from '@/ai/flows/estimate-ranking-potential-flow';
import { RankingPotentialGauge } from '@/components/dashboard/ranking-potential-gauge';
import React, { useState, useRef, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Loader2, Copy, RefreshCw, Wand2, Save, Sparkles, Replace, Percent, ShieldCheck,
  Bold, Italic, Underline, Strikethrough, PilcrowSquare, Heading1, Heading2, Heading3, Heading4,
  List, ListOrdered, AlignLeft, AlignCenter, AlignRight, AlignJustify, Undo2, Redo2,
  FileCheck, ListChecks, Upload, Info, GaugeCircle
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';


const blogGenerationSchema = z.object({
  blogTitle: z.string().min(5, { message: 'Blog title must be at least 5 characters.' }),
  primaryKeyword: z.string().min(2, { message: 'Primary keyword must be at least 2 characters.' }),
  secondaryKeyword: z.string().min(2, { message: 'Secondary keyword must be at least 2 characters.' }),
  tone: z.enum(['Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Storytelling', 'Academic', 'Empathetic']),
  targetWordCount: z.coerce.number().int().positive({ message: 'Target word count must be a positive number.' }).min(50, { message: 'Target word count must be at least 50.'}),
  referenceUrl1: z.string().url({ message: 'Please enter a valid URL.' }).optional().or(z.literal('')),
  referenceUrl2: z.string().url({ message: 'Please enter a valid URL.' }).optional().or(z.literal('')),
  referenceUrl3: z.string().url({ message: 'Please enter a valid URL.' }).optional().or(z.literal('')),
});

type BlogGenerationFormValues = z.infer<typeof blogGenerationSchema>;

const toneOptions: BlogGenerationFormValues['tone'][] = ['Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Storytelling', 'Academic', 'Empathetic'];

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


export default function BlogPostEditor() {
  const { toast } = useToast();
  const { user: currentUser } = useAuth(); // Renamed to currentUser for clarity
  const queryClient = useQueryClient();

  const [generatedContent, setGeneratedContent] = useState(''); 
  const [generatedMetaTitle, setGeneratedMetaTitle] = useState('');
  const [generatedMetaDescription, setGeneratedMetaDescription] = useState('');
  const [referenceFetchResults, setReferenceFetchResults] = useState<GenerateBlogPostOutput['referenceFetchResults']>([]);
  const [editorWordCount, setEditorWordCount] = useState(0);


  const [isGenerating, setIsGenerating] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isHumanizing, setIsHumanizing] = useState(false);
  const [isCheckingAIScore, setIsCheckingAIScore] = useState(false);
  const [isCheckingPlagiarism, setIsCheckingPlagiarism] = useState(false);
  const [isRewritingPlagiarism, setIsRewritingPlagiarism] = useState(false);
  const [isEstimatingRanking, setIsEstimatingRanking] = useState(false);

  const [aiContentAnalysis, setAiContentAnalysis] = useState<AnalyzeContentAuthenticityOutput | null>(null);
  const [plagiarismScore, setPlagiarismScore] = useState<string | number>("N/A");
  const [rankingPotential, setRankingPotential] = useState<EstimateRankingPotentialOutput | null>(null);

  const editorRef = useRef<HTMLDivElement>(null);

  const [knowledgeFileName, setKnowledgeFileName] = useState('');
  const [knowledgeFileContent, setKnowledgeFileContent] = useState<string | null>(null);
  const [brandGuidelinesFileName, setBrandGuidelinesFileName] = useState('');
  const [brandGuidelinesFileContent, setBrandGuidelinesFileContent] = useState<string | null>(null);

  const knowledgeFileRef = useRef<HTMLInputElement>(null);
  const brandFileRef = useRef<HTMLInputElement>(null);

  const countWords = (text: string): number => {
    if (!text.trim()) return 0;
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
  };

  const escapeRegex = (string: string): string => {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  };

  const removeHighlights = () => {
    if (!editorRef.current) return;
    const editor = editorRef.current;
    const selection = window.getSelection();
    const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null;

    const highlights = Array.from(editor.querySelectorAll('span.ai-highlight'));
    highlights.forEach(span => {
      const parent = span.parentNode;
      if (parent) {
        while (span.firstChild) {
          parent.insertBefore(span.firstChild, span);
        }
        parent.removeChild(span);
        parent.normalize(); 
      }
    });

    if (selection && range) {
        try {
            selection.removeAllRanges();
            selection.addRange(range);
        } catch (e) {
            // console.warn("Could not restore selection after removing highlights:", e);
        }
    }
  };

  const highlightFlaggedSegments = (segments: FlaggedSegment[]) => {
    if (!editorRef.current || !segments || segments.length === 0) return;
    const editor = editorRef.current;

    const selection = window.getSelection();
    const currentRange = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null;
    
    const sortedSegments = [...segments].sort((a, b) => b.segment.length - a.segment.length);

    function walkAndHighlight(node: Node) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        if ((node as HTMLElement).classList?.contains('ai-highlight') || 
            ['SCRIPT', 'STYLE', 'BUTTON', 'INPUT', 'TEXTAREA'].includes((node as HTMLElement).tagName)) {
          return;
        }
        const children = Array.from(node.childNodes);
        for (const child of children) {
          walkAndHighlight(child);
        }
        return;
      }

      if (node.nodeType !== Node.TEXT_NODE || !node.textContent) {
        return;
      }
      
      // Re-implementing a safer recursive highlighting:
      function highlightNodeRecursively(targetNode: Node, segmentsToHighlight: FlaggedSegment[]) {
        if (targetNode.nodeType === Node.TEXT_NODE && targetNode.textContent) {
          let currentSegmentText = targetNode.textContent;
          const parent = targetNode.parentNode;
          if (!parent) return;

          for (const { segment, suggestion } of segmentsToHighlight) {
            const index = currentSegmentText.toLowerCase().indexOf(segment.toLowerCase());
            if (index !== -1) {
              const before = currentSegmentText.substring(0, index);
              const matchedText = currentSegmentText.substring(index, index + segment.length);
              const after = currentSegmentText.substring(index + segment.length);

              if (before) parent.insertBefore(document.createTextNode(before), targetNode);
              
              const span = document.createElement('span');
              span.className = 'ai-highlight';
              span.title = suggestion;
              span.textContent = matchedText;
              parent.insertBefore(span, targetNode);

              parent.removeChild(targetNode); // Remove original text node

              if (after) {
                const afterNode = document.createTextNode(after);
                parent.insertBefore(afterNode, span.nextSibling); // Insert after the span
                highlightNodeRecursively(afterNode, segmentsToHighlight); // Recurse on the remainder
              }
              return; // Process one segment match at a time for this node, then re-evaluate
            }
          }
        } else if (targetNode.nodeType === Node.ELEMENT_NODE) {
          if ((targetNode as HTMLElement).classList?.contains('ai-highlight') ||
              ['SCRIPT', 'STYLE', 'BUTTON', 'INPUT', 'TEXTAREA'].includes((targetNode as HTMLElement).tagName)) {
            return;
          }
          // Iterate over a static copy of childNodes for safe modification
          Array.from(targetNode.childNodes).forEach(child => highlightNodeRecursively(child, segmentsToHighlight));
        }
      }
      // Start the recursive highlighting from the current node
      highlightNodeRecursively(node, sortedSegments);
    }
    
    // Iterate over a static copy of childNodes of the editor for safe modification
    Array.from(editor.childNodes).forEach(child => walkAndHighlight(child));


    if (selection && currentRange) {
        try {
            selection.removeAllRanges();
            selection.addRange(currentRange);
        } catch (e) {
            // console.warn("Could not restore selection after highlighting:", e);
        }
    }
  };
  
  useEffect(() => {
    if (editorRef.current) {
      const currentEditorHTML = editorRef.current.innerHTML;
      if (generatedContent && currentEditorHTML !== generatedContent) {
        editorRef.current.innerHTML = generatedContent;
      }
      const textContent = editorRef.current.innerText;
      setEditorWordCount(countWords(textContent));
    }
  }, [generatedContent]);


  const form = useForm<BlogGenerationFormValues>({
    resolver: zodResolver(blogGenerationSchema),
    defaultValues: {
      blogTitle: '',
      primaryKeyword: '',
      secondaryKeyword: '',
      tone: 'Informative',
      targetWordCount: 500,
      referenceUrl1: '',
      referenceUrl2: '',
      referenceUrl3: '',
    },
  });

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

  const resetHumanizationTracking = () => {
    // This function seems to be for a more complex humanization loop state,
    // currently the loop is self-contained in handleHumanize. Keeping it for now.
  };

  const resetScoresAndHighlights = () => {
    setAiContentAnalysis(null);
    setPlagiarismScore("N/A");
    setRankingPotential(null);
    removeHighlights();
    resetHumanizationTracking();
  };

  const runPostGenerationAnalyses = async (content: string, title: string, primaryKeyword: string, metaTitle: string, metaDesc: string, wordCount: number) => {
    if (!content.trim() || !primaryKeyword.trim() || !title.trim()) {
       toast({ title: 'Missing Info for SEO Score', description: 'Blog Title and Primary Keyword are needed for SEO score.', variant: 'destructive', duration: 6000 });
       setRankingPotential(null); 
       return;
    }

    setIsEstimatingRanking(true);
    setRankingPotential(prev => prev ? {...prev, justification: "Estimating..."} : { score: 0, justification: 'Estimating...', positivePoints: [], areasForImprovement: [], potentialScore: 0 });
    try {
      const rankingInput: EstimateRankingPotentialInput = {
        blogHtml: content, // Changed from blogHtmlContent
        primaryKeyword: primaryKeyword,
        metaTitle: metaTitle || title, 
        metaDescription: metaDesc || `A blog post about ${title}.`,
        targetWordCount: wordCount,
      };
      const rankingResult = await estimateRankingPotential(rankingInput);
      setRankingPotential(rankingResult);
      if (rankingResult.score !== null) { // Changed from potentialScore
        toast({
          title: `On-Page SEO Potential: ${rankingResult.score}%`, // Changed from potentialScore
          description: rankingResult.justification,
          duration: 8000,
        });
      }
    } catch (e: any) {
      setRankingPotential({ score: 0, justification: 'Error estimating ranking potential.', positivePoints: [], areasForImprovement: ["Could not estimate score due to an error."], potentialScore: 0 });
      toast({ title: 'Ranking Estimation Failed', description: e.message, variant: 'destructive' });
    } finally {
      setIsEstimatingRanking(false);
    }
  };

  const handleGenerate = async (values: BlogGenerationFormValues) => {
    setIsGenerating(true);
    setGeneratedContent(''); 
    setGeneratedMetaTitle('');
    setGeneratedMetaDescription('');
    setReferenceFetchResults([]);
    resetScoresAndHighlights();

    if (editorRef.current) editorRef.current.innerHTML = '';
    try {
      const inputForAI: GenerateBlogPostInput = {
        ...values,
        knowledgeBase: knowledgeFileContent ?? undefined, // Changed from knowledgeBaseFileContent
        brandGuidelines: brandGuidelinesFileContent ?? undefined, // Changed from brandGuidelinesFileContent
        referenceBlogUrls: [values.referenceUrl1, values.referenceUrl2, values.referenceUrl3].filter(url => url && url.trim() !== '') as string[],
      };
      const result: GenerateBlogPostOutput = await generateBlogPost(inputForAI);
      setGeneratedContent(result.blogPostContent);  // Changed from blogPost
      setGeneratedMetaTitle(result.metaTitle);
      setGeneratedMetaDescription(result.metaDescription);
      // Assuming referenceFetchResults is part of GenerateBlogPostOutput as per the type, if not, adjust
      // setReferenceFetchResults(result.referenceFetchResults || []); 

      if (editorRef.current) editorRef.current.innerHTML = result.blogPostContent; // Changed from blogPost
      toast({ title: 'Blog Post Generated!', description: 'Your content and meta tags are ready for review.' });
      
      // result.referenceFetchResults?.forEach(fetchAttempt => { // This depends on how referenceFetchResults is structured now
      //   if (fetchAttempt.error) toast({ title: 'Reference URL Fetch Error', description: `Could not fetch ${fetchAttempt.url}: ${fetchAttempt.error}`, variant: 'destructive', duration: 7000 });
      //   else if (fetchAttempt.htmlContent) toast({ title: 'Reference URL Fetched', description: `Successfully fetched content from ${fetchAttempt.url} for structural analysis.`, duration: 5000 });
      // });
      await runPostGenerationAnalyses(result.blogPostContent, values.blogTitle, values.primaryKeyword, result.metaTitle, result.metaDescription, values.targetWordCount);
    } catch (error: any) {
      toast({ title: 'Generation Failed', description: error.message || 'Could not generate blog post.', variant: 'destructive' });
    } finally {
      setIsGenerating(false);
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
    resetScoresAndHighlights();
    // setReferenceFetchResults([]); // This depends on how referenceFetchResults is structured now
    try {
      const inputForAI: RegenerateBlogPostInput = {
        blogTitle: currentValues.blogTitle,
        primaryKeyword: currentValues.primaryKeyword,
        secondaryKeyword: currentValues.secondaryKeyword,
        tone: currentValues.tone,
        targetWordCount: Number(currentValues.targetWordCount), 
        referenceBlogUrls: [currentValues.referenceUrl1, currentValues.referenceUrl2, currentValues.referenceUrl3].filter(url => url && url.trim() !== '') as string[],
        knowledgeBase: knowledgeFileContent ?? undefined, 
        brandGuidelines: brandGuidelinesFileContent ?? undefined,
      };
      const result: RegenerateBlogPostOutput = await regenerateBlogPost(inputForAI);
      setGeneratedContent(result.blogPostContent); // Changed from blogPost
      setGeneratedMetaTitle(result.metaTitle);
      setGeneratedMetaDescription(result.metaDescription);
      // setReferenceFetchResults(result.referenceFetchResults || []); // This depends on how referenceFetchResults is structured now
      if (editorRef.current) editorRef.current.innerHTML = result.blogPostContent; // Changed from blogPost
      toast({ title: 'Blog Post Regenerated!', description: 'Content and meta tags have been updated.' });

      // result.referenceFetchResults?.forEach(fetchAttempt => { // This depends on how referenceFetchResults is structured now
      //   if (fetchAttempt.error) toast({ title: 'Reference URL Fetch Error', description: `Could not fetch ${fetchAttempt.url}: ${fetchAttempt.error}`, variant: 'destructive', duration: 7000 });
      //   else if (fetchAttempt.htmlContent) toast({ title: 'Reference URL Fetched', description: `Successfully fetched content from ${fetchAttempt.url}.`, duration: 5000 });
      // });
      await runPostGenerationAnalyses(result.blogPostContent, currentValues.blogTitle, currentValues.primaryKeyword, result.metaTitle, result.metaDescription, Number(currentValues.targetWordCount));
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
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = editorRef.current.innerHTML; 
    const highlights = Array.from(tempDiv.querySelectorAll('span.ai-highlight'));
    highlights.forEach(span => {
      const parent = span.parentNode;
      if (parent) {
        while (span.firstChild) { parent.insertBefore(span.firstChild, span); }
        parent.removeChild(span);
        parent.normalize(); 
      }
    });
    return tempDiv.innerHTML;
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
      await saveBlogPost(currentUser.uid, blogTitle, contentToSave, generatedMetaTitle, generatedMetaDescription, writerName); // Added meta fields
      toast({ title: 'Content Saved!', description: `Blog post "${blogTitle}" has been saved successfully.` });
      queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser.uid] });
      setGeneratedContent(contentToSave); 
      resetHumanizationTracking(); 
    } catch (error: any) {
      toast({ title: 'Save Failed', description: `Error: ${error.message || 'Could not save blog post.'}`, variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

 const handleCheckAIScoreInternal = async (contentToCheck?: string) => {
    removeHighlights(); 
    const currentEditorText = contentToCheck || editorRef.current?.innerText;
    if (!currentEditorText || !currentEditorText.trim()) {
      setAiContentAnalysis({ score: 0, justification: "N/A", flaggedSegments: [] }); // Changed aiLikelihoodScore to score
      return;
    }
    setIsCheckingAIScore(true);
    setAiContentAnalysis({ score: 0, justification: "Checking...", flaggedSegments: [] }); // Changed aiLikelihoodScore to score
    try {
      const result = await analyzeContentAuthenticity({ content: currentEditorText }); // Changed textContent to content
      setAiContentAnalysis(result);
      let toastMessage = `AI Content Score: ${result.score}% (Estimated). ${result.justification}`; // Changed aiLikelihoodScore to score
      if (result.flaggedSegments && result.flaggedSegments.length > 0) {
        highlightFlaggedSegments(result.flaggedSegments);
        toastMessage += " Problematic segments highlighted with suggestions on hover.";
      } else {
        toastMessage += " No specific problematic segments were automatically highlighted by the AI for this score."
      }
      toast({
        title: `AI Score: ${result.score}%`, // Changed aiLikelihoodScore to score
        description: toastMessage,
        duration: 10000, 
      });
    } catch (error: any) {
      setAiContentAnalysis({ score: 0, justification: "Error", flaggedSegments: [] }); // Changed aiLikelihoodScore to score
      toast({ title: 'AI Score Check Failed', description: error.message || 'Could not analyze content authenticity.', variant: 'destructive' });
    } finally {
      setIsCheckingAIScore(false);
    }
  };
  
  const handleCheckPlagiarismScoreInternal = () => {
    setIsCheckingPlagiarism(true);
    setPlagiarismScore("Checking...");
    setTimeout(() => {
      const scoreValue = Math.floor(Math.random() * 15); 
      setPlagiarismScore(scoreValue + "%");
      toast({ title: `Plagiarism Score: ${scoreValue}% (Simulated)`, description: 'This is a placeholder. Real plagiarism detection needs specialized services.', duration: 7000 });
      setIsCheckingPlagiarism(false);
    }, 1500); 
  };

  const handleHumanize = async () => {
    removeHighlights();
    const currentFormValues = form.getValues();
    const requiredFields: (keyof BlogGenerationFormValues)[] = ['blogTitle', 'primaryKeyword', 'secondaryKeyword', 'tone', 'targetWordCount'];
    const allFieldsValid = await form.trigger(requiredFields);

    if (!allFieldsValid) {
        toast({ title: 'Form Incomplete for Humanization', description: 'Humanization requires Blog Title, Keywords, Tone, and Word Count.', variant: 'destructive', duration: 7000 });
        return;
    }

    setIsHumanizing(true);
    resetScoresAndHighlights(); 
    
    toast({ title: 'Humanize Stage 1/2: Regenerating Content...', description: 'Creating a highly humanized base text.' });
    let contentForIteration = '';
    let currentMetaTitle = generatedMetaTitle; 
    let currentMetaDescription = generatedMetaDescription;

    try {
        const regenInput: RegenerateBlogPostInput = {
            blogTitle: currentFormValues.blogTitle,
            primaryKeyword: currentFormValues.primaryKeyword,
            secondaryKeyword: currentFormValues.secondaryKeyword,
            tone: currentFormValues.tone,
            targetWordCount: Number(currentFormValues.targetWordCount),
            referenceBlogUrls: [currentFormValues.referenceUrl1, currentFormValues.referenceUrl2, currentFormValues.referenceUrl3].filter(url => url && url.trim() !== '') as string[],
            knowledgeBase: knowledgeFileContent ?? undefined,
            brandGuidelines: brandGuidelinesFileContent ?? undefined,
        };
        const regenResult = await regenerateBlogPost(regenInput);
        contentForIteration = regenResult.blogPostContent; // Changed from blogPost
        currentMetaTitle = regenResult.metaTitle;
        currentMetaDescription = regenResult.metaDescription;

        setGeneratedContent(contentForIteration);
        setGeneratedMetaTitle(currentMetaTitle);
        setGeneratedMetaDescription(currentMetaDescription);
        // setReferenceFetchResults(regenResult.referenceFetchResults || []); // Depends on regenResult structure
        if (editorRef.current) editorRef.current.innerHTML = contentForIteration;
        toast({ title: 'Humanize Stage 1/2 Complete!', description: 'Base content regenerated. Now starting iterative refinement.' });
    } catch (error: any) {
        toast({ title: 'Humanize Stage 1 Failed (Regeneration)', description: error.message || 'Could not regenerate base content.', variant: 'destructive' });
        setIsHumanizing(false);
        return; 
    }

    let lastAchievedAIScore: number | null = null;
    const MAX_HUMANIZE_ATTEMPTS = 3;

    for (let attempt = 1; attempt <= MAX_HUMANIZE_ATTEMPTS; attempt++) {
        toast({ title: `Humanize Stage 2: Attempt ${attempt}/${MAX_HUMANIZE_ATTEMPTS}...`, description: "AI is further refining..." });
        try {
            const humanizeInput: AdvancedHumanizeTextInput = {
                htmlContent: contentForIteration, 
                blogTitle: currentFormValues.blogTitle,
                primaryKeyword: currentFormValues.primaryKeyword,
                secondaryKeyword: currentFormValues.secondaryKeyword,
                tone: currentFormValues.tone,
                targetWordCount: Number(currentFormValues.targetWordCount),
            };
            const humanizationResult: AdvancedHumanizeTextOutput = await advancedHumanizeText(humanizeInput);
            contentForIteration = humanizationResult.humanizedHtmlContent; 
            
            setGeneratedContent(contentForIteration); 
            if (editorRef.current) editorRef.current.innerHTML = contentForIteration;

            const plainTextForScore = editorRef.current?.innerText || "";
            if (!plainTextForScore.trim()) {
                lastAchievedAIScore = 100; 
                toast({ title: `Humanize Attempt ${attempt} Result`, description: "Content became empty, stopping refinement." });
                setAiContentAnalysis({score: lastAchievedAIScore, justification: "Content became empty during humanization.", flaggedSegments: []}); // Changed aiLikelihoodScore to score
                break;
            }
            const scoreResult = await analyzeContentAuthenticity({ content: plainTextForScore }); // Changed textContent to content
            lastAchievedAIScore = scoreResult.score; // Changed aiLikelihoodScore to score
            setAiContentAnalysis(scoreResult); 
            
            let toastMessage = `Refinement Attempt ${attempt} - AI Score: ${lastAchievedAIScore}%. ${scoreResult.justification}`;
            if (scoreResult.flaggedSegments && scoreResult.flaggedSegments.length > 0 && (lastAchievedAIScore <= 5 || attempt === MAX_HUMANIZE_ATTEMPTS) ) {
                 highlightFlaggedSegments(scoreResult.flaggedSegments);
                 toastMessage += " Problematic segments highlighted.";
            }
            toast({ title: `Refinement Attempt ${attempt} AI Score: ${lastAchievedAIScore}%`, description: toastMessage, duration: 8000 });
            
            if (typeof lastAchievedAIScore === 'number' && lastAchievedAIScore <= 5) {
                toast({ title: 'Humanization Successful!', description: `AI score reached ${lastAchievedAIScore}%. Stopping early.` });
                break; 
            }
            if (attempt < MAX_HUMANIZE_ATTEMPTS) {
                await new Promise(resolve => setTimeout(resolve, 1000)); 
            }
        } catch (error: any) {
            toast({ title: `Humanize Refinement Attempt ${attempt} Failed`, description: error.message || 'Could not refine content.', variant: 'destructive' });
            break; 
        }
    }
    
    setIsHumanizing(false);
    if (editorRef.current) { 
        handleCheckPlagiarismScoreInternal(); 
        await runPostGenerationAnalyses(editorRef.current.innerHTML, currentFormValues.blogTitle, currentFormValues.primaryKeyword, currentMetaTitle, currentMetaDescription, Number(currentFormValues.targetWordCount));
    }
  };

  const handleRewritePlagiarism = async () => {
    removeHighlights();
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
    resetScoresAndHighlights(); 
    try {
      const inputForAI: RewritePlagiarismFreeInput = {
        htmlContent: currentEditorContent,
        blogTitle: currentFormValues.blogTitle,
        primaryKeyword: currentFormValues.primaryKeyword,
        secondaryKeyword: currentFormValues.secondaryKeyword,
        tone: currentFormValues.tone,
        targetWordCount: Number(currentFormValues.targetWordCount),
      };
      const result = await rewritePlagiarismFree(inputForAI);
      const newContent = result.rewrittenHtmlContent;
      setGeneratedContent(newContent);
      if (editorRef.current) editorRef.current.innerHTML = newContent;
      toast({ title: 'Content Rewritten (Plagiarism-Free)!', description: 'The blog post has been processed. Scores will be updated.' });

      await handleCheckAIScoreInternal(editorRef.current?.innerText);
      handleCheckPlagiarismScoreInternal();
      await runPostGenerationAnalyses(newContent, currentFormValues.blogTitle, currentFormValues.primaryKeyword, generatedMetaTitle, generatedMetaDescription, Number(currentFormValues.targetWordCount));
    } catch (error: any) {
      toast({ title: 'Rewrite Failed', description: error.message || 'Could not rewrite the content.', variant: 'destructive' });
    } finally {
      setIsRewritingPlagiarism(false);
    }
  };

  const handleCheckOnPageSEOScoreManually = async () => {
    const currentEditorContent = getCleanedHtmlForSave(); 
    if (!currentEditorContent.trim()) {
      toast({ title: 'Nothing to Analyze', description: 'Please write or generate content in the editor first.', variant: 'destructive' });
      return;
    }
    const currentFormValues = form.getValues();
    const requiredFields: (keyof BlogGenerationFormValues)[] = ['blogTitle', 'primaryKeyword', 'targetWordCount'];
    const allRequiredFieldsValid = await form.trigger(requiredFields);
    if (!allRequiredFieldsValid) {
      toast({ title: 'Form Incomplete for SEO Analysis', description: 'On-Page SEO Score requires Blog Title, Primary Keyword, and Target Word Count.', variant: 'destructive', duration: 8000 });
      requiredFields.forEach(field => {
        if (!form.getFieldState(field).isDirty && !form.getValues(field)) {
          form.setError(field, { type: 'manual', message: `${field.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())} is required.` });
        }
      });
      return;
    }
    await runPostGenerationAnalyses(currentEditorContent, currentFormValues.blogTitle, currentFormValues.primaryKeyword, generatedMetaTitle, generatedMetaDescription, Number(currentFormValues.targetWordCount));
  };

  const handleEditorInput = (e: React.FormEvent<HTMLDivElement>) => {
    const currentText = e.currentTarget.innerText;
    setEditorWordCount(countWords(currentText));
  
    const isUserEdit = e.nativeEvent instanceof InputEvent; 
    if (isUserEdit) {
        setAiContentAnalysis(null); 
        setPlagiarismScore("N/A");
        setRankingPotential(null);
        resetHumanizationTracking();
    }
  };

  const allOperationsDisabled = isGenerating || isRegenerating || isSaving || isHumanizing || isCheckingAIScore || isCheckingPlagiarism || isRewritingPlagiarism || isEstimatingRanking;

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
      <Card className="lg:col-span-1 shadow-lg rounded-xl">
        <CardHeader>
          <CardTitle className="text-2xl flex items-center gap-2"><Wand2 className="h-6 w-6 text-primary" /> Blog Generator</CardTitle>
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
                      <Input placeholder="e.g., The Future of AI Writing" {...field} />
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
                      <Input placeholder="e.g., AI writing tools" {...field} />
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
                      <Input placeholder="e.g., content creation" {...field} />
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
                      <Input type="number" placeholder="e.g., 500" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-medium">Reference Blogs (Optional)</h3>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                         <Button type="button" variant="ghost" size="icon" className="h-5 w-5 p-0">
                           <Info className="h-4 w-4 text-muted-foreground" />
                         </Button>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs">
                        <p>Provide URLs of up to 3 top-ranking blogs for your primary keyword or topic. The AI will analyze their structure (headings, flow) for inspiration. Content will NOT be copied. Fetching might fail for sites with anti-bot measures or heavy JavaScript.</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                {[1, 2, 3].map((num) => (
                  <FormField
                    key={num}
                    control={form.control}
                    name={`referenceUrl${num}` as keyof BlogGenerationFormValues}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel htmlFor={`referenceUrl${num}`}>Reference URL {num}</FormLabel>
                        <FormControl>
                          <Input id={`referenceUrl${num}`} placeholder={`https://example.com/blog-post-${num}`} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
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
          </Form>
          <div className="mt-6">
            {(rankingPotential || isEstimatingRanking) ? (
                <RankingPotentialGauge
                    score={rankingPotential?.score ?? (isEstimatingRanking ? null : 0) } // Changed from potentialScore
                    justification={rankingPotential?.justification}
                    positivePoints={rankingPotential?.positivePoints}
                    areasForImprovement={rankingPotential?.areasForImprovement}
                />
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2 shadow-lg rounded-xl">
        <CardHeader>
          <CardTitle className="text-2xl">Generated Content</CardTitle>
          <CardDescription>Review and edit your AI-generated blog post and meta tags below. Highlighted words indicate potential AI-like phrases with suggestions on hover.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col">
        <TooltipProvider>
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

          <div
            ref={editorRef}
            contentEditable={true}
            onInput={handleEditorInput}
            className="editable-div mt-2 flex-grow min-h-[400px] w-full rounded-md border border-input bg-background px-3 py-2 text-base leading-relaxed ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:text-sm"
            data-placeholder="Your generated blog post will appear here..."
          />
          <p className="text-xs text-muted-foreground text-right mt-1">
            {editorWordCount} words
          </p>

          <div className="mt-6 space-y-6"> 
            <div className="space-y-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button onClick={handleHumanize} className="w-full bg-primary hover:bg-primary/90 text-primary-foreground" disabled={allOperationsDisabled}>
                      {isHumanizing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                      Humanize it
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Regenerates content then iteratively humanizes & checks AI score (up to 3 times or until score &lt;= 5%).</p>
                  </TooltipContent>
                </Tooltip>
                <Button onClick={handleRewritePlagiarism} className="w-full bg-primary hover:bg-primary/90 text-primary-foreground" disabled={allOperationsDisabled}>
                  {isRewritingPlagiarism ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Replace className="mr-2 h-4 w-4" />}
                  Rewrite (Plagiarism-Free)
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Button onClick={() => handleCheckAIScoreInternal()} variant="outline" className="w-full" disabled={allOperationsDisabled || isCheckingAIScore}>
                  {isCheckingAIScore ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Percent className="mr-2 h-4 w-4" />}
                  Check AI Score
                </Button>
                <Button onClick={handleCheckPlagiarismScoreInternal} variant="outline" className="w-full" disabled={allOperationsDisabled || isCheckingPlagiarism}>
                  {isCheckingPlagiarism ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
                  Check Plagiarism Score
                </Button>
              </div>
               <div className="mt-2"> 
                <Button 
                  onClick={handleCheckOnPageSEOScoreManually} 
                  variant="outline" 
                  className="w-full" 
                  disabled={allOperationsDisabled || !editorRef.current?.innerHTML.trim()}
                >
                  {isEstimatingRanking ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <GaugeCircle className="mr-2 h-4 w-4" />}
                  Check On-Page SEO Score
                </Button>
              </div>
            </div>
             <Button onClick={handleSaveContent} className="w-full bg-primary hover:bg-primary/90 text-primary-foreground" disabled={allOperationsDisabled}>
              {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save Content
            </Button>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="p-4">
                  <CardTitle className="text-sm font-medium text-muted-foreground">AI Content Score</CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-0 text-center">
                  <p className="text-4xl font-bold">
                    {aiContentAnalysis ? `${aiContentAnalysis.score}%` : 'N/A'} 
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="p-4">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Plagiarism Score</CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-0 text-center">
                  <p className="text-4xl font-bold">{plagiarismScore}</p>
                </CardContent>
              </Card>
            </div>
          </div>
        </TooltipProvider>
        </CardContent>
      </Card>
    </div>
  );
}

    