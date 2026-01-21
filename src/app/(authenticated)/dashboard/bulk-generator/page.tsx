
'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth, ROLES } from '@/contexts/AuthContext';
import { saveBlogPost, getUserWorkspaces, assignBlogToWorkspace, type Workspace } from '@/lib/firebase/firestoreService';
import { generateBlogFromPrompt } from '@/ai/flows/generate-blog-from-prompt-flow';
import React, { useState, useEffect } from 'react';
import { useQueryClient, useQuery, useMutation } from '@tanstack/react-query';
import {
  Loader2, Wand2, LayoutList, Send
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import Link from 'next/link';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function BulkGeneratorPage() {
  const { toast } = useToast();
  const { user: currentUser, userRole, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();

  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvTitles, setCsvTitles] = useState<string[]>([]);
  const [isParsingCsv, setIsParsingCsv] = useState(false);
  const [isBulkGenerating, setIsBulkGenerating] = useState(false);
  const [bulkProgress, setBulkProgress] = useState({ total: 0, current: 0, title: '' });
  const [bulkResults, setBulkResults] = useState<{ title: string; blogId?: string; error?: string; }[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>('');
  const [targetWordCount, setTargetWordCount] = useState<number>(500);

  useEffect(() => {
    if (!authLoading && userRole && userRole !== ROLES.ADMIN && userRole !== ROLES.WRITER) {
      router.replace(userRole === ROLES.COMPLIANCE ? '/dashboard/compliance' : (userRole === ROLES.REVIEWER ? '/dashboard/workspaces' : '/dashboard'));
    }
  }, [userRole, authLoading, router]);

  const { data: workspaces, isLoading: isLoadingWorkspaces } = useQuery<Workspace[], Error>({
    queryKey: ['userWorkspaces', currentUser?.uid],
    queryFn: () => {
      if (!currentUser?.uid) return [];
      return getUserWorkspaces(currentUser.uid);
    },
    enabled: !!currentUser && !isBulkGenerating && bulkResults.length > 0,
  });

  const { mutate: sendToWorkspace, isPending: isSendingToWorkspace } = useMutation({
    mutationFn: async (workspaceId: string) => {
      const generatedBlogIds = bulkResults.filter(r => r.blogId).map(r => r.blogId!);
      if (generatedBlogIds.length === 0) {
        throw new Error("No successfully generated blogs to send.");
      }
      if (!currentUser?.uid) {
        throw new Error("User not authenticated.");
      }

      const promises = generatedBlogIds.map(blogId =>
        assignBlogToWorkspace(blogId, workspaceId, currentUser!.uid)
      );

      await Promise.all(promises);
      return generatedBlogIds.length;
    },
    onSuccess: (count) => {
      toast({
        title: "Blogs Sent to Review",
        description: `${count} blog(s) have been sent to the selected workspace.`
      });
      queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser?.uid] });
      queryClient.invalidateQueries({ queryKey: ['workspaceBlogs', selectedWorkspaceId] });
      setBulkResults([]);
      setCsvTitles([]);
      if (document.getElementById('csvUpload')) {
        (document.getElementById('csvUpload') as HTMLInputElement).value = '';
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to Send Blogs",
        description: error.message,
        variant: "destructive"
      });
    },
  });

  const handleSendToReview = () => {
    if (!selectedWorkspaceId) {
      toast({
        title: "No Workspace Selected",
        description: "Please select a workspace to send the blogs for review.",
        variant: "destructive"
      });
      return;
    }
    sendToWorkspace(selectedWorkspaceId);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!file.name.endsWith('.csv')) {
        toast({ title: "Invalid File Type", description: "Please upload a .csv file.", variant: "destructive" });
        return;
      }
      setCsvFile(file);
      setIsParsingCsv(true);
      setCsvTitles([]);
      setBulkResults([]);

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = e.target?.result;
          const workbook = XLSX.read(data, { type: 'binary' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const json = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
          
          if (json.length <= 1) {
            toast({ title: "Empty CSV", description: "The CSV must contain a header row and at least one title.", variant: "destructive" });
            setIsParsingCsv(false);
            return;
          }

          const titles = json.slice(1).map(row => (row as any)[0]).filter(title => typeof title === 'string' && title.trim() !== '');
          
          if (titles.length === 0) {
            toast({ title: "No Titles Found", description: "Could not find any blog titles after the header row in the CSV.", variant: "destructive" });
            setIsParsingCsv(false);
            return;
          }

          setCsvTitles(titles);
          toast({ title: "CSV Loaded", description: `Found ${titles.length} blog titles to generate.` });
        } catch (error) {
          toast({ title: "CSV Parse Error", description: "Could not read titles from the CSV file.", variant: "destructive" });
        } finally {
          setIsParsingCsv(false);
        }
      };
      reader.readAsBinaryString(file);
    }
  };

  const handleBulkGenerate = async () => {
    if (csvTitles.length === 0) {
      toast({ title: "No Titles to Generate", description: "Please upload a CSV with blog titles first.", variant: "destructive" });
      return;
    }
    if (!currentUser || !currentUser.uid) {
        toast({ title: 'Authentication Error', description: 'You must be logged in to generate a blog.', variant: 'destructive'});
        return;
    }
    if (targetWordCount < 50) {
      toast({ title: 'Invalid Word Count', description: 'Target word count must be at least 50.', variant: 'destructive'});
      return;
    }

    setIsBulkGenerating(true);
    setBulkResults([]);
    setBulkProgress({ total: csvTitles.length, current: 0, title: '' });

    const results = [];
    for (let i = 0; i < csvTitles.length; i++) {
        const title = csvTitles[i];
        setBulkProgress({ total: csvTitles.length, current: i + 1, title });
        
        try {
            const result = await generateBlogFromPrompt({ prompt: title, targetWordCount });
            const writerName = currentUser?.displayName || currentUser?.email || 'Anonymous';
            const blogId = await saveBlogPost(
                currentUser.uid,
                result.blogTitle,
                result.blogPostContent,
                result.metaTitle,
                result.metaDescription,
                writerName,
                undefined
            );
            results.push({ title: result.blogTitle, blogId });
            setBulkResults([...results]);
            queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser.uid] });

        } catch (error: any) {
            results.push({ title, error: error.message || 'Failed to generate or save.' });
            setBulkResults([...results]);
        }
    }

    setIsBulkGenerating(false);
    toast({ title: "Bulk Generation Complete", description: "Finished generating all blogs from the CSV." });
  };


  if (authLoading) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (!userRole) {
    return (
      <Card className="max-w-lg mx-auto mt-10">
          <CardHeader>
              <CardTitle>Workspace Access Required</CardTitle>
              <CardDescription>
                You must be a member of a workspace to use the blog generator.
              </CardDescription>
          </CardHeader>
          <CardContent>
              <p className="text-sm text-muted-foreground">
                  Please use an invitation link to join a workspace. If you don't have one, please contact your administrator.
              </p>
          </CardContent>
      </Card>
    );
  }

  if (userRole !== ROLES.ADMIN && userRole !== ROLES.WRITER) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  const allOperationsDisabled = isBulkGenerating || isParsingCsv || isSendingToWorkspace;
  const successfullyGeneratedCount = bulkResults.filter(r => r.blogId).length;

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8 max-w-4xl">
        <Card className="shadow-lg rounded-xl">
            <CardHeader>
                <CardTitle className="text-2xl flex items-center gap-2"><LayoutList className="h-6 w-6 text-primary" /> Bulk Blog Generator</CardTitle>
                <CardDescription>Upload a .csv file with blog titles to generate multiple posts at once.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="csvUpload">Upload CSV File</Label>
                        <Input
                        id="csvUpload"
                        type="file"
                        accept=".csv"
                        onChange={handleFileChange}
                        disabled={allOperationsDisabled}
                        />
                        <p className="text-sm text-muted-foreground">
                          Your .csv file should have one column with a header row, followed by the blog titles to generate.
                        </p>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="targetWordCount">Target Word Count per Article</Label>
                        <Input
                        id="targetWordCount"
                        type="number"
                        value={targetWordCount}
                        onChange={(e) => setTargetWordCount(Number(e.target.value))}
                        placeholder="e.g., 500"
                        min={50}
                        disabled={allOperationsDisabled}
                        />
                    </div>
                    
                    {isParsingCsv && <p className="text-sm text-muted-foreground flex items-center"><Loader2 className="mr-2 h-4 w-4 animate-spin"/>Parsing CSV...</p>}

                    {csvTitles.length > 0 && !isBulkGenerating && (
                        <div className="text-sm text-muted-foreground p-2 bg-muted rounded-md">
                        Found {csvTitles.length} titles. Ready to generate.
                        </div>
                    )}

                    <Button onClick={handleBulkGenerate} className="w-full" disabled={allOperationsDisabled || csvTitles.length === 0}>
                        {isBulkGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                        Generate All Blogs
                    </Button>
                    
                    {isBulkGenerating && (
                        <div className="space-y-2 pt-2">
                        <Label>Generation Progress</Label>
                        <Progress value={(bulkProgress.current / bulkProgress.total) * 100} />
                        <p className="text-xs text-muted-foreground text-center truncate">
                            {bulkProgress.current} of {bulkProgress.total}: "{bulkProgress.title}"
                        </p>
                        </div>
                    )}

                    {bulkResults.length > 0 && (
                        <div className="space-y-2 pt-2">
                        <Label>Results</Label>
                        <ScrollArea className="h-40 w-full rounded-md border p-2">
                            <ul className="space-y-1">
                            {bulkResults.map((result, index) => (
                                <li key={index} className="text-sm flex justify-between items-center p-1 rounded-md hover:bg-muted/50">
                                <span className="truncate pr-2" title={result.title}>{result.title}</span>
                                {result.blogId && (
                                    <Button variant="link" size="sm" asChild className="h-auto p-0 flex-shrink-0">
                                    <Link href={`/dashboard/blogs/${result.blogId}`} target="_blank" rel="noopener noreferrer">View</Link>
                                    </Button>
                                )}
                                {result.error && <span className="text-destructive text-xs flex-shrink-0">Failed</span>}
                                </li>
                            ))}
                            </ul>
                        </ScrollArea>
                        </div>
                    )}
                </div>

                {successfullyGeneratedCount > 0 && !isBulkGenerating && (
                  <div className="mt-6 pt-6 border-t">
                    <h3 className="text-lg font-semibold mb-2">Send to Workspace for Review</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      You have {successfullyGeneratedCount} newly generated blogs. Select a workspace to send them all for review.
                    </p>
                    <div className="flex flex-col sm:flex-row items-center gap-2">
                      <Select
                        value={selectedWorkspaceId}
                        onValueChange={setSelectedWorkspaceId}
                        disabled={allOperationsDisabled || isLoadingWorkspaces}
                      >
                        <SelectTrigger className="flex-1">
                          <SelectValue placeholder={isLoadingWorkspaces ? "Loading workspaces..." : "Select a workspace"} />
                        </SelectTrigger>
                        <SelectContent>
                          {!isLoadingWorkspaces && workspaces?.map((ws) => (
                            <SelectItem key={ws.id} value={ws.id}>
                              {ws.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        onClick={handleSendToReview}
                        className="w-full sm:w-auto"
                        disabled={allOperationsDisabled || !selectedWorkspaceId}
                      >
                        {isSendingToWorkspace ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                        Send to Review
                      </Button>
                    </div>
                  </div>
                )}

            </CardContent>
        </Card>
    </div>
  );
}
