
'use server';

import { BetaAnalyticsDataClient } from '@google-analytics/data';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { OAuth2Client } from 'google-auth-library';

interface Ga4ReportRow {
  pagePath: string;
  source: string;
  users: string;
  sessions: string;
}

export async function getGa4Report(
  userId: string,
  propertyId: string,
  dateRange: { from: Date; to: Date }
): Promise<Ga4ReportRow[]> {
  if (!userId) {
    throw new Error('User is not authenticated.');
  }
  if (!propertyId) {
    throw new Error('Google Analytics Property ID is required.');
  }

  // 1. Get tokens from Firestore
  const tokenDocRef = doc(db, 'ga4_tokens', userId);
  const tokenSnap = await getDoc(tokenDocRef);

  if (!tokenSnap.exists()) {
    throw new Error(
      'GA4 not connected. Please connect your Google Analytics account first.'
    );
  }

  const tokens = tokenSnap.data();

  if (!tokens.accessToken || !tokens.refreshToken) {
    throw new Error('Invalid tokens found in the database.');
  }
  
  // 2. Initialize Google Auth and Analytics clients
  const oAuth2Client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  oAuth2Client.setCredentials({
    access_token: tokens.accessToken,
    refresh_token: tokens.refreshToken,
    expiry_date: tokens.expiryDate,
  });

  const analyticsDataClient = new BetaAnalyticsDataClient({
    auth: oAuth2Client as any,
  });
  
  // Ensure access token is fresh
  await oAuth2Client.getAccessToken();

  // 3. Run the report
  try {
    const [response] = await analyticsDataClient.runReport({
      property: `properties/${propertyId}`,
      dateRanges: [
        {
          startDate: dateRange.from.toISOString().split('T')[0],
          endDate: dateRange.to.toISOString().split('T')[0],
        },
      ],
      dimensions: [
        { name: 'pagePath' },
        { name: 'sessionSourceMedium' },
      ],
      metrics: [
        { name: 'totalUsers' },
        { name: 'sessions' },
      ],
      orderBys: [
        {
          metric: { metricName: 'totalUsers' },
          desc: true,
        },
      ],
      limit: 50,
    });

    // 4. Format the response
    const reportRows: Ga4ReportRow[] = [];
    response.rows?.forEach((row) => {
      reportRows.push({
        pagePath: row.dimensionValues?.[0].value ?? 'N/A',
        source: row.dimensionValues?.[1].value ?? 'N/A',
        users: row.metricValues?.[0].value ?? '0',
        sessions: row.metricValues?.[1].value ?? '0',
      });
    });

    return reportRows;

  } catch (error: any) {
    console.error('GA4 API Error:', error);
    const errorMessage = (error.details || error.message || '').toLowerCase();

    if (errorMessage.includes('permission_denied') || errorMessage.includes('insufficient permissions')) {
      throw new Error('Permission Denied. Please check two things: 1) The connected Google account has at least "Viewer" access to this GA4 Property ID. 2) The "Google Analytics Data API" is enabled in your Google Cloud project.');
    }
    
    if (error.code === 3 || errorMessage.includes('invalid argument')) { 
      throw new Error(`Invalid argument provided to the GA4 API. This is often caused by an incorrect Property ID format. Please double-check your Property ID.`);
    }

    throw new Error(`Failed to fetch GA4 report: ${error.message || 'An unknown error occurred with the Google Analytics API.'}`);
  }
}
