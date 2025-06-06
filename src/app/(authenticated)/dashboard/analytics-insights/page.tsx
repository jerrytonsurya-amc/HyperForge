import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Construction } from "lucide-react";

export default function AnalyticsInsightsPage() {
  return (
    <div className="space-y-6">
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="font-headline text-2xl">Analytics Insights</CardTitle>
          <CardDescription>Unlock insights from your data with AI-powered analysis.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center min-h-[300px] text-center">
          <Construction className="h-16 w-16 text-primary mb-4" />
          <h2 className="text-xl font-semibold mb-2">Feature Under Construction</h2>
          <p className="text-muted-foreground">
            The AI Data Insights Engine is currently being developed. 
            Soon, you&apos;ll be able to upload spreadsheets and get AI-driven summaries, observations, and visualizations.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
