
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import type { AnalyzeBlogMetricsOutput } from '@/ai/flows/analyze-blog-metrics-flow';
import { Lightbulb, FileText, Bot, Search, BarChart, ShieldAlert, CheckCircle, AlertCircle } from "lucide-react";

interface MetricDisplayProps {
  title: string;
  score: number;
  justification: string;
  icon: React.ElementType;
  positive_points?: string[];
  points_for_improvement?: string[];
}

const MetricDisplay: React.FC<MetricDisplayProps> = ({ title, score, justification, icon: Icon, positive_points, points_for_improvement }) => {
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
        
        {(positive_points && positive_points.length > 0) || (points_for_improvement && points_for_improvement.length > 0) ? (
          <Accordion type="single" collapsible className="w-full mt-3">
            <AccordionItem value="details" className="border-b-0">
              <AccordionTrigger className="text-xs py-1 hover:no-underline">Show Details</AccordionTrigger>
              <AccordionContent className="pt-2 space-y-3">
                {positive_points && positive_points.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold text-green-600 flex items-center gap-1"><CheckCircle className="h-3 w-3" /> Strengths:</h4>
                    <ul className="list-disc list-inside text-xs text-muted-foreground space-y-1 mt-1 pl-2">
                      {positive_points.map((point, index) => <li key={`pos-${index}`}>{point}</li>)}
                    </ul>
                  </div>
                )}
                {points_for_improvement && points_for_improvement.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold text-destructive flex items-center gap-1"><AlertCircle className="h-3 w-3" /> For Improvement:</h4>
                    <ul className="list-disc list-inside text-xs text-muted-foreground space-y-1 mt-1 pl-2">
                      {points_for_improvement.map((point, index) => <li key={`neg-${index}`}>{point}</li>)}
                    </ul>
                  </div>
                )}
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        ) : null}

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
        <MetricDisplay 
            title="Content Overlap" 
            score={contentOverlapDisplayScore} 
            justification={metrics.contentOverlap.justification} 
            icon={ShieldAlert}
            points_for_improvement={metrics.contentOverlap.points_for_improvement}
            positive_points={metrics.contentOverlap.positive_points}
        />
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
