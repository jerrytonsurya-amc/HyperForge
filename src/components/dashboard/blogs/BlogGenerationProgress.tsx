'use client';

import type { ComponentType } from 'react';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import {
  BookOpenCheck,
  Check,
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
  detail: string;
  icon: ComponentType<{ className?: string }>;
}[] = [
  { id: 'preparing', label: 'Prepare', detail: 'Loading brief and knowledge base…', icon: BookOpenCheck },
  { id: 'researching', label: 'Research', detail: 'Gathering reference insights…', icon: Search },
  { id: 'writing', label: 'Write', detail: 'Drafting high-value content…', icon: Wand2 },
  { id: 'humanizing', label: 'Humanize', detail: 'Making the prose sound natural…', icon: Sparkles },
  { id: 'analyzing', label: 'Analyze', detail: 'Scoring SEO and quality…', icon: BookOpenCheck },
  { id: 'saving', label: 'Save', detail: 'Saving to My Blogs…', icon: Save },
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
  const truncatedTitle =
    blogTitle && blogTitle.length > 48 ? `${blogTitle.slice(0, 48)}…` : blogTitle;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3">
      <div className="absolute inset-0 bg-background/70 backdrop-blur-sm" />

      <div className="relative z-10 w-full max-w-sm rounded-xl border border-white/10 bg-slate-950/95 p-4 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-sky-500 shadow-md shadow-primary/25">
            <Loader2 className="h-5 w-5 animate-spin text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-headline text-base font-semibold text-white">Crafting your blog</h2>
            <p className="mt-0.5 truncate text-xs text-slate-400">
              {truncatedTitle ? `“${truncatedTitle}”` : 'Gemini 3.1 Flash-Lite is writing…'}
            </p>
          </div>
          <span className="shrink-0 text-xs font-medium text-primary">{progress}%</span>
        </div>

        <div className="mt-3 space-y-1.5">
          <Progress
            value={progress}
            className="h-1.5 bg-white/10"
            indicatorClassName="bg-gradient-to-r from-primary to-sky-400"
          />
          <p className="text-xs text-slate-300">
            <span className="font-medium text-white">{activeStage.label}:</span> {activeStage.detail}
          </p>
        </div>

        <div className="mt-3 flex items-center justify-between gap-1">
          {STAGES.map((item, index) => {
            const isComplete = currentIndex > index || stage === 'done';
            const isActive = item.id === stage;

            return (
              <div key={item.id} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <div
                  className={cn(
                    'flex h-6 w-6 items-center justify-center rounded-full border text-[10px] transition-colors',
                    isActive && 'border-primary bg-primary text-white',
                    isComplete && !isActive && 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300',
                    !isActive && !isComplete && 'border-white/10 bg-white/5 text-slate-500'
                  )}
                >
                  {isComplete && !isActive ? (
                    <Check className="h-3 w-3" />
                  ) : isActive ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <span>{index + 1}</span>
                  )}
                </div>
                <span
                  className={cn(
                    'w-full truncate text-center text-[10px] leading-tight',
                    isActive ? 'font-medium text-white' : isComplete ? 'text-emerald-300/80' : 'text-slate-500'
                  )}
                >
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
