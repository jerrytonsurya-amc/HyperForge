
'use server';

import { BetaAnalyticsDataClient } from '@google-analytics/data';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { OAuth2Client } from 'google-auth-library';
import { google } from 'googleapis';

export async function fetchAndSaveGa4Report(
  userId: string,
  propertyId: string,
  dateRange: { from: Date; to: Date }
): Promise<void> {
  if (!userId) {
    throw new Error('User is not authenticated.');
  }
  if (!propertyId) {
    throw new Error('Google Analytics Property ID is required.');
  }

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
  
  const oAuth2Client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  
  oAuth2Client.setCredentials({
    refresh_token: tokens.refreshToken,
  });

  const analyticsDataClient = new BetaAnalyticsDataClient({
    auth: oAuth2Client,
    universeDomain: "googleapis.com"
  });
  
  try {
    const [response] = await analyticsDataClient.runReport({
      property: `properties/${propertyId}`,
      dateRanges: [
        {
          startDate: dateRange.from.toISOString().split('T')[0],
          endDate: dateRange.to.toISOString().split('T')[0],
        },
      ],
      dimensions: [{ name: 'country' }],
      metrics: [
        { name: 'sessions' },
      ],
      orderBys: [{
          metric: {
            metricName: 'sessions'
          },
          desc: true
      }]
    });

    const locationReport = response.rows?.map(row => ({
        country: row.dimensionValues?.[0].value ?? 'N/A',
        sessions: row.metricValues?.[0].value ?? '0',
    })) ?? [];
    
    await updateDoc(tokenDocRef, {
        initialLocationReport: locationReport,
        initialPropertyId: propertyId,
        updatedAt: serverTimestamp(),
    });

  } catch (error: any) {
    console.error('GA4 API Error:', error);
    let detailedErrorMessage = 'An error occurred while fetching the GA4 report. ';
    if (error.code === 403) {
      detailedErrorMessage = 'Permission Denied by Google. Please check that the "Google Analytics Data API" is enabled in your Google Cloud project and that the connected account has viewer permissions for this property.';
    } else {
      detailedErrorMessage += `Details: ${error.message || 'Unknown error.'}`;
    }
    throw new Error(detailedErrorMessage);
  }
}
