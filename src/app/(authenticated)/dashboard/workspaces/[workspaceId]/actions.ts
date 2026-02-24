
'use server';

import { generateBlogFromPrompt } from '@/ai/flows/generate-blog-from-prompt-flow';
import { updateBlogPostContent, type BlogDocument } from '@/lib/firebase/firestoreService';

export async function generateContentForBrief(brief: BlogDocument) {
    if (brief.reviewStatus !== 'brief') {
        throw new Error('This blog is not a brief.');
    }
    
    // Construct a detailed prompt from the brief fields
    const prompt = `
      Generate a comprehensive blog post with the following details:
      Blog Title: ${brief.title}
      Primary Keyword: ${brief.primaryKeyword}
      Secondary Keyword: ${brief.secondaryKeyword}
      Target Word Count: Approximately ${brief.targetWordCount} words.
      
      ${brief.blogStructure ? `Follow this specific blog structure:\n${brief.blogStructure}` : 'Create a logical blog structure with H2 and H3 headings.'}

      Ensure the content is well-researched, engaging, and optimized for the keywords.
    `;

    try {
        const generatedData = await generateBlogFromPrompt({ prompt, targetWordCount: brief.targetWordCount });

        await updateBlogPostContent(
            brief.id,
            generatedData.blogTitle,
            generatedData.blogPostContent,
            generatedData.metaTitle,
            generatedData.metaDescription,
            null, // Authenticity score will be calculated later
            'inReview' // Update status to move it to the next Kanban column
        );
        
        return { success: true, blogId: brief.id };

    } catch (error: any) {
        console.error("Error generating blog content from brief:", error);
        // Optionally, update the brief status to 'failed' here
        throw new Error(`AI content generation failed: ${error.message}`);
    }
}
