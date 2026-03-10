

'use server';

import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';

export interface GscReportRow {
  page: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface GscKeywordReportRow {
  keyword: string;
  page: string;
  clicks: number;
}

function escapeRegex(string: string): string {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function fetchGscReport(
  refreshToken: string,
  siteUrl: string,
  dateRange: { from: Date | string; to: Date | string },
  pageUrls?: string[]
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

  const requestBody: any = {
      startDate: fromDate.toISOString().split('T')[0],
      endDate: toDate.toISOString().split('T')[0],
      type: 'web',
  };

  if (pageUrls && pageUrls.length > 0) {
      const pageRegex = pageUrls.map(escapeRegex).join('|');
      requestBody.dimensionFilterGroups = [{
          filters: [{
              dimension: 'page',
              operator: 'includingRegex',
              expression: pageRegex,
          }]
      }];
  }

  let totalClicks = 0;
  let totalImpressions = 0;
  try {
    const response = await searchConsole.searchanalytics.query({
        siteUrl: siteUrl,
        requestBody: requestBody,
    });

    if (response.data.rows && response.data.rows.length > 0) {
        totalClicks = response.data.rows.reduce((sum, row) => sum + (row.clicks ?? 0), 0);
        totalImpressions = response.data.rows.reduce((sum, row) => sum + (row.impressions ?? 0), 0);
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

export async function fetchGscPageReport(
  refreshToken: string,
  siteUrl: string,
  dateRange: { from: Date | string; to: Date | string }
): Promise<GscReportRow[]> {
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

  try {
    const response = await searchConsole.searchanalytics.query({
        siteUrl: siteUrl,
        requestBody: {
            startDate: fromDate.toISOString().split('T')[0],
            endDate: toDate.toISOString().split('T')[0],
            type: 'web',
            dimensions: ['page'],
        }
    });

    if (response.data.rows) {
        return response.data.rows.map(row => ({
            page: row.keys?.[0] ?? 'Unknown Page',
            clicks: row.clicks ?? 0,
            impressions: row.impressions ?? 0,
            ctr: row.ctr ?? 0,
            position: row.position ?? 0,
        })).sort((a, b) => b.clicks - a.clicks);
    }
    
    return [];

  } catch (error: any) {
    console.error('GSC Page Report API Error:', error);
    let detailedErrorMessage = 'An error occurred while fetching the GSC page report. ';
    if (error.code === 403) {
      detailedErrorMessage = 'Permission Denied by Google. Please check the following and try again:\n1. The "Google Search Console API" must be enabled in your Google Cloud project.\n2. The connected Google account must have at least "Viewer" permissions for the selected site in Google Search Console.\n3. Try disconnecting and reconnecting your account from the Google Integrations page.';
    } else {
      detailedErrorMessage += `Details: ${error.message || 'Unknown error.'}`;
    }
    throw new Error(detailedErrorMessage);
  }
}

export async function fetchGscTopKeywordsReport(
  refreshToken: string,
  siteUrl: string,
  dateRange: { from: Date | string; to: Date | string }
): Promise<GscKeywordReportRow[]> {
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

  try {
    const response = await searchConsole.searchanalytics.query({
        siteUrl: siteUrl,
        requestBody: {
            startDate: fromDate.toISOString().split('T')[0],
            endDate: toDate.toISOString().split('T')[0],
            type: 'web',
            dimensions: ['query', 'page'],
            rowLimit: 25000, // Fetch more rows to ensure we get enough after filtering
        }
    });

    if (response.data.rows) {
        const articleKeywords = response.data.rows
            .map(row => ({
                keyword: row.keys?.[0] ?? 'Unknown Keyword',
                page: row.keys?.[1] ?? 'Unknown Page',
                clicks: row.clicks ?? 0,
            }))
            .filter(row => row.page.includes('/articles/'));
        
        return articleKeywords.sort((a, b) => b.clicks - a.clicks);
    }
    
    return [];

  } catch (error: any) {
    console.error('GSC Top Keywords Report API Error:', error);
    let detailedErrorMessage = 'An error occurred while fetching the GSC Top Keywords report. ';
    if (error.code === 403) {
      detailedErrorMessage = 'Permission Denied by Google. Please check the following and try again:\n1. The "Google Search Console API" must be enabled in your Google Cloud project.\n2. The connected Google account must have at least "Viewer" permissions for the selected site in Google Search Console.\n3. Try disconnecting and reconnecting your account from the Google Integrations page.';
    } else {
      detailedErrorMessage += `Details: ${error.message || 'Unknown error.'}`;
    }
    throw new Error(detailedErrorMessage);
  }
}


export async function fetchGscKeywordMetrics(
  refreshToken: string,
  siteUrl: string,
  dateRange: { from: Date | string; to: Date | string },
  keyword: string
): Promise<{ clicks: number; impressions: number; ctr: number; position: number }> {
    if (!refreshToken) {
        throw new Error('A valid refresh token is required.');
    }
    if (!siteUrl) {
        throw new Error('Site URL is required.');
    }
    if (!keyword) {
        throw new Error('Keyword is required.');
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

    try {
        const response = await searchConsole.searchanalytics.query({
            siteUrl: siteUrl,
            requestBody: {
                startDate: fromDate.toISOString().split('T')[0],
                endDate: toDate.toISOString().split('T')[0],
                type: 'web',
                dimensions: ['query'],
                dimensionFilterGroups: [{
                    filters: [{
                        dimension: 'query',
                        operator: 'equals',
                        expression: keyword,
                    }]
                }],
            }
        });

        if (response.data.rows && response.data.rows.length > 0) {
            const row = response.data.rows[0];
            return {
                clicks: row.clicks ?? 0,
                impressions: row.impressions ?? 0,
                ctr: row.ctr ?? 0,
                position: row.position ?? 0,
            };
        }
        
        return { clicks: 0, impressions: 0, ctr: 0, position: 0 };

    } catch (error: any) {
        console.error('GSC Keyword Metrics API Error:', error);
        let detailedErrorMessage = 'An error occurred while fetching keyword metrics from GSC. ';
        if (error.code === 403) {
            detailedErrorMessage = 'Permission Denied by Google. Please check your GSC API permissions.';
        } else {
            detailedErrorMessage += `Details: ${error.message || 'Unknown error.'}`;
        }
        throw new Error(detailedErrorMessage);
    }
}

export async function fetchPageSpeedScore(url: string): Promise<number | null> {
  try {
    const apiKey = process.env.PAGESPEED_API_KEY; 
    
    const pagespeedonline = google.pagespeedonline('v5');

    const response = await pagespeedonline.pagespeedapi.runpagespeed({
      url,
      strategy: 'DESKTOP',
      category: ['PERFORMANCE'],
      key: apiKey,
    });

    const performanceScore = response.data.lighthouseResult?.categories?.performance?.score;

    if (typeof performanceScore === 'number') {
      return Math.round(performanceScore * 100);
    }

    return null;
  } catch (error: any) {
    console.error(`Failed to fetch PageSpeed score for ${url}: ${error.message}`);
    return null; 
  }
}
