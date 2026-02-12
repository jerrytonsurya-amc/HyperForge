
'use server';

import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';

export async function fetchGscReport(
  refreshToken: string,
  siteUrl: string,
  dateRange: { from: Date | string; to: Date | string }
): Promise<{ totalClicks: number, totalImpressions: number }> {
  if (!refreshToken) {
    throw new Error('A valid refresh token is required.');
  }
  if (!siteUrl) {
    throw new Error('Site URL is required.');
  }

  const fromDate = new Date(dateRange.from);
  const toDate = new Date(dateRange.to);

  const oAuth2Client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  oAuth2Client.setCredentials({
    refresh_token: refreshToken,
  });
  
  const searchConsole = google.searchconsole({
      version: 'v1',
      auth: oAuth2Client,
  });

  let totalClicks = 0;
  let totalImpressions = 0;
  try {
    const response = await searchConsole.searchanalytics.query({
        siteUrl: siteUrl,
        requestBody: {
            startDate: fromDate.toISOString().split('T')[0],
            endDate: toDate.toISOString().split('T')[0],
            type: 'web',
        }
    });

    if (response.data.rows && response.data.rows.length > 0) {
        totalClicks = response.data.rows[0].clicks ?? 0;
        totalImpressions = response.data.rows[0].impressions ?? 0;
    }
    
    return { totalClicks, totalImpressions };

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
}
