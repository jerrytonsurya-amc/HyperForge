
'use server';

import { google } from 'googleapis';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { OAuth2Client } from 'google-auth-library';
import type { GscReportRow } from '@/lib/firebase/firestoreService';

/**
 * Fetches a report from Google Search Console and saves it to Firestore.
 * This function is designed to be called as a server-side mutation.
 */
export async function fetchAndSaveGscReport(
  userId: string,
  siteUrl: string,
  dateRange: { from: Date | string; to: Date | string }
): Promise<void> {
  if (!userId) {
    throw new Error('User is not authenticated.');
  }
  if (!siteUrl) {
    throw new Error('Site URL is required.');
  }

  // Convert string dates that come from the client back to Date objects
  const fromDate = new Date(dateRange.from);
  const toDate = new Date(dateRange.to);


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

  // 2. Initialize Google Auth client
  const oAuth2Client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  oAuth2Client.setCredentials({
    refresh_token: tokens.refreshToken,
  });
  
  const searchConsole = google.searchconsole({
      version: 'v1',
      auth: oAuth2Client,
  });

  // 3. Run the report
  let reportRows: GscReportRow[] = [];
  try {
    const response = await searchConsole.searchanalytics.query({
        siteUrl: siteUrl,
        requestBody: {
            startDate: fromDate.toISOString().split('T')[0],
            endDate: toDate.toISOString().split('T')[0],
            dimensions: ['page'],
            type: 'web',
            rowLimit: 250,
        }
    });

    if (response.data.rows) {
        reportRows = response.data.rows.map(row => ({
            page: row.keys?.[0] ?? 'N/A',
            clicks: row.clicks ?? 0,
            impressions: row.impressions ?? 0,
            ctr: row.ctr ?? 0,
            position: row.position ?? 0,
        }));
    }

  } catch (error: any) {
    console.error('GSC API Error:', error);
    let detailedErrorMessage = 'An error occurred while fetching the GSC report. ';
    if (error.code === 403) {
      detailedErrorMessage = 'Permission Denied by Google. Please check the following and try again:\n1. The "Google Search Console API" must be enabled in your Google Cloud project.\n2. The connected Google account must have at least "Viewer" permissions for the selected site in Google Search Console.\n3. Try disconnecting and reconnecting your account from the Google Integrations page.';
    } else {
      detailedErrorMessage += `Details: ${error.message || 'Unknown error.'}`;
    }
    throw new Error(detailedErrorMessage);
  }

  // 4. Save the new report to Firestore
  try {
    await updateDoc(tokenDocRef, {
      initialReport: reportRows,
      initialReportSite: siteUrl,
      updatedAt: serverTimestamp(),
    });
  } catch (error: any) {
    console.error('Firestore Update Error:', error);
    throw new Error('Failed to save the updated GSC report to the database.');
  }
}
