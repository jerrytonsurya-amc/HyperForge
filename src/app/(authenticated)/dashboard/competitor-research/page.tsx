
'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Loader2, FileSearch, FileText } from 'lucide-react';
import { analyzeCompetitorUrl, type AnalyzeCompetitorUrlOutput } from '@/ai/flows/analyze-competitor-url-flow';
import { RankingPotentialGauge } from '@/components/dashboard/ranking-potential-gauge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Badge } from '@/components/ui/badge';
import { Brain, SearchCheck, BarChart3, Info, MessageSquareQuote, Lightbulb } from 'lucide-react';

const researchSchema = z.object({
  url: z.string().url({ message: 'Please enter a valid URL.' }),
});

type ResearchFormValues = z.infer<typeof researchSchema>;

export default function ContentResearchPage() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalyzeCompetitorUrlOutput | null>(null);
  const [scrapedMetadata, setScrapedMetadata] = useState<{ title: string; metaDescription: string; wordCount: number } | null>(null);

  const form = useForm<ResearchFormValues>({
    resolver: zodResolver(researchSchema),
    defaultValues: {
      url: '',
    },
  });

  const handleAnalyzeUrl = async (values: ResearchFormValues) => {
    setIsLoading(true);
    setAnalysisResult(null);
    setScrapedMetadata(null);
    try {
      const result = await analyzeCompetitorUrl({ url: values.url });
      setAnalysisResult(result);

      if (result.scrapedData) {
        setScrapedMetadata(result.scrapedData);
      }

      if (result.error) {
        toast({ title: 'Analysis Error', description: result.error, variant: 'destructive' });
      } else {
        toast({ title: 'Analysis Complete', description: `Successfully analyzed ${result.url}` });
      }
    } catch (error: any) {
      toast({ title: 'Analysis Failed', description: error.message || 'An unexpected error occurred.', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl flex items-center gap-2"><FileSearch className="h-6 w-6 text-primary" /> Content Research</CardTitle>
          <CardDescription>Enter a URL to analyze its on-page SEO and estimate its AI content percentage.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleAnalyzeUrl)} className="space-y-4">
              <FormField
                control={form.control}
                name="url"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>URL</FormLabel>
                    <FormControl>
                      <Input placeholder="https://example.com/blog-post" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileSearch className="mr-2 h-4 w-4" />}
                Analyze URL
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      {isLoading && (
        <div className="flex items-center justify-center py-10">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
          <p className="ml-4 text-muted-foreground">Analyzing URL... this may take a moment.</p>
        </div>
      )}

      {analysisResult && !analysisResult.error && (
        <div className="space-y-6">
          <h2 className="text-xl font-headline font-semibold text-center">Analysis for: <a href={analysisResult.url} target="_blank" rel="noopener noreferrer" className="text-primary underline break-all">{analysisResult.url}</a></h2>
          
          {scrapedMetadata && (
              <Card>
                  <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2">
                          <FileText className="h-5 w-5 text-primary" /> Scraped Page Information
                      </CardTitle>
                      <CardDescription>
                          This is the information extracted from the URL and used for analysis.
                      </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                      <div>
                          <p className="font-semibold">Title:</p>
                          <p className="text-muted-foreground">{scrapedMetadata.title}</p>
                      </div>
                      <div>
                          <p className="font-semibold">Meta Description:</p>
                          <p className="text-muted-foreground">{scrapedMetadata.metaDescription}</p>
                      </div>
                      <div>
                          <p className="font-semibold">Estimated Word Count:</p>
                          <p className="text-muted-foreground">{scrapedMetadata.wordCount}</p>
                      </div>
                  </CardContent>
              </Card>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {analysisResult.aiAnalysis ? (
               <Card>
                <CardHeader className="p-4">
                  <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                    <Brain className="h-4 w-4" /> AI Authenticity Score
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-0 text-center">
                  <p className="text-4xl font-bold">
                    {analysisResult.aiAnalysis.authenticityScore}%
                  </p>
                   <p className="text-xs text-muted-foreground mt-1 capitalize">
                      ({analysisResult.aiAnalysis.authenticityScore <= 30 ? 'Likely Human' : analysisResult.aiAnalysis.authenticityScore <= 60 ? 'Mixed Signals' : 'Likely AI'})
                    </p>
                </CardContent>
              </Card>
            ) : (
                <Card className="flex items-center justify-center p-4">
                    <p className="text-muted-foreground">AI analysis was not available.</p>
                </Card>
            )}

            {analysisResult.seoAnalysis ? (
                <RankingPotentialGauge {...analysisResult.seoAnalysis} />
            ) : (
                <Card className="flex items-center justify-center p-4">
                    <p className="text-muted-foreground">SEO analysis was not available.</p>
                </Card>
            )}
          </div>
           {analysisResult.aiAnalysis && (
              <Accordion type="single" collapsible className="w-full mt-4">
                <AccordionItem value="ai-characteristics-analysis">
                  <AccordionTrigger>
                    <div className="flex items-center gap-2 text-base">
                        <SearchCheck className="h-5 w-5 text-primary" /> Detailed AI Content Analysis
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-3 p-1">
                    <div>
                      <h4 className="font-semibold text-sm flex items-center gap-1"><BarChart3 className="h-4 w-4 text-primary/80" />Perplexity: <Badge variant="secondary" className="capitalize ml-1">{analysisResult.aiAnalysis.detailedAnalysis.perplexityIndicator}</Badge></h4>
                      <p className="text-xs text-muted-foreground pl-5">{analysisResult.aiAnalysis.detailedAnalysis.perplexityJustification}</p>
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm flex items-center gap-1"><BarChart3 className="h-4 w-4 text-primary/80" />Burstiness: <Badge variant="secondary" className="capitalize ml-1">{analysisResult.aiAnalysis.detailedAnalysis.burstinessIndicator}</Badge></h4>
                      <p className="text-xs text-muted-foreground pl-5">{analysisResult.aiAnalysis.detailedAnalysis.burstinessJustification}</p>
                    </div>
                     <div>
                      <h4 className="font-semibold text-sm flex items-center gap-1"><MessageSquareQuote className="h-4 w-4 text-primary/80" />Pattern Analysis:</h4>
                      <p className="text-xs text-muted-foreground pl-5">{analysisResult.aiAnalysis.detailedAnalysis.patternAnalysis}</p>
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm flex items-center gap-1"><Info className="h-4 w-4 text-primary/80" />Stylistic Observations:</h4>
                      <p className="text-xs text-muted-foreground pl-5">{analysisResult.aiAnalysis.detailedAnalysis.stylisticObservations}</p>
                    </div>
                    {analysisResult.aiAnalysis.suggestionsForImprovement && analysisResult.aiAnalysis.suggestionsForImprovement.length > 0 && (
                        <div>
                        <h4 className="font-semibold text-sm flex items-center gap-1"><Lightbulb className="h-4 w-4 text-primary/80" />Suggestions for Improvement:</h4>
                        <ul className="list-disc list-inside text-xs text-muted-foreground pl-5 mt-1 space-y-0.5">
                            {analysisResult.aiAnalysis.suggestionsForImprovement.map((suggestion, idx) => <li key={`suggestion-${idx}`}>{suggestion}</li>)}
                        </ul>
                        </div>
                    )}
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            )}
        </div>
      )}
    </div>
  );
}
