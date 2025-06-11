
"use client";

import type { EstimateRankingPotentialOutput } from "@/ai/flows/estimate-ranking-potential-flow";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { ListChecks, AlertTriangle, CheckCircle2 } from "lucide-react";

interface RankingPotentialGaugeProps extends Partial<EstimateRankingPotentialOutput> {
  score: number | null; // Allow null for loading/error states
}

export function RankingPotentialGauge({
  score,
  justification,
  positivePoints,
  areasForImprovement,
}: RankingPotentialGaugeProps) {
  const displayScore = score ?? 0;

  let scoreColor = "bg-destructive"; // Default to red for low scores
  if (displayScore > 75) {
    scoreColor = "bg-green-500"; // Green for high scores
  } else if (displayScore > 40) {
    scoreColor = "bg-yellow-500"; // Yellow for medium scores
  }

  return (
    <Card className="shadow-md">
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2">
          SEO Score Potential
          {score === null && <Badge variant="outline">Estimating...</Badge>}
        </CardTitle>
        {justification && <CardDescription>{justification}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <Progress value={displayScore} className={cn("h-4 flex-1", scoreColor)} />
          <span className="text-2xl font-bold">{displayScore}%</span>
        </div>
        
        {positivePoints && positivePoints.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold mb-1 flex items-center gap-1">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              Positive Points:
            </h4>
            <ul className="list-disc list-inside text-xs text-muted-foreground space-y-0.5">
              {positivePoints.map((point, index) => (
                <li key={`positive-${index}`}>{point}</li>
              ))}
            </ul>
          </div>
        )}

        {areasForImprovement && areasForImprovement.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold mb-1 flex items-center gap-1">
              <AlertTriangle className="h-4 w-4 text-yellow-600" />
              Areas for Improvement:
            </h4>
            <ul className="list-disc list-inside text-xs text-muted-foreground space-y-0.5">
              {areasForImprovement.map((area, index) => (
                <li key={`improvement-${index}`}>{area}</li>
              ))}
            </ul>
          </div>
        )}
         {score !== null && (!positivePoints || positivePoints.length === 0) && (!areasForImprovement || areasForImprovement.length === 0) && justification && !justification.toLowerCase().includes("error") && !justification.toLowerCase().includes("estimating") && (
          <p className="text-xs text-muted-foreground">Further details might be available in the justification above.</p>
        )}
      </CardContent>
    </Card>
  );
}

// Helper function to apply cn conditionally, if you decide to use it.
// For now, simple string concatenation is used for progress bar color.
function cn(...classes: string[]) {
  return classes.filter(Boolean).join(' ')
}
