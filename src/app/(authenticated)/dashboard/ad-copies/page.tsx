"use client";

import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { generateAdCopies, type GenerateAdCopiesOutput } from "@/ai/flows/generate-ad-copies";
import { Loader2, Sparkles, Copy } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";

const adCopiesSchema = z.object({
  adPlatform: z.enum(["Google Ads", "Bing Ads"]),
  exactMatchKeywords: z.string().min(1, "Exact match keywords are required"),
  phraseMatchKeywords: z.string().min(1, "Phrase match keywords are required"),
  broadMatchKeywords: z.string().min(1, "Broad match keywords are required"),
});

type AdCopiesFormValues = z.infer<typeof adCopiesSchema>;

const AD_PLATFORMS: AdCopiesFormValues['adPlatform'][] = ["Google Ads", "Bing Ads"];

export default function AdCopiesPage() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [adCopiesResult, setAdCopiesResult] = useState<GenerateAdCopiesOutput | null>(null);

  const form = useForm<AdCopiesFormValues>({
    resolver: zodResolver(adCopiesSchema),
    defaultValues: {
      adPlatform: "Google Ads",
    },
  });

  const handleGenerateAdCopies = async (values: AdCopiesFormValues) => {
    setIsLoading(true);
    setAdCopiesResult(null);
    try {
      const result = await generateAdCopies(values);
      setAdCopiesResult(result);
      toast({ title: "Ad Copies Generated", description: "Ad copies generated successfully." });
    } catch (error) {
      console.error("Error generating ad copies:", error);
      toast({ title: "Error", description: "Failed to generate ad copies.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
      .then(() => toast({ title: "Copied!", description: "Text copied to clipboard." }))
      .catch(() => toast({ title: "Error", description: "Failed to copy text.", variant: "destructive" }));
  };

  return (
    <div className="space-y-6">
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="font-headline text-2xl">Ad Copy Generator</CardTitle>
          <CardDescription>Create high-performing ad copies for your campaigns.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(handleGenerateAdCopies)} className="space-y-4">
            <div>
              <Label htmlFor="adPlatform">Ad Platform</Label>
              <Controller
                name="adPlatform"
                control={form.control}
                render={({ field }) => (
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select ad platform" />
                    </SelectTrigger>
                    <SelectContent>
                      {AD_PLATFORMS.map(platform => <SelectItem key={platform} value={platform}>{platform}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div>
              <Label htmlFor="exactMatchKeywords">Exact Match Keywords</Label>
              <Textarea id="exactMatchKeywords" {...form.register("exactMatchKeywords")} placeholder="e.g., [buy shoes online], [running sneakers]" rows={2}/>
              {form.formState.errors.exactMatchKeywords && <p className="text-sm text-destructive">{form.formState.errors.exactMatchKeywords.message}</p>}
            </div>
            <div>
              <Label htmlFor="phraseMatchKeywords">Phrase Match Keywords</Label>
              <Textarea id="phraseMatchKeywords" {...form.register("phraseMatchKeywords")} placeholder='e.g., "comfortable running shoes", "best deals on sneakers"' rows={2}/>
              {form.formState.errors.phraseMatchKeywords && <p className="text-sm text-destructive">{form.formState.errors.phraseMatchKeywords.message}</p>}
            </div>
            <div>
              <Label htmlFor="broadMatchKeywords">Broad Match Keywords</Label>
              <Textarea id="broadMatchKeywords" {...form.register("broadMatchKeywords")} placeholder="e.g., shoes, sneakers, athletic footwear" rows={2}/>
              {form.formState.errors.broadMatchKeywords && <p className="text-sm text-destructive">{form.formState.errors.broadMatchKeywords.message}</p>}
            </div>
            <Button type="submit" className="w-full sm:w-auto" disabled={isLoading}>
              {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
              Generate Ad Copies
            </Button>
          </form>
        </CardContent>
      </Card>

      {adCopiesResult && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle className="font-headline text-xl">Generated Headings ({adCopiesResult.headings.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[300px] pr-3">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Heading</TableHead>
                      <TableHead className="text-right">Est. CTR</TableHead>
                      <TableHead className="text-right w-[50px]">Copy</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {adCopiesResult.headings.map((item, index) => (
                      <TableRow key={`heading-${index}`}>
                        <TableCell className="font-medium">{item.heading}</TableCell>
                        <TableCell className="text-right">{item.estimatedCtr.toFixed(2)}%</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => copyToClipboard(item.heading)} className="h-7 w-7">
                            <Copy size={16} />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>

          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle className="font-headline text-xl">Generated Descriptions ({adCopiesResult.descriptions.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[300px] pr-3">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Est. CTR</TableHead>
                      <TableHead className="text-right w-[50px]">Copy</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {adCopiesResult.descriptions.map((item, index) => (
                      <TableRow key={`description-${index}`}>
                        <TableCell>{item.description}</TableCell>
                        <TableCell className="text-right">{item.estimatedCtr.toFixed(2)}%</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => copyToClipboard(item.description)} className="h-7 w-7">
                            <Copy size={16} />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
