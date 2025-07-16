
import { create } from 'zustand';

type GenerationMode = 'direct' | 'prompt';

interface BlogGenerationState {
  generationMode: GenerationMode;
  setGenerationMode: (mode: GenerationMode) => void;
}

export const useBlogGenerationStore = create<BlogGenerationState>((set) => ({
  generationMode: 'direct',
  setGenerationMode: (mode) => set({ generationMode: mode }),
}));
