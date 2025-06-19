
import { config } from 'dotenv';
config();

import '@/ai/flows/estimate-ranking-potential-flow.ts';
// import '@/ai/flows/analyze-content-authenticity-flow.ts'; // Removed old flow
import '@/ai/flows/assess-content-characteristics-flow.ts'; // Added new flow
// import '@/ai/flows/assess-text-uniqueness-flow.ts'; // Replaced by check-plagiarism-flow
import '@/ai/flows/check-plagiarism-flow.ts'; // Added new plagiarism flow
import '@/ai/flows/generate-blog-post.ts';
// import '@/ai/flows/advanced-humanize-flow.ts'; // Replaced by external-humanize-text-flow
import '@/ai/flows/external-humanize-text-flow.ts'; // Added for the external API integration (though not a Genkit flow, listed for feature tracking)
import '@/ai/flows/regenerate-blog-post.ts';
import '@/ai/flows/rewrite-plagiarism-free-flow.ts';
import '@/ai/flows/check-blog-compliance-flow.ts';
// Removed import for analyze-content-authenticity.ts if it was ever here
    

    

