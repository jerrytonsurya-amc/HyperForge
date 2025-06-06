"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { generateLongTailKeywords } from "@/ai/flows/generate-long-tail-keywords";
import { Loader2, Search, CornerDownRight } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

const seoResearchSchema = z.object({
  rootKeyword: z.string().min(1, "Root keyword is required"),
});

type SeoResearchFormValues = z.infer<typeof seoResearchSchema>;

interface KeywordNode {
  name: string;
  level: number;
  children: KeywordNode[];
}

function parseKeywordsToTree(keywordsString: string): KeywordNode[] {
  const lines = keywordsString.split('\n').filter(line => line.trim() !== '');
  if (lines.length === 0) return [];

  const rootKeyword = lines[0].trim();
  const rootNode: KeywordNode = { name: rootKeyword, level: 0, children: [] };
  const stack: KeywordNode[] = [rootNode];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    const indent = line.match(/^\s*/)?.[0].length || 0;
    const name = line.trim();
    const level = indent / 2; // Assuming 2 spaces per indent level

    const newNode: KeywordNode = { name, level, children: [] };

    while (stack.length > 0 && stack[stack.length - 1].level >= level) {
      stack.pop();
    }

    if (stack.length > 0) {
      stack[stack.length - 1].children.push(newNode);
    } else {
      // This case should ideally not happen if the first line is the root with level 0
      // For robustness, add it as a new root if stack is empty (e.g. malformed input)
      rootNode.children.push(newNode); // Or handle as an error
    }
    stack.push(newNode);
  }
  return [rootNode];
}


const KeywordTreeView = ({ nodes }: { nodes: KeywordNode[] }) => {
  if (!nodes || nodes.length === 0) return null;

  const renderNode = (node: KeywordNode, index: number) => (
    <div key={`${node.name}-${index}`} style={{ marginLeft: `${node.level * 20}px` }} className="py-1">
      <div className="flex items-center text-sm">
        {node.level > 0 && <CornerDownRight className="h-4 w-4 mr-2 text-muted-foreground" />}
        <span className={cn("font-medium", node.level === 0 && "text-lg font-semibold text-primary")}>{node.name}</span>
      </div>
      {node.children && node.children.length > 0 && (
        <div className="mt-1">
          {node.children.map(renderNode)}
        </div>
      )}
    </div>
  );

  return <div className="space-y-2">{nodes.map(renderNode)}</div>;
};


export default function SeoResearchPage() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [keywordsTree, setKeywordsTree] = useState<KeywordNode[]>([]);

  const form = useForm<SeoResearchFormValues>({
    resolver: zodResolver(seoResearchSchema),
  });

  const handleGenerateKeywords = async (values: SeoResearchFormValues) => {
    setIsLoading(true);
    setKeywordsTree([]);
    try {
      const result = await generateLongTailKeywords({ rootKeyword: values.rootKeyword });
      const tree = parseKeywordsToTree(result.keywords);
      setKeywordsTree(tree);
      toast({ title: "Keywords Generated", description: "Long-tail keywords have been successfully generated." });
    } catch (error) {
      console.error("Error generating keywords:", error);
      toast({ title: "Error", description: "Failed to generate keywords.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="font-headline text-2xl">Long-Tail Keyword Explorer</CardTitle>
          <CardDescription>Discover valuable long-tail keywords for your SEO strategy.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(handleGenerateKeywords)} className="space-y-4">
            <div>
              <Label htmlFor="rootKeyword">Root Keyword</Label>
              <Input id="rootKeyword" {...form.register("rootKeyword")} placeholder="e.g., digital marketing" />
              {form.formState.errors.rootKeyword && <p className="text-sm text-destructive">{form.formState.errors.rootKeyword.message}</p>}
            </div>
            <Button type="submit" className="w-full sm:w-auto" disabled={isLoading}>
              {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
              Generate Keywords
            </Button>
          </form>
        </CardContent>
      </Card>

      {keywordsTree.length > 0 && (
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="font-headline text-xl">Generated Keywords</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[500px] w-full rounded-md border p-4 bg-muted/30">
              <KeywordTreeView nodes={keywordsTree} />
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
