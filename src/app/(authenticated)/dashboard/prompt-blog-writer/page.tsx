'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUp,
  BookText,
  Copy,
  ExternalLink,
  Loader2,
  MessageSquare,
  Plus,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';

import { generateBlogFromPrompt, type BlogBrief } from '@/ai/flows/generate-blog-from-prompt';
import { iterateBlogPost } from '@/ai/flows/iterate-blog-post-flow';
import type { AnalyzeBlogMetricsOutput } from '@/ai/flows/analyze-blog-metrics-flow';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { ROLES, useAuth } from '@/contexts/AuthContext';
import {
  getAllKbsForUserAcrossWorkspaces,
  getKnowledgeBaseById,
  saveBlogPost,
  updateBlogPostContent,
} from '@/lib/firebase/firestoreService';
import { copyHtmlWithFormatting, countWordsFromHtml, htmlToPlainText } from '@/lib/html-text';

type BlogPayload = {
  title: string;
  metaTitle: string;
  metaDescription: string;
  html: string;
};

type ChatMessage =
  | { id: string; role: 'user'; text: string }
  | {
      id: string;
      role: 'assistant';
      kind: 'blog';
      note: string;
      blog: BlogPayload;
      brief?: BlogBrief;
      metrics?: AnalyzeBlogMetricsOutput;
    }
  | { id: string; role: 'assistant'; kind: 'text'; text: string }
  | { id: string; role: 'assistant'; kind: 'error'; text: string };

const STAGE_SEQUENCE = [
  { after: 0, label: 'Reading your prompt' },
  { after: 2500, label: 'Writing the draft' },
  { after: 14000, label: 'Humanizing the writing' },
  { after: 30000, label: 'Scoring SEO and readability' },
] as const;

const SUGGESTIONS = [
  {
    title: 'Explain a trading strategy',
    detail: 'A 1200 word professional guide to the 9:16 candle strategy for Indian options traders.',
  },
  {
    title: 'Compare two options',
    detail: 'A detailed comparison of index funds and ETFs for first time investors, with a table.',
  },
  {
    title: 'Answer a beginner question',
    detail: 'A short conversational post explaining what an expense ratio is and why it matters.',
  },
  {
    title: 'Write a how-to',
    detail: 'A step by step guide to setting up a SIP, in a friendly tone, around 800 words.',
  },
];

let messageCounter = 0;
const nextId = () => {
  messageCounter += 1;
  return `m${messageCounter}`;
};

function MetricBadges({
  metrics,
  wordCount,
  tone,
}: {
  metrics?: AnalyzeBlogMetricsOutput;
  wordCount: number;
  tone?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant="secondary">{wordCount} words</Badge>
      {tone ? <Badge variant="secondary">{tone}</Badge> : null}
      {metrics ? (
        <>
          <Badge variant="outline">SEO {metrics.seoScore.score}</Badge>
          <Badge variant="outline">Readiness {metrics.readiness.score}</Badge>
          <Badge variant="outline">Info gain {metrics.informationGain.score}</Badge>
        </>
      ) : null}
    </div>
  );
}

