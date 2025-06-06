"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { analyzeCompetitorContent, type AnalyzeCompetitorContentOutput } from "@/ai/flows/analyze-competitor-content";
import { Loader2, SearchCheck, ExternalLink } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

const competitorResearchSchema = z.object({
  competitorUrl: z.string().url({ message: "Please enter a valid competitor URL." }),
  userPageUrl: z.string().url({ message: "Please enter a valid URL for your page." }).optional().or(z.literal('')),
});

type CompetitorResearchFormValues = z.infer<typeof competitorResearchSchema>;

export default function CompetitorResearchPage() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalyzeCompetitorContentOutput | null>(null);

  const form = useForm<CompetitorResearchFormValues>({
    resolver: zodResolver(competitorResearchSchema),
  });

  const handleAnalyzeContent = async (values: CompetitorResearchFormValues) => {
    setIsLoading(true);
    setAnalysisResult(null);
    try {
      const result = await analyzeCompetitorContent({
        competitorUrl: values.competitorUrl,
        userPageUrl: values.userPageUrl || undefined,
      });
      setAnalysisResult(result);
      toast({ title: "Analysis Complete", description: "Competitor content analysis finished successfully." });
    } catch (error) {
      console.error("Error analyzing content:", error);
      toast({ title: "Error", description: "Failed to analyze content. Check URLs and try again.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="font-headline text-2xl">Competitor Analysis Engine</CardTitle>
          <CardDescription>Analyze competitor content and get actionable insights.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(handleAnalyzeContent)} className="space-y-4">
            <div>
              <Label htmlFor="competitorUrl">Competitor&apos;s Blog URL</Label>
              <Input id="competitorUrl" {...form.register("competitorUrl")} placeholder="https://competitor.com/blog-post" />
              {form.formState.errors.competitorUrl && <p className="text-sm text-destructive">{form.formState.errors.competitorUrl.message}</p>}
            </div>
            <div>
              <Label htmlFor="userPageUrl">Your Page URL (Optional for Comparison)</Label>
              <Input id="userPageUrl" {...form.register("userPageUrl")} placeholder="https://yoursite.com/your-blog-post" />
              {form.formState.errors.userPageUrl && <p className="text-sm text-destructive">{form.formState.errors.userPageUrl.message}</p>}
            </div>
            <Button type="submit" className="w-full sm:w-auto" disabled={isLoading}>
              {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <SearchCheck className="mr-2 h-4 w-4" />}
              Analyze Content
            </Button>
          </form>
        </CardContent>
      </Card>

      {analysisResult && (
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="font-headline text-xl">Analysis Results</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {analysisResult.fetchError && (
                <div className="p-3 bg-destructive/10 border border-destructive text-destructive rounded-md text-sm">
                    <p><strong>Fetch Error:</strong> {analysisResult.fetchError}</p>
                </div>
            )}
            <div>
              <h3 className="font-semibold text-lg mb-1">Competitor&apos;s Strengths:</h3>
              <Textarea value={analysisResult.competitorStrengths} readOnly rows={5} className="bg-muted/50" />
            </div>
            <div>
              <h3 className="font-semibold text-lg mb-1">Improvement Suggestions for You:</h3>
              <Textarea value={analysisResult.improvementSuggestions} readOnly rows={5} className="bg-muted/50"/>
            </div>
            {analysisResult.competitorSummary && (
              <div>
                <h3 className="font-semibold text-lg mb-1">Competitor Page Summary:</h3>
                <Textarea value={analysisResult.competitorSummary} readOnly rows={3} className="bg-muted/50"/>
              </div>
            )}
            {analysisResult.userPageSummary && (
              <div>
                <h3 className="font-semibold text-lg mb-1">Your Page Summary:</h3>
                <Textarea value={analysisResult.userPageSummary} readOnly rows={3} className="bg-muted/50"/>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
