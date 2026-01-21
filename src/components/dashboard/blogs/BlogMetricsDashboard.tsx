
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import type { AnalyzeBlogMetricsOutput } from '@/ai/flows/analyze-blog-metrics-flow';
import { Lightbulb, FileText, Bot, Search, BarChart, ShieldAlert } from "lucide-react";

interface MetricDisplayProps {
  title: string;
  score: number;
  justification: string;
  icon: React.ElementType;
}

const MetricDisplay: React.FC<MetricDisplayProps> = ({ title, score, justification, icon: Icon }) => {
  let scoreColor = "bg-destructive";
  if (score > 75) scoreColor = "bg-green-500";
  else if (score > 40) scoreColor = "bg-yellow-500";

  return (
    <Card>
      <CardHeader className="p-4 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
          <Icon className="h-4 w-4" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="flex items-center gap-3">
          <span className="text-3xl font-bold">{score}%</span>
          <Progress value={score} className={cn("h-3 flex-1", scoreColor)} />
        </div>
        <p className="text-xs text-muted-foreground mt-2">{justification}</p>
      </CardContent>
    </Card>
  );
};


interface BlogMetricsDashboardProps {
  metrics: AnalyzeBlogMetricsOutput | null;
}

export function BlogMetricsDashboard({ metrics }: BlogMetricsDashboardProps) {
  if (!metrics) {
    return null;
  }

  // Note: For Content Overlap, we display 100 - score because the AI returns an *originality* score.
  // A high originality score means low overlap.
  const contentOverlapDisplayScore = 100 - metrics.contentOverlap.score;

  return (
    <div className="space-y-6 mt-6">
       <Card className="bg-muted/30">
        <CardHeader>
            <CardTitle>Overall Summary</CardTitle>
        </CardHeader>
        <CardContent>
            <p className="text-sm text-muted-foreground">{metrics.overallSummary}</p>
        </CardContent>
       </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <MetricDisplay title="Information Gain" {...metrics.informationGain} icon={Lightbulb} />
        <MetricDisplay title="Readiness Score" {...metrics.readiness} icon={FileText} />
        <MetricDisplay title="AI Score" {...metrics.aiScore} icon={Bot} />
        <MetricDisplay title="SEO Score" {...metrics.seoScore} icon={Search} />
        <MetricDisplay title="GenAI Engine Opt." {...metrics.generativeEngineOptimization} icon={BarChart} />
        <MetricDisplay title="Content Overlap" score={contentOverlapDisplayScore} justification={metrics.contentOverlap.justification} icon={ShieldAlert} />
      </div>

       <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="recommendations">
                <AccordionTrigger>Key Recommendations</AccordionTrigger>
                <AccordionContent>
                    <ul className="list-disc list-inside space-y-2 text-sm text-muted-foreground">
                       {metrics.keyRecommendations.map((rec, index) => <li key={index}>{rec}</li>)}
                    </ul>
                </AccordionContent>
            </AccordionItem>
        </Accordion>
    </div>
  );
}
