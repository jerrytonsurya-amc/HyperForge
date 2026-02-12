
'use server';

import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { google } from 'googleapis';

export async function fetchAndSaveGa4Report(
  userId: string,
  propertyId: string,
  dateRange: { from: Date | string; to: Date | string }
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
  
  const oAuth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  
  oAuth2Client.setCredentials({
    refresh_token: tokens.refreshToken,
  });

  const analyticsData = google.analyticsdata({
    version: 'v1beta',
    auth: oAuth2Client,
    universeDomain: 'googleapis.com'
  });
  
  try {
    const fromDate = new Date(dateRange.from);
    const toDate = new Date(dateRange.to);

    const reportResponse = await analyticsData.properties.runReport({
      property: `properties/${propertyId}`,
      requestBody: {
        dateRanges: [
          {
            startDate: fromDate.toISOString().split('T')[0],
            endDate: toDate.toISOString().split('T')[0],
          },
        ],
        metrics: [
          { name: 'sessions' },
        ],
      }
    });

    let totalSessions = 0;
    if (reportResponse.data.rows && reportResponse.data.rows.length > 0) {
        totalSessions = parseInt(reportResponse.data.rows[0].metricValues?.[0].value ?? '0', 10);
    }
    
    await updateDoc(tokenDocRef, {
        initialTotalSessions: totalSessions,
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
