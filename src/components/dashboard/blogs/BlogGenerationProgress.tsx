'use client';

import type { ComponentType } from 'react';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import {
  BookOpenCheck,
  CheckCircle2,
  Circle,
  Loader2,
  Save,
  Search,
  Sparkles,
  Wand2,
} from 'lucide-react';

export type GenerationStage =
  | 'idle'
  | 'preparing'
  | 'researching'
  | 'writing'
  | 'humanizing'
  | 'analyzing'
  | 'saving'
  | 'done';

const STAGES: {
  id: Exclude<GenerationStage, 'idle' | 'done'>;
  label: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'preparing',
    label: 'Preparing inputs',
    description: 'Loading brief details and knowledge base',
    icon: BookOpenCheck,
  },
  {
    id: 'researching',
    label: 'Deep research',
    description: 'Gathering insights and reference material',
    icon: Search,
  },
  {
    id: 'writing',
    label: 'Writing the blog',
    description: 'Drafting high informational-gain content',
    icon: Wand2,
  },
  {
    id: 'humanizing',
    label: 'Humanizing prose',
    description: 'Rewriting for a natural, human voice',
    icon: Sparkles,
  },
  {
    id: 'analyzing',
    label: 'Analyzing quality',
    description: 'Scoring SEO, readiness and information gain',
    icon: BookOpenCheck,
  },
  {
    id: 'saving',
    label: 'Saving your draft',
    description: 'Storing the finished blog to My Blogs',
    icon: Save,
  },
];

const STAGE_ORDER: GenerationStage[] = STAGES.map((s) => s.id);

function getStageIndex(stage: GenerationStage) {
  if (stage === 'idle') return -1;
  if (stage === 'done') return STAGE_ORDER.length;
  return STAGE_ORDER.indexOf(stage);
}

function getProgressValue(stage: GenerationStage) {
  const index = getStageIndex(stage);
  if (index < 0) return 0;
  if (stage === 'done') return 100;
  return Math.round(((index + 0.55) / STAGE_ORDER.length) * 100);
}

interface BlogGenerationProgressProps {
  open: boolean;
  stage: GenerationStage;
  blogTitle?: string;
}

export function BlogGenerationProgress({
  open,
  stage,
  blogTitle,
}: BlogGenerationProgressProps) {
  if (!open) return null;

  const currentIndex = getStageIndex(stage);
  const progress = getProgressValue(stage);
  const activeStage = STAGES.find((s) => s.id === stage) ?? STAGES[2];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-md" />

      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-slate-950 via-slate-900 to-blue-950 shadow-2xl">
        <div className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-primary/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -right-10 h-56 w-56 rounded-full bg-sky-500/10 blur-3xl" />

        <div className="relative space-y-6 p-6 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <div className="relative mb-5 flex h-20 w-20 items-center justify-center">
              <div className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
              <div className="absolute inset-2 animate-pulse rounded-full border border-primary/40" />
              <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-primary to-sky-500 shadow-lg shadow-primary/30">
                <Loader2 className="h-8 w-8 animate-spin text-white" />
              </div>
            </div>

            <h2 className="font-headline text-xl font-semibold text-white sm:text-2xl">
              Crafting your blog
            </h2>
            <p className="mt-2 max-w-sm text-sm text-slate-300">
              Gemini Pro is researching and writing
              {blogTitle ? (
                <>
                  {' '}
                  <span className="font-medium text-white">“{blogTitle}”</span>
                </>
              ) : (
                ' your article'
              )}
              . This can take a little longer for richer content.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-medium text-primary">{activeStage.label}</span>
              <span>{progress}%</span>
            </div>
            <Progress
              value={progress}
              className="h-2 bg-white/10"
              indicatorClassName="bg-gradient-to-r from-primary via-sky-400 to-cyan-300"
            />
            <p className="text-center text-sm text-slate-300">{activeStage.description}</p>
          </div>

          <ol className="space-y-2.5">
            {STAGES.map((item, index) => {
              const Icon = item.icon;
              const isComplete = currentIndex > index || stage === 'done';
              const isActive = item.id === stage;

              return (
                <li
                  key={item.id}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border px-3 py-2.5 transition-all duration-300',
                    isActive && 'border-primary/40 bg-primary/10 shadow-sm shadow-primary/10',
                    isComplete && !isActive && 'border-emerald-500/20 bg-emerald-500/5',
                    !isActive && !isComplete && 'border-white/5 bg-white/[0.02] opacity-55'
                  )}
                >
                  <div className="mt-0.5 shrink-0">
                    {isComplete && !isActive ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : isActive ? (
                      <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    ) : (
                      <Circle className="h-5 w-5 text-slate-500" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Icon
                        className={cn(
                          'h-4 w-4',
                          isActive ? 'text-primary' : isComplete ? 'text-emerald-400' : 'text-slate-500'
                        )}
                      />
                      <p
                        className={cn(
                          'text-sm font-medium',
                          isActive ? 'text-white' : isComplete ? 'text-emerald-100' : 'text-slate-400'
                        )}
                      >
                        {item.label}
                      </p>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">{item.description}</p>
                  </div>
                </li>
              );
            })}
          </ol>

          <p className="text-center text-[11px] text-slate-500">
            Please keep this tab open while generation finishes.
          </p>
        </div>
      </div>
    </div>
  );
}
