import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Mic2 } from "lucide-react";

export default function MeetingAssistantPage() {
  return (
    <div className="space-y-6">
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="font-headline text-2xl">AI Meeting Assistant</CardTitle>
          <CardDescription>Get summaries, action items, and language detection from your meetings.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center min-h-[300px] text-center">
          <Mic2 className="h-16 w-16 text-primary mb-4" />
          <h2 className="text-xl font-semibold mb-2">Feature Under Construction</h2>
          <p className="text-muted-foreground">
            The AI Meeting Assistant with live voice transcription is coming soon! 
            This feature will help you capture key meeting details effortlessly.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
