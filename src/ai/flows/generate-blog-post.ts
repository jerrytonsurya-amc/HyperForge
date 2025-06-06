// use server'
'use server';
/**
 * @fileOverview Generates a blog post based on provided inputs.
 *
 * - generateBlogPost - A function that generates a blog post.
 * - GenerateBlogPostInput - The input type for the generateBlogPost function.
 * - GenerateBlogPostOutput - The return type for the generateBlogPost function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateBlogPostInputSchema = z.object({
  blogTitle: z.string().describe('The title of the blog post.'),
  primaryKeyword: z.string().describe('The primary keyword for SEO.'),
  secondaryKeyword: z.string().describe('The secondary keyword for SEO.'),
  tone: z
    .enum([
      'Informative',
      'Casual',
      'Formal',
      'Humorous',
      'Persuasive',
      'Technical',
      'Storytelling',
      'Academic',
      'Empathetic',
    ])
    .describe('The tone of the blog post.'),
  targetWordCount: z.number().describe('The target word count for the blog post.'),
  referenceBlogUrls: z
    .array(z.string())
    .max(3)
    .optional()
    .describe('Up to 3 reference blog URLs for structural inspiration.'),
  knowledgeBase: z.string().optional().describe('Knowledge base for SEO instructions/content guidelines.'),
  brandGuidelines: z.string().optional().describe('Brand guidelines for compliance rules/brand voice.'),
});

export type GenerateBlogPostInput = z.infer<typeof GenerateBlogPostInputSchema>;

const GenerateBlogPostOutputSchema = z.object({
  metaTitle: z.string().describe('SEO-friendly meta title (50-60 chars).'),
  metaDescription: z.string().describe('Compelling meta description (150-160 chars).'),
  blogPostContent: z.string().describe('Blog post content in HTML format.'),
});

export type GenerateBlogPostOutput = z.infer<typeof GenerateBlogPostOutputSchema>;

export async function generateBlogPost(input: GenerateBlogPostInput): Promise<GenerateBlogPostOutput> {
  return generateBlogPostFlow(input);
}

const generateBlogPostPrompt = ai.definePrompt({
  name: 'generateBlogPostPrompt',
  input: {schema: GenerateBlogPostInputSchema},
  output: {schema: GenerateBlogPostOutputSchema},
  prompt: `You are an expert blog writer.

  Based on the following input, generate a blog post.

  Title: {{{blogTitle}}}
  Primary Keyword: {{{primaryKeyword}}}
  Secondary Keyword: {{{secondaryKeyword}}}
  Tone: {{{tone}}}
  Target Word Count: {{{targetWordCount}}}
  Reference Blog URLs: {{#each referenceBlogUrls}}{{{this}}} {{/each}}
  Knowledge Base: {{{knowledgeBase}}}
  Brand Guidelines: {{{brandGuidelines}}}

  Instructions:
  - The blog post content should be in HTML format, including H1 for the title.
  - Use H2/H3/H4 for sections.
  - Include paragraphs and lists where appropriate.
  - Include HTML comment placeholders for images/videos/internal links like <!-- IMAGE_PLACEHOLDER: ... -->.
  - Generate an SEO-friendly meta title (50-60 chars).
  - Generate a compelling meta description (150-160 chars).
  `,
});

const generateBlogPostFlow = ai.defineFlow(
  {
    name: 'generateBlogPostFlow',
    inputSchema: GenerateBlogPostInputSchema,
    outputSchema: GenerateBlogPostOutputSchema,
  },
  async input => {
    const {output} = await generateBlogPostPrompt(input);
    return output!;
  }
);
