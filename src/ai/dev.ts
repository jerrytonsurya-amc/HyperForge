
import { config } from 'dotenv';
config();

import '@/ai/flows/estimate-ranking-potential-flow.ts';
// import '@/ai/flows/analyze-content-authenticity-flow.ts'; // Removed old flow
import '@/ai/flows/assess-content-characteristics-flow.ts'; // Added new flow
// import '@/ai/flows/assess-text-uniqueness-flow.ts'; // Replaced by check-plagiarism-flow
import '@/ai/flows/check-plagiarism-flow.ts'; // Added new plagiarism flow
import '@/ai/flows/generate-blog-post.ts';
import '@/ai/flows/generate-blog-from-prompt-flow.ts';
import '@/ai/flows/advanced-humanize-flow.ts';
// import '@/ai/flows/external-humanize-text-flow.ts'; // Removed, using internal humanize flow
import '@/ai/flows/regenerate-blog-post.ts';
import '@/ai/flows/rewrite-plagiarism-free-flow.ts';
import '@/ai/flows/check-blog-compliance-flow.ts';
import '@/ai/flows/iterate-blog-post-flow.ts';
// Removed import for analyze-content-authenticity.ts if it was ever here
    

    






