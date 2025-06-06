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
import { useToast } from "@/hooks/use-toast";
import { deepResearch, type DeepResearchOutput } from "@/ai/flows/deep-research";
import { Loader2, Send, Paperclip, XCircle, MessageSquare } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import ReactMarkdown from 'react-markdown';

const researchSchema = z.object({
  query: z.string().min(1, "Research query is required"),
  contextFile: z.custom<File | null>((val) => val === null || val instanceof File, "Invalid file").optional(),
});

type ResearchFormValues = z.infer<typeof researchSchema>;

interface ChatMessage {
  id: string;
  type: 'user' | 'ai';
  query?: string;
  fileName?: string;
  content: string; // For AI, this is the answer. For User, this could be the query again or a summary.
  sources?: string; // AI might have sources
}

export default function DeepResearchPage() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [chatLog, setChatLog] = useState<ChatMessage[]>([]);
  const [currentFile, setCurrentFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);


  const form = useForm<ResearchFormValues>({
    resolver: zodResolver(researchSchema),
  });

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTo({ top: scrollAreaRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [chatLog]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Basic validation for allowed file types
      const allowedTypes = ['.txt', '.xlsx', '.xls', '.csv', '.pdf', '.docx'];
      const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
      if (!allowedTypes.includes(fileExtension)) {
        toast({ title: "Invalid File Type", description: `Please upload one of ${allowedTypes.join(', ')}`, variant: "destructive" });
        setCurrentFile(null);
        if (fileInputRef.current) fileInputRef.current.value = ""; // Reset file input
        return;
      }
      setCurrentFile(file);
      form.setValue("contextFile", file);
    }
  };

  const removeFile = () => {
    setCurrentFile(null);
    form.setValue("contextFile", null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleResearch = async (values: ResearchFormValues) => {
    setIsLoading(true);
    
    const userMessage: ChatMessage = {
      id: Date.now().toString() + 'user',
      type: 'user',
      query: values.query,
      fileName: currentFile?.name,
      content: `Query: ${values.query}${currentFile ? ` (with context: ${currentFile.name})` : ''}`,
    };
    setChatLog(prev => [...prev, userMessage]);
    form.reset({ query: "", contextFile: null }); // Reset form, keep file for next if needed or remove
    setCurrentFile(null); // Clear displayed file after submit
     if (fileInputRef.current) fileInputRef.current.value = "";


    try {
      let contextFileContent: string | undefined;
      if (values.contextFile) {
        // In a real app, you might send the file to a backend to parse.
        // For simplicity, if it's text, read it. Otherwise, just note it.
        if (values.contextFile.type.startsWith('text/')) {
             contextFileContent = await values.contextFile.text();
        } else {
            // For binary files, you'd typically upload and process on server.
            // For this AI flow, it expects string content. So this is a simplification.
            contextFileContent = `File content of '${values.contextFile.name}' is provided as context.`;
        }
      }

      const result = await deepResearch({
        query: values.query,
        contextFile: contextFileContent,
      });
      
      const aiMessage: ChatMessage = {
        id: Date.now().toString() + 'ai',
        type: 'ai',
        content: result.answer, // Assuming answer includes cited sources
      };
      setChatLog(prev => [...prev, aiMessage]);

    } catch (error) {
      console.error("Error during research:", error);
      const errorMessage: ChatMessage = {
        id: Date.now().toString() + 'error',
        type: 'ai', // Display as AI message but it's an error
        content: "Sorry, I couldn't complete the research. Please try again.",
      };
      setChatLog(prev => [...prev, errorMessage]);
      toast({ title: "Error", description: "Failed to perform research.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]"> {/* Adjust height as needed */}
      <Card className="flex-1 flex flex-col shadow-lg overflow-hidden">
        <CardHeader className="border-b">
          <CardTitle className="font-headline text-2xl">Deep Research Assistant</CardTitle>
          <CardDescription>Get comprehensive answers with cited sources. Upload a file for context.</CardDescription>
        </CardHeader>
        
        <ScrollArea className="flex-1 p-0" ref={scrollAreaRef}>
          <CardContent className="p-4 space-y-4">
          {chatLog.length === 0 && (
            <div className="text-center text-muted-foreground py-10">
              <MessageSquare size={48} className="mx-auto mb-2" />
              <p>Ask a question to start your research.</p>
            </div>
          )}
            {chatLog.map((msg) => (
              <div key={msg.id} className={cn("flex", msg.type === 'user' ? "justify-end" : "justify-start")}>
                <div className={cn(
                  "max-w-[75%] p-3 rounded-lg shadow",
                  msg.type === 'user' ? "bg-primary text-primary-foreground" : "bg-muted"
                )}>
                  {msg.type === 'user' && msg.query && <p className="font-semibold mb-1">{msg.query}</p>}
                  {msg.type === 'user' && msg.fileName && <p className="text-xs italic opacity-80 mb-1">Context: {msg.fileName}</p>}
                  
                  {msg.type === 'ai' ? (
                    <ReactMarkdown className="prose prose-sm dark:prose-invert max-w-none">
                      {msg.content}
                    </ReactMarkdown>
                  ) : (
                     msg.type === 'user' ? null : <p>{msg.content}</p> // Display simplified user query summary
                  )}
                </div>
              </div>
            ))}
            {isLoading && chatLog.length > 0 && ( // Show loader only if there's a query submitted
                 <div className="flex justify-start">
                    <div className="max-w-[75%] p-3 rounded-lg shadow bg-muted">
                        <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    </div>
                 </div>
            )}
          </CardContent>
        </ScrollArea>

        <CardFooter className="border-t pt-4">
          <form onSubmit={form.handleSubmit(handleResearch)} className="w-full space-y-3">
            {currentFile && (
              <div className="flex items-center justify-between p-2 border rounded-md bg-muted/50 text-sm">
                <div className="flex items-center gap-2 overflow-hidden">
                  <Paperclip size={16} className="text-muted-foreground shrink-0" />
                  <span className="truncate" title={currentFile.name}>{currentFile.name}</span>
                </div>
                <Button type="button" variant="ghost" size="icon" onClick={removeFile} className="h-6 w-6 shrink-0">
                  <XCircle size={16} className="text-muted-foreground hover:text-destructive" />
                </Button>
              </div>
            )}
            <div className="flex gap-2 items-start">
              <Textarea
                id="query"
                {...form.register("query")}
                placeholder="Ask your research question..."
                className="flex-1 resize-none"
                rows={1}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !isLoading) {
                    e.preventDefault();
                    form.handleSubmit(handleResearch)();
                  }
                }}
              />
               <input
                type="file"
                id="contextFile"
                ref={fileInputRef}
                className="hidden"
                onChange={handleFileChange}
                accept=".txt,.xlsx,.xls,.csv,.pdf,.docx"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading}
                title="Upload context file"
              >
                <Paperclip size={20} />
              </Button>
              <Button type="submit" size="icon" disabled={isLoading}>
                {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send size={20} />}
              </Button>
            </div>
             {form.formState.errors.query && <p className="text-sm text-destructive">{form.formState.errors.query.message}</p>}
             {form.formState.errors.contextFile && <p className="text-sm text-destructive">{form.formState.errors.contextFile.message}</p>}
          </form>
        </CardFooter>
      </Card>
    </div>
  );
}
