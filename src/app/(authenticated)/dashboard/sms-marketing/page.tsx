"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { generateSms } from "@/ai/flows/generate-sms";
import { Loader2, Send, Copy } from "lucide-react";

const smsMarketingSchema = z.object({
  productDescription: z.string().min(1, "Product description is required"),
  targetAudience: z.string().min(1, "Target audience is required"),
  targetCTRGoal: z.coerce.number().optional(),
  primaryGoal: z.string().min(1, "Primary goal is required"),
  additionalPrompt: z.string().optional(),
});

type SmsMarketingFormValues = z.infer<typeof smsMarketingSchema>;

export default function SmsMarketingPage() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [generatedSms, setGeneratedSms] = useState<string | null>(null);
  const [charCount, setCharCount] = useState(0);

  const form = useForm<SmsMarketingFormValues>({
    resolver: zodResolver(smsMarketingSchema),
  });

  const productDescription = form.watch("productDescription");

  useEffect(() => {
    setCharCount(generatedSms?.length || 0);
  }, [generatedSms]);

  const handleGenerateSms = async (values: SmsMarketingFormValues) => {
    setIsLoading(true);
    setGeneratedSms(null);
    try {
      const result = await generateSms(values);
      setGeneratedSms(result.smsMessage);
      toast({ title: "SMS Generated", description: "SMS message generated successfully." });
    } catch (error) {
      console.error("Error generating SMS:", error);
      toast({ title: "Error", description: "Failed to generate SMS message.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };
  
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
      .then(() => toast({ title: "Copied!", description: "SMS copied to clipboard." }))
      .catch(() => toast({ title: "Error", description: "Failed to copy SMS.", variant: "destructive" }));
  };

  return (
    <div className="space-y-6">
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="font-headline text-2xl">SMS Campaign Builder</CardTitle>
          <CardDescription>Craft concise and effective SMS messages for your marketing campaigns.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(handleGenerateSms)} className="space-y-4">
            <div>
              <Label htmlFor="productDescription">Product/Service Description</Label>
              <Textarea id="productDescription" {...form.register("productDescription")} placeholder="e.g., Eco-friendly water bottles, 50% off this week!" rows={3}/>
              {form.formState.errors.productDescription && <p className="text-sm text-destructive">{form.formState.errors.productDescription.message}</p>}
            </div>
            <div>
              <Label htmlFor="targetAudience">Target Audience</Label>
              <Input id="targetAudience" {...form.register("targetAudience")} placeholder="e.g., Students, young professionals, eco-conscious shoppers" />
              {form.formState.errors.targetAudience && <p className="text-sm text-destructive">{form.formState.errors.targetAudience.message}</p>}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="targetCTRGoal">Target CTR Goal (%) (Optional)</Label>
                <Input id="targetCTRGoal" type="number" {...form.register("targetCTRGoal")} placeholder="e.g., 5" />
              </div>
              <div>
                <Label htmlFor="primaryGoal">Primary Goal of SMS</Label>
                <Input id="primaryGoal" {...form.register("primaryGoal")} placeholder="e.g., Drive website traffic, promote new product, event reminder" />
                {form.formState.errors.primaryGoal && <p className="text-sm text-destructive">{form.formState.errors.primaryGoal.message}</p>}
              </div>
            </div>
            <div>
              <Label htmlFor="additionalPrompt">Additional Prompt (Optional)</Label>
              <Textarea id="additionalPrompt" {...form.register("additionalPrompt")} placeholder="e.g., Include a sense of urgency, mention free shipping" rows={2}/>
            </div>
            <Button type="submit" className="w-full sm:w-auto" disabled={isLoading}>
              {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              Generate SMS
            </Button>
          </form>
        </CardContent>
      </Card>

      {generatedSms && (
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="font-headline text-xl">Generated SMS Message</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea value={generatedSms} readOnly rows={3} className="bg-muted/50 mb-2" />
            <div className="flex justify-between items-center text-sm">
              <p className={charCount > 140 ? "text-destructive" : "text-muted-foreground"}>
                Character count: {charCount} / 140
              </p>
              <Button variant="outline" size="sm" onClick={() => copyToClipboard(generatedSms)}>
                <Copy className="mr-2 h-3 w-3" /> Copy SMS
              </Button>
            </div>
            {charCount > 140 && (
              <p className="text-destructive text-xs mt-1">Warning: SMS message exceeds 140 characters.</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
