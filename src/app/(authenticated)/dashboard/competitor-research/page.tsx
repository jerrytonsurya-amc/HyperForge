'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Loader2, FileSearch } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { scrapeAndSaveUrl } from '@/ai/flows/scrape-and-save-url-flow';

const researchSchema = z.object({
  url: z.string().url({ message: 'Please enter a valid URL.' }),
});

type ResearchFormValues = z.infer<typeof researchSchema>;

export default function ContentResearchPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const form = useForm<ResearchFormValues>({
    resolver: zodResolver(researchSchema),
    defaultValues: {
      url: '',
    },
  });

  const handleAnalyzeUrl = async (values: ResearchFormValues) => {
    if (!user) {
      toast({
        title: 'Authentication Error',
        description: 'You must be logged in to perform this action.',
        variant: 'destructive',
      });
      return;
    }

    setIsAnalyzing(true);
    toast({
      title: 'Scraping URL...',
      description: `Attempting to fetch content from ${values.url}`,
    });

    try {
      const result = await scrapeAndSaveUrl({ url: values.url, userId: user.uid });

      if (result.success) {
        toast({
          title: 'Success!',
          description: `Content scraped and saved with ID: ${result.documentId}`,
        });
        form.reset(); // Clear the form on success
      } else {
        throw new Error(result.error || 'An unknown error occurred during the scrape & save process.');
      }
    } catch (error: any) {
      toast({
        title: 'Failed to Scrape and Save',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-8">
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl flex items-center gap-2"><FileSearch className="h-6 w-6 text-primary" /> Content Research</CardTitle>
          <CardDescription>Enter a URL to scrape its content and save it to the database for future analysis.</CardDescription>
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
              <Button type="submit" className="w-full" disabled={isAnalyzing}>
                {isAnalyzing ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <FileSearch className="mr-2 h-4 w-4" />
                )}
                Scrape & Save URL
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