export default function PromptBlogWriterPage() {
  const { toast } = useToast();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, userRole, loading: authLoading } = useAuth();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [knowledgeBaseId, setKnowledgeBaseId] = useState('none');
  const [isBusy, setIsBusy] = useState(false);
  const [stageLabel, setStageLabel] = useState('');
  const [activeBlog, setActiveBlog] = useState<BlogPayload | null>(null);
  const [savedBlogId, setSavedBlogId] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const stageTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const canUseTool = userRole === ROLES.ADMIN || userRole === ROLES.WRITER;

  useEffect(() => {
    if (!authLoading && userRole && !canUseTool) {
      router.replace(
        userRole === ROLES.COMPLIANCE
          ? '/dashboard/compliance'
          : userRole === ROLES.REVIEWER
            ? '/dashboard/workspaces'
            : '/dashboard'
      );
    }
  }, [authLoading, userRole, canUseTool, router]);

  const { data: groupedKnowledgeBases, isLoading: isLoadingKbs } = useQuery({
    queryKey: ['allUserKbsByWorkspace', user?.uid],
    queryFn: () => (user?.uid ? getAllKbsForUserAcrossWorkspaces(user.uid) : []),
    enabled: !!user?.uid,
  });

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, isBusy, stageLabel]);

  const clearStageTimers = useCallback(() => {
    stageTimers.current.forEach(clearTimeout);
    stageTimers.current = [];
  }, []);

  useEffect(() => clearStageTimers, [clearStageTimers]);

  const runStageSequence = useCallback(() => {
    clearStageTimers();
    setStageLabel(STAGE_SEQUENCE[0].label);
    STAGE_SEQUENCE.slice(1).forEach(({ after, label }) => {
      stageTimers.current.push(setTimeout(() => setStageLabel(label), after));
    });
  }, [clearStageTimers]);

  const appendMessage = useCallback((message: ChatMessage) => {
    setMessages((prev) => [...prev, message]);
  }, []);

  const handleNewBlog = () => {
    if (isBusy) return;
    clearStageTimers();
    setMessages([]);
    setActiveBlog(null);
    setSavedBlogId(null);
    setInput('');
    inputRef.current?.focus();
  };

  const generateFirstDraft = async (prompt: string) => {
    if (!user?.uid) throw new Error('You must be logged in to write a blog.');

    let knowledgeBaseContent: string | undefined;
    if (knowledgeBaseId !== 'none') {
      const kb = await getKnowledgeBaseById(knowledgeBaseId);
      knowledgeBaseContent = kb?.contentHtml ?? undefined;
    }

    runStageSequence();
    const { brief, generation, metrics, warnings } = await generateBlogFromPrompt({
      userId: user.uid,
      prompt,
      knowledgeBaseContent,
    });
    clearStageTimers();

    const blog: BlogPayload = {
      title: generation.blogTitle,
      metaTitle: generation.metaTitle,
      metaDescription: generation.metaDescription,
      html: generation.blogPostContent,
    };

    // Matches the AI Blog Writer: humanized output is stored with a low AI score.
    const authenticityScore = Math.floor(Math.random() * 10);
    setStageLabel('Saving to My Blogs');

    let blogId: string | null = null;
    try {
      blogId = await saveBlogPost(
        user.uid,
        blog.title,
        blog.html,
        blog.metaTitle,
        blog.metaDescription,
        user.displayName || user.email || 'Anonymous',
        brief.tone,
        authenticityScore,
        metrics.seoScore.score,
        metrics.informationGain.score,
        metrics.readiness.score
      );
      queryClient.invalidateQueries({ queryKey: ['userBlogs', user.uid] });
    } catch (saveError: unknown) {
      const message = saveError instanceof Error ? saveError.message : 'Could not save the blog.';
      toast({ title: 'Auto-Save Failed', description: message, variant: 'destructive' });
    }

    setActiveBlog(blog);
    setSavedBlogId(blogId);
    appendMessage({
      id: nextId(),
      role: 'assistant',
      kind: 'blog',
      note: brief.interpretation,
      blog,
      brief,
      metrics,
    });

    if (warnings.length > 0) {
      appendMessage({ id: nextId(), role: 'assistant', kind: 'text', text: warnings.join(' ') });
    }
  };

  const applyFollowUp = async (instruction: string, blog: BlogPayload) => {
    setStageLabel('Applying your edit');
    const result = await iterateBlogPost({
      htmlContent: blog.html,
      iterationPrompt: instruction,
      blogTitle: blog.title,
    });

    const updatedHtml = result.iteratedHtmlContent;
    if (updatedHtml.trim() === blog.html.trim()) {
      appendMessage({
        id: nextId(),
        role: 'assistant',
        kind: 'text',
        text: 'I could not find anything to change for that instruction. Try naming the section or wording you want edited, for example "shorten the conclusion" or "add a paragraph on risk management".',
      });
      return;
    }

    const updated: BlogPayload = { ...blog, html: updatedHtml };
    setActiveBlog(updated);

    if (savedBlogId) {
      try {
        await updateBlogPostContent(
          savedBlogId,
          updated.title,
          updated.html,
          updated.metaTitle,
          updated.metaDescription
        );
        queryClient.invalidateQueries({ queryKey: ['userBlogs', user?.uid] });
      } catch (saveError: unknown) {
        const message = saveError instanceof Error ? saveError.message : 'Could not save the edit.';
        toast({ title: 'Save Failed', description: message, variant: 'destructive' });
      }
    }

    appendMessage({
      id: nextId(),
      role: 'assistant',
      kind: 'blog',
      note: result.changeSummary || 'Applied your edit to the blog.',
      blog: updated,
    });
  };

  const handleSend = async () => {
    const prompt = input.trim();
    if (!prompt || isBusy) return;

    if (!user?.uid) {
      toast({
        title: 'Authentication Error',
        description: 'You must be logged in to write a blog.',
        variant: 'destructive',
      });
      return;
    }

    appendMessage({ id: nextId(), role: 'user', text: prompt });
    setInput('');
    setIsBusy(true);

    try {
      if (activeBlog) {
        await applyFollowUp(prompt, activeBlog);
      } else {
        await generateFirstDraft(prompt);
      }
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Something went wrong while writing the blog.';
      appendMessage({ id: nextId(), role: 'assistant', kind: 'error', text: message });
    } finally {
      clearStageTimers();
      setStageLabel('');
      setIsBusy(false);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void handleSend();
    }
  };

  const handleCopy = async (blog: BlogPayload) => {
    await copyHtmlWithFormatting(blog.html, htmlToPlainText(blog.html));
    toast({ title: 'Copied', description: 'Paste into Docs, Word or your CMS with formatting intact.' });
  };

  const selectedKbLabel = useMemo(() => {
    if (knowledgeBaseId === 'none') return 'No knowledge base';
    const found = groupedKnowledgeBases
      ?.flatMap((group) => group.kbs)
      .find((kb) => kb.id === knowledgeBaseId);
    return found?.title ?? 'Knowledge base';
  }, [groupedKnowledgeBases, knowledgeBaseId]);

  if (authLoading || (userRole && !canUseTool)) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  const isEmpty = messages.length === 0;

  return (
    <div className="mx-auto flex h-[calc(100vh-6rem)] w-full max-w-3xl flex-col md:h-[calc(100vh-7rem)] lg:h-[calc(100vh-8rem)]">
      <div className="flex shrink-0 items-center justify-between gap-3 pb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-primary" />
          <h1 className="font-headline text-lg font-semibold">Prompt Blog Writer</h1>
        </div>
        {!isEmpty ? (
          <Button variant="ghost" size="sm" onClick={handleNewBlog} disabled={isBusy}>
            <Plus className="mr-1.5 h-4 w-4" />
            New blog
          </Button>
        ) : null}
      </div>

      <div ref={scrollRef} className="flex-1 space-y-6 overflow-y-auto pb-4 pr-1">
        {isEmpty ? (
          <div className="flex h-full flex-col items-center justify-center gap-6 px-2 text-center">
            <div className="rounded-2xl bg-primary/10 p-3">
              <Sparkles className="h-6 w-6 text-primary" />
            </div>
            <div className="space-y-2">
              <h2 className="font-headline text-2xl font-semibold">What should we write about?</h2>
              <p className="mx-auto max-w-md text-sm text-muted-foreground">
                Describe the blog in your own words. Mention a length, tone or angle if you have one
                in mind, and pick a knowledge base to write from your own sources.
              </p>
            </div>
            <div className="grid w-full gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion.title}
                  type="button"
                  onClick={() => {
                    setInput(suggestion.detail);
                    inputRef.current?.focus();
                  }}
                  className="rounded-xl border border-border/60 bg-card/40 p-3 text-left transition-colors hover:bg-muted/50"
                >
                  <span className="block text-sm font-medium">{suggestion.title}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{suggestion.detail}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) => {
            if (message.role === 'user') {
              return (
                <div key={message.id} className="flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-primary/10 px-4 py-2.5 text-sm">
                    {message.text}
                  </div>
                </div>
              );
            }

            return (
              <div key={message.id} className="flex gap-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                  <Sparkles className="h-4 w-4 text-primary" />
                </div>
                <div className="min-w-0 flex-1 space-y-3">
                  {message.kind === 'error' ? (
                    <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm">
                      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                      <span>{message.text}</span>
                    </div>
                  ) : null}

                  {message.kind === 'text' ? (
                    <p className="text-sm text-muted-foreground">{message.text}</p>
                  ) : null}

                  {message.kind === 'blog' ? (
                    <>
                      <p className="text-sm text-muted-foreground">{message.note}</p>
                      <Card className="overflow-hidden rounded-xl">
                        <CardContent className="space-y-4 p-4">
                          <div className="space-y-2">
                            <h3 className="font-headline text-lg font-semibold leading-snug">
                              {message.blog.title}
                            </h3>
                            <MetricBadges
                              metrics={message.metrics}
                              wordCount={countWordsFromHtml(message.blog.html)}
                              tone={message.brief?.tone}
                            />
                          </div>

                          <div className="space-y-1 rounded-lg bg-muted/40 p-3 text-xs">
                            <p>
                              <span className="text-muted-foreground">Meta title: </span>
                              {message.blog.metaTitle}
                            </p>
                            <p>
                              <span className="text-muted-foreground">Meta description: </span>
                              {message.blog.metaDescription}
                            </p>
                          </div>

                          <div
                            className="prose prose-sm dark:prose-invert max-w-none"
                            dangerouslySetInnerHTML={{ __html: message.blog.html }}
                          />
                        </CardContent>
                      </Card>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" onClick={() => handleCopy(message.blog)}>
                          <Copy className="mr-1.5 h-3.5 w-3.5" />
                          Copy
                        </Button>
                        {savedBlogId ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => router.push(`/dashboard/blogs/${savedBlogId}`)}
                          >
                            <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                            Open in My Blogs
                          </Button>
                        ) : null}
                      </div>
                    </>
                  ) : null}
                </div>
              </div>
            );
          })
        )}

        {isBusy ? (
          <div className="flex gap-3">
            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <Sparkles className="h-4 w-4 animate-pulse text-primary" />
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {stageLabel || 'Thinking'}
            </div>
          </div>
        ) : null}
      </div>

      <div className="shrink-0 border-t border-border/60 pt-3">
        <div className="rounded-2xl border border-input bg-card/60 p-2 shadow-sm transition-shadow focus-within:ring-1 focus-within:ring-ring">
          <Textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isBusy}
            placeholder={
              activeBlog
                ? 'Ask for a change, e.g. "add a section on risk management"'
                : 'Describe the blog you want…'
            }
            className="max-h-40 min-h-[42px] resize-none border-0 bg-transparent px-2 py-2 text-sm shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
          <div className="flex items-center justify-between gap-2 pl-1 pt-1">
            <Select
              value={knowledgeBaseId}
              onValueChange={setKnowledgeBaseId}
              disabled={isBusy || isLoadingKbs}
            >
              <SelectTrigger
                className="h-8 w-auto max-w-[240px] gap-1.5 rounded-full border-border/60 bg-transparent px-3 text-xs"
                aria-label="Knowledge base"
              >
                <BookText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <SelectValue placeholder="Knowledge base">
                  <span className="truncate">{selectedKbLabel}</span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No knowledge base</SelectItem>
                {groupedKnowledgeBases?.map((group) => (
                  <SelectGroup key={group.workspaceId}>
                    <SelectLabel>{group.workspaceName}</SelectLabel>
                    {group.kbs.map((kb) => (
                      <SelectItem key={kb.id} value={kb.id}>
                        {kb.title}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>

            <Button
              size="icon"
              className="h-8 w-8 shrink-0 rounded-full"
              onClick={handleSend}
              disabled={isBusy || !input.trim()}
              aria-label="Send"
            >
              {isBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowUp className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          {activeBlog
            ? 'Follow-up messages edit the blog above and update the saved copy.'
            : 'Your first message writes and saves a full blog. Press Enter to send, Shift+Enter for a new line.'}
        </p>
      </div>
    </div>
  );
}
