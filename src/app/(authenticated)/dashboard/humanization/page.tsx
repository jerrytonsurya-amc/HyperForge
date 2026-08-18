'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Copy, Loader2, Sparkles, Wand2 } from 'lucide-react';

import { humanizeStandaloneText } from '@/ai/flows/humanize-standalone-text';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { useAuth, ROLES } from '@/contexts/AuthContext';

const TONE_OPTIONS = [
  'Conversational',
  'Informative',
  'Casual',
  'Formal',
  'Humorous',
  'Persuasive',
  'Technical',
  'Academic',
  'Empathetic',
  'Storytelling',
] as const;

type ToneOption = (typeof TONE_OPTIONS)[number];

function countWordsFromHtml(html: string): number {
  const text = html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return 0;
  return text.split(' ').length;
}

async function copyWithFormatting(html: string, plain: string) {
  try {
    if (typeof ClipboardItem !== 'undefined') {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plain], { type: 'text/plain' }),
        }),
      ]);
      return;
    }
  } catch {
    // Fall through to plain-text copy.
  }
  await navigator.clipboard.writeText(plain);
}

export default function HumanizationPage() {
  const { toast } = useToast();
  const router = useRouter();
  const { user, userRole, loading: authLoading } = useAuth();
  const editorRef = useRef<HTMLDivElement>(null);

  const [tone, setTone] = useState<ToneOption>('Conversational');
  const [isHumanizing, setIsHumanizing] = useState(false);
  const [inputWordCount, setInputWordCount] = useState(0);
  const [humanizedHtml, setHumanizedHtml] = useState('');
  const [humanizedPlainText, setHumanizedPlainText] = useState('');
  const [wordCountAfter, setWordCountAfter] = useState(0);
  const [unavoidableTriggers, setUnavoidableTriggers] = useState<string[]>([]);

  const canUseTool = userRole === ROLES.ADMIN || userRole === ROLES.WRITER;

  useEffect(() => {
    if (!authLoading && userRole && userRole !== ROLES.ADMIN && userRole !== ROLES.WRITER) {
      router.replace(
        userRole === ROLES.COMPLIANCE
          ? '/dashboard/compliance'
          : userRole === ROLES.REVIEWER
            ? '/dashboard/workspaces'
            : '/dashboard'
      );
    }
  }, [userRole, authLoading, router]);

  const updateInputWordCount = useCallback(() => {
    const html = editorRef.current?.innerHTML ?? '';
    setInputWordCount(countWordsFromHtml(html));
  }, []);

  const handlePaste = () => {
    // Keep browser HTML paste so headings, lists and inline styles survive.
    requestAnimationFrame(updateInputWordCount);
  };

  const handleHumanize = async () => {
    const editor = editorRef.current;
    const content = editor?.innerHTML?.trim() ?? '';
    const visibleText = editor?.innerText?.trim() ?? '';

    if (!visibleText) {
      toast({
        title: 'Text required',
        description: 'Paste or type the text you want to humanize.',
        variant: 'destructive',
      });
      return;
    }

    if (!user) {
      toast({
        title: 'Authentication Error',
        description: 'You must be logged in to humanize text.',
        variant: 'destructive',
      });
      return;
    }

    setIsHumanizing(true);
    try {
      const result = await humanizeStandaloneText({ content, tone });
      setHumanizedHtml(result.humanizedHtml);
      setHumanizedPlainText(result.humanizedPlainText);
      setWordCountAfter(result.wordCountAfter);
      setUnavoidableTriggers(result.unavoidableTriggers ?? []);
      toast({
        title: 'Text humanized',
        description: 'Formatting was preserved. Review the result on the right.',
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Could not humanize this text.';
      toast({ title: 'Humanization failed', description: message, variant: 'destructive' });
    } finally {
      setIsHumanizing(false);
    }
  };

  const handleCopy = async (format: 'formatted' | 'plain' | 'html') => {
    if (!humanizedHtml) {
      toast({ title: 'Nothing to copy', description: 'Humanize some text first.', variant: 'destructive' });
      return;
    }

    if (format === 'plain') {
      await navigator.clipboard.writeText(humanizedPlainText);
      toast({ title: 'Copied', description: 'Plain text copied to clipboard.' });
      return;
    }

    if (format === 'html') {
      await navigator.clipboard.writeText(humanizedHtml);
      toast({ title: 'Copied', description: 'HTML copied to clipboard.' });
      return;
    }

    await copyWithFormatting(humanizedHtml, humanizedPlainText);
    toast({ title: 'Copied', description: 'Formatted text copied. Paste into Docs, Word or an editor.' });
  };

  const wordDelta = useMemo(() => {
    if (!humanizedHtml || !inputWordCount) return null;
    const delta = wordCountAfter - inputWordCount;
    const sign = delta > 0 ? '+' : '';
    return `${sign}${delta}`;
  }, [humanizedHtml, inputWordCount, wordCountAfter]);

  if (authLoading || (userRole && !canUseTool)) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-2xl font-semibold flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-primary" />
          Humanization
        </h1>
        <p className="text-muted-foreground mt-1">
          Paste any draft. We run HyperForge&apos;s humanization algorithm and return the rewrite with the same structure, headings, lists and inline formatting.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card className="shadow-lg rounded-xl">
          <CardHeader>
            <CardTitle className="text-xl">Original text</CardTitle>
            <CardDescription>
              Type or paste from Google Docs, Word or a CMS. Formatted paste is kept as HTML.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              ref={editorRef}
              contentEditable={!isHumanizing}
              suppressContentEditableWarning
              onInput={updateInputWordCount}
              onPaste={handlePaste}
              data-placeholder="Paste your text here…"
              className="humanize-editor min-h-[360px] w-full rounded-md border border-input bg-background px-3 py-2 leading-relaxed ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 prose prose-sm dark:prose-invert max-w-none empty:before:content-[attr(data-placeholder)] empty:before:text-muted-foreground empty:before:pointer-events-none"
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="w-full sm:max-w-[220px] space-y-2">
                <Label htmlFor="humanize-tone">Tone</Label>
                <Select
                  value={tone}
                  onValueChange={(value) => setTone(value as ToneOption)}
                  disabled={isHumanizing}
                >
                  <SelectTrigger id="humanize-tone">
                    <SelectValue placeholder="Choose a tone" />
                  </SelectTrigger>
                  <SelectContent>
                    {TONE_OPTIONS.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <p className="text-xs text-muted-foreground sm:text-right">{inputWordCount} words</p>
            </div>
            <Button onClick={handleHumanize} disabled={isHumanizing} className="w-full sm:w-auto">
              {isHumanizing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Humanizing…
                </>
              ) : (
                <>
                  <Wand2 className="mr-2 h-4 w-4" />
                  Humanize text
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-lg rounded-xl">
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle className="text-xl">Humanized result</CardTitle>
                <CardDescription>
                  Same layout as the original. Copy formatted text to keep headings, lists and emphasis.
                </CardDescription>
              </div>
              {humanizedHtml ? (
                <p className="shrink-0 text-xs text-muted-foreground">
                  {wordCountAfter} words{wordDelta ? ` (${wordDelta})` : ''}
                </p>
              ) : null}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {!humanizedHtml ? (
              <div className="flex min-h-[360px] items-center justify-center rounded-md border border-dashed border-input px-6 text-center text-sm text-muted-foreground">
                Humanized text will appear here with formatting intact.
              </div>
            ) : (
              <>
                <Tabs defaultValue="formatted">
                  <TabsList>
                    <TabsTrigger value="formatted">Formatted</TabsTrigger>
                    <TabsTrigger value="html">HTML</TabsTrigger>
                  </TabsList>
                  <TabsContent value="formatted">
                    <div
                      className="min-h-[320px] w-full rounded-md border border-input bg-background px-3 py-2 prose prose-sm dark:prose-invert max-w-none"
                      dangerouslySetInnerHTML={{ __html: humanizedHtml }}
                    />
                  </TabsContent>
                  <TabsContent value="html">
                    <pre className="min-h-[320px] overflow-auto whitespace-pre-wrap rounded-md border border-input bg-muted/40 p-3 text-xs">
                      {humanizedHtml}
                    </pre>
                  </TabsContent>
                </Tabs>
                {unavoidableTriggers.length > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Kept for meaning: {unavoidableTriggers.join(', ')}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <Button variant="default" onClick={() => handleCopy('formatted')}>
                    <Copy className="mr-2 h-4 w-4" />
                    Copy formatted
                  </Button>
                  <Button variant="outline" onClick={() => handleCopy('plain')}>
                    Copy plain text
                  </Button>
                  <Button variant="outline" onClick={() => handleCopy('html')}>
                    Copy HTML
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
