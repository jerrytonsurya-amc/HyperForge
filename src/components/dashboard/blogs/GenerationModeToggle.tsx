
"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useBlogGenerationStore } from "@/lib/stores/blogGenerationStore";
import { FileSignature, TextQuote } from "lucide-react";

export function GenerationModeToggle() {
  const { generationMode, setGenerationMode } = useBlogGenerationStore();

  return (
    <ToggleGroup
      type="single"
      value={generationMode}
      onValueChange={(value) => {
        if (value) setGenerationMode(value as 'direct' | 'prompt');
      }}
      aria-label="Generation Mode"
      className="hidden md:flex"
    >
      <ToggleGroupItem value="direct" aria-label="Direct Generation">
        <FileSignature className="h-4 w-4 mr-2" />
        Direct
      </ToggleGroupItem>
      <ToggleGroupItem value="prompt" aria-label="Prompt Mode">
        <TextQuote className="h-4 w-4 mr-2" />
        Prompt
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
