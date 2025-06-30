'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { FileSearch } from 'lucide-react';

const researchSchema = z.object({
  url: z.string().url({ message: 'Please enter a valid URL.' }),
});

type ResearchFormValues = z.infer<typeof researchSchema>;

export default function ContentResearchPage() {
  const { toast } = useToast();

  const form = useForm<ResearchFormValues>({
    resolver: zodResolver(researchSchema),
    defaultValues: {
      url: '',
    },
  });

  const handleAnalyzeUrl = async (values: ResearchFormValues) => {
    // Functionality removed as per user request. Ready for new implementation.
    console.log("Analyze URL button clicked with:", values);
    toast({
      title: "Functionality Removed",
      description: "The analysis logic has been cleared. Ready for new implementation.",
    });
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
              <Button type="submit" className="w-full">
                <FileSearch className="mr-2 h-4 w-4" />
                Analyze URL
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
