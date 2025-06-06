"use client";

import { useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { generateLandingPage } from "@/ai/flows/generate-landing-page";
import { refineLandingPageHtml } from "@/ai/flows/refine-landing-page-html";
import { Loader2, Palette, Wand, FileDown, Eye, Code } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
// import html2pdf from 'html2pdf.js'; // For PDF download

const generateSchema = z.object({
  userHtmlContent: z.string().min(1, "Base HTML content is required"),
  referenceLandingPageUrl: z.string().url().optional().or(z.literal('')),
});
type GenerateFormValues = z.infer<typeof generateSchema>;

const refineSchema = z.object({
  refinementPrompt: z.string().min(1, "Refinement prompt is required"),
});
type RefineFormValues = z.infer<typeof refineSchema>;

export default function LandingPageCreatorPage() {
  const { toast } = useToast();
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [generatedHtml, setGeneratedHtml] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const generateForm = useForm<GenerateFormValues>({ resolver: zodResolver(generateSchema) });
  const refineForm = useForm<RefineFormValues>({ resolver: zodResolver(refineSchema) });

  useEffect(() => {
    if (iframeRef.current && generatedHtml) {
      iframeRef.current.srcdoc = generatedHtml;
    }
  }, [generatedHtml]);

  const handleGeneratePage = async (values: GenerateFormValues) => {
    setIsGenerating(true);
    setGeneratedHtml(null);
    try {
      const result = await generateLandingPage(values);
      setGeneratedHtml(result.generatedHtml);
      toast({ title: "Landing Page Generated", description: "New landing page HTML created." });
    } catch (error) {
      toast({ title: "Error", description: "Failed to generate landing page.", variant: "destructive" });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRefinePage = async (values: RefineFormValues) => {
    if (!generatedHtml) {
      toast({ title: "Error", description: "No page generated to refine.", variant: "destructive" });
      return;
    }
    setIsRefining(true);
    try {
      const result = await refineLandingPageHtml({
        currentHtml: generatedHtml,
        refinementPrompt: values.refinementPrompt,
      });
      setGeneratedHtml(result.refinedHtml);
      toast({ title: "Landing Page Refined", description: "Landing page HTML updated." });
    } catch (error) {
      toast({ title: "Error", description: "Failed to refine landing page.", variant: "destructive" });
    } finally {
      setIsRefining(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!generatedHtml) {
        toast({ title: "Error", description: "No content to download.", variant: "destructive" });
        return;
    }
    // This is a placeholder. Actual PDF generation with html2pdf.js is more involved
    // and might require adjustments for complex CSS and layouts.
    // For a real implementation:
    // const element = document.createElement('div');
    // element.innerHTML = generatedHtml; // Or use iframe content
    // document.body.appendChild(element); // Temporarily append for html2pdf
    // html2pdf().from(element).save('landing-page.pdf').then(() => {
    //   document.body.removeChild(element);
    // });
    toast({ title: "Download PDF", description: "PDF download functionality using html2pdf.js to be implemented." });
  };
  
  const handleDownloadHtml = () => {
    if (!generatedHtml) {
        toast({ title: "Error", description: "No content to download.", variant: "destructive" });
        return;
    }
    const blob = new Blob([generatedHtml], { type: 'text/html;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'landing-page.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: "Downloaded HTML", description: "Landing page HTML file downloaded."});
  };


  return (
    <div className="space-y-6">
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="font-headline text-2xl">Landing Page Creator</CardTitle>
          <CardDescription>Generate and refine landing pages with AI.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={generateForm.handleSubmit(handleGeneratePage)} className="space-y-4">
            <div>
              <Label htmlFor="userHtmlContent">Your Base HTML Content</Label>
              <Textarea
                id="userHtmlContent"
                {...generateForm.register("userHtmlContent")}
                placeholder="Paste your basic HTML structure here..."
                rows={8}
                className="font-mono text-xs"
              />
              {generateForm.formState.errors.userHtmlContent && <p className="text-sm text-destructive">{generateForm.formState.errors.userHtmlContent.message}</p>}
            </div>
            <div>
              <Label htmlFor="referenceLandingPageUrl">Reference Landing Page URL (Optional)</Label>
              <Input
                id="referenceLandingPageUrl"
                {...generateForm.register("referenceLandingPageUrl")}
                placeholder="https://example.com/inspiration-page"
              />
               {generateForm.formState.errors.referenceLandingPageUrl && <p className="text-sm text-destructive">{generateForm.formState.errors.referenceLandingPageUrl.message}</p>}
            </div>
            <Button type="submit" className="w-full sm:w-auto" disabled={isGenerating || isRefining}>
              {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Palette className="mr-2 h-4 w-4" />}
              Generate Landing Page
            </Button>
          </form>
        </CardContent>
      </Card>

      {generatedHtml && (
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="font-headline text-xl">Refine & Preview</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={refineForm.handleSubmit(handleRefinePage)} className="space-y-4 mb-6">
              <div>
                <Label htmlFor="refinementPrompt">Refinement Prompt</Label>
                <Textarea
                  id="refinementPrompt"
                  {...refineForm.register("refinementPrompt")}
                  placeholder="e.g., Make the header sticky, add a call to action button in the hero section, change font to sans-serif..."
                  rows={3}
                />
                {refineForm.formState.errors.refinementPrompt && <p className="text-sm text-destructive">{refineForm.formState.errors.refinementPrompt.message}</p>}
              </div>
              <Button type="submit" className="w-full sm:w-auto" disabled={isGenerating || isRefining}>
                {isRefining ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand className="mr-2 h-4 w-4" />}
                Refine Page
              </Button>
            </form>

            <Tabs defaultValue="preview" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="preview"><Eye className="mr-2 h-4 w-4"/>Preview</TabsTrigger>
                <TabsTrigger value="code"><Code className="mr-2 h-4 w-4"/>Code View</TabsTrigger>
              </TabsList>
              <TabsContent value="preview">
                <Card className="mt-2">
                  <CardContent className="p-0">
                    <iframe
                      ref={iframeRef}
                      title="Landing Page Preview"
                      className="w-full h-[600px] border-0 rounded-md"
                      sandbox="allow-scripts allow-same-origin" // Be cautious with sandbox attributes
                    />
                  </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="code">
                 <Card className="mt-2">
                  <CardContent className="p-2">
                    <ScrollArea className="h-[600px] w-full">
                      <Textarea
                        value={generatedHtml}
                        readOnly
                        className="font-mono text-xs w-full h-full bg-muted/30"
                        rows={25}
                      />
                    </ScrollArea>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </CardContent>
          <CardFooter className="gap-2">
            <Button variant="outline" onClick={handleDownloadHtml} disabled={isGenerating || isRefining}>
                <FileDown className="mr-2 h-4 w-4" />Download HTML
            </Button>
            <Button variant="outline" onClick={handleDownloadPdf} disabled={isGenerating || isRefining}>
                <FileDown className="mr-2 h-4 w-4" />Download PDF
            </Button>
          </CardFooter>
        </Card>
      )}
    </div>
  );
}
