
'use server';

import { google } from 'googleapis';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { OAuth2Client } from 'google-auth-library';

export interface GscReportRow {
  page: string;
  clicks: number;
  impressions: number;
  ctr: number;
}

export async function getGscReport(
  userId: string,
  siteUrl: string,
  dateRange: { from: Date; to: Date }
): Promise<GscReportRow[]> {
  if (!userId) {
    throw new Error('User is not authenticated.');
  }
  if (!siteUrl) {
    throw new Error('Site URL is required.');
  }

  // 1. Get refresh token from Firestore
  const tokenDocRef = doc(db, 'gsc_tokens', userId);
  const tokenSnap = await getDoc(tokenDocRef);

  if (!tokenSnap.exists()) {
    throw new Error(
      'GSC not connected. Please connect your Google Search Console account first.'
    );
  }

  const tokens = tokenSnap.data();

  if (!tokens.refreshToken) {
    throw new Error('A valid refresh token was not found. Please try reconnecting your Google Search Console account.');
  }

  // 2. Initialize Google Auth client and refresh the token.
  const oAuth2Client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );

  oAuth2Client.setCredentials({
    refresh_token: tokens.refreshToken,
  });
  
  // Explicitly refresh the access token to ensure it's valid.
  await oAuth2Client.refreshAccessToken();
  
  // The oAuth2Client now holds a valid access token.
  const searchConsole = google.searchconsole({
      version: 'v1',
      auth: oAuth2Client,
  });

  // 4. Run the report
  try {
    const response = await searchConsole.searchanalytics.query({
        siteUrl: siteUrl,
        requestBody: {
            startDate: dateRange.from.toISOString().split('T')[0],
            endDate: dateRange.to.toISOString().split('T')[0],
            dimensions: ['page'],
            type: 'web',
        }
    });

    // 5. Format the response
    if (!response.data.rows) {
        return [];
    }

    return response.data.rows.map(row => ({
        page: row.keys?.[0] ?? 'N/A',
        clicks: row.clicks ?? 0,
        impressions: row.impressions ?? 0,
        ctr: row.ctr ?? 0,
    }));

  } catch (error: any) {
    console.error('GSC API Error:', error);
    // Re-throw the original error message from the Google API client for detailed debugging on the front-end.
    throw new Error(error.message || 'An unknown error occurred while fetching the GSC report.');
  }
}
