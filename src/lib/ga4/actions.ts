
'use server';

import { BetaAnalyticsDataClient } from '@google-analytics/data';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { OAuth2Client } from 'google-auth-library';

interface Ga4SessionReport {
  totalSessions: string;
}

export async function getGa4Report(
  userId: string,
  propertyId: string,
  dateRange: { from: Date; to: Date }
): Promise<Ga4SessionReport> {
  if (!userId) {
    throw new Error('User is not authenticated.');
  }
  if (!propertyId) {
    throw new Error('Google Analytics Property ID is required.');
  }

  // 1. Get refresh token from Firestore
  const tokenDocRef = doc(db, 'ga4_tokens', userId);
  const tokenSnap = await getDoc(tokenDocRef);

  if (!tokenSnap.exists()) {
    throw new Error(
      'GA4 not connected. Please connect your Google Analytics account first.'
    );
  }

  const tokens = tokenSnap.data();

  if (!tokens.refreshToken) {
    throw new Error('A valid refresh token was not found. Please try reconnecting your Google Analytics account.');
  }
  
  // 2. Initialize Google Auth client with the refresh token.
  const oAuth2Client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  
  oAuth2Client.setCredentials({
    refresh_token: tokens.refreshToken,
  });

  // 3. Initialize Analytics client with the auth client
  const analyticsDataClient = new BetaAnalyticsDataClient({
    auth: oAuth2Client as any,
  });
  
  // 4. Run the report
  try {
    const [response] = await analyticsDataClient.runReport({
      property: `properties/${propertyId}`,
      dateRanges: [
        {
          startDate: dateRange.from.toISOString().split('T')[0],
          endDate: dateRange.to.toISOString().split('T')[0],
        },
      ],
      metrics: [
        { name: 'sessions' },
      ],
    });

    // 5. Format the response
    let totalSessions = '0';
    if (response.rows && response.rows.length > 0) {
      totalSessions = response.rows[0].metricValues?.[0].value ?? '0';
    }
    
    return { totalSessions };

  } catch (error: any) {
    console.error('GA4 API Error:', error);
    // Re-throw the original error message from the Google API client for detailed debugging on the front-end.
    throw new Error(error.message || 'An unknown error occurred while fetching the GA4 report.');
  }
}
