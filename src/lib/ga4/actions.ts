
'use server';

import { google } from 'googleapis';

export async function fetchGa4Report(
  refreshToken: string,
  propertyId: string,
  dateRange: { from: Date | string; to: Date | string }
): Promise<{ totalSessions: number }> {
  if (!refreshToken) {
    throw new Error('A valid refresh token is required.');
  }
  if (!propertyId) {
    throw new Error('Google Analytics Property ID is required.');
  }

  const oAuth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  
  oAuth2Client.setCredentials({
    refresh_token: refreshToken,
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
        metrics: [{ name: 'sessions' }],
      }
    });

    let totalSessions = 0;
    if (reportResponse.data.rows && reportResponse.data.rows.length > 0) {
        totalSessions = parseInt(reportResponse.data.rows[0].metricValues?.[0].value ?? '0', 10);
    }
    
    return { totalSessions };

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

export async function fetchGa4RevenueForArticles(
  refreshToken: string,
  propertyId: string,
  dateRange: { from: Date | string; to: Date | string },
  pageUrls?: string[]
): Promise<{ totalRevenue: number; totalLeads: number; totalSessions: number; }> {
  if (!refreshToken) {
    throw new Error('A valid refresh token is required.');
  }
  if (!propertyId) {
    throw new Error('Google Analytics Property ID is required.');
  }

  const oAuth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  
  oAuth2Client.setCredentials({
    refresh_token: refreshToken,
  });

  const analyticsData = google.analyticsdata({
    version: 'v1beta',
    auth: oAuth2Client,
    universeDomain: 'googleapis.com'
  });

  try {
    const fromDate = new Date(dateRange.from);
    const toDate = new Date(dateRange.to);

    const requestBody: any = { // Use 'any' to build dynamically
        dateRanges: [
            {
                startDate: fromDate.toISOString().split('T')[0],
                endDate: toDate.toISOString().split('T')[0],
            },
        ],
        metrics: [{ name: 'totalRevenue' }, { name: 'conversions' }, { name: 'sessions' }],
    };

    if (pageUrls && pageUrls.length > 0) {
        const pagePaths = pageUrls.map(url => {
            try {
                return new URL(url).pathname;
            } catch (e) {
                console.warn(`Invalid URL provided for GA4 filter: ${url}`);
                return null;
            }
        }).filter((path): path is string => path !== null);

        if (pagePaths.length > 0) {
            requestBody.dimensionFilter = {
                filter: {
                    fieldName: 'pagePath',
                    inListFilter: {
                        values: pagePaths
                    }
                }
            };
        }
    } else {
        // Fallback to original filter if no specific URLs are given
        requestBody.dimensionFilter = {
            filter: {
                fieldName: 'pagePath',
                stringFilter: {
                    matchType: 'CONTAINS',
                    value: '/articles/'
                }
            }
        };
    }
    
    const reportResponse = await analyticsData.properties.runReport({
        property: `properties/${propertyId}`,
        requestBody
    });
    
    let totalRevenue = 0;
    let totalLeads = 0;
    let totalSessions = 0;

    if (reportResponse.data.rows && reportResponse.data.rows.length > 0) {
        const metricHeaders = reportResponse.data.metricHeaders?.map(h => h.name) || [];
        const metricValues = reportResponse.data.rows[0].metricValues || [];
        
        const revenueIndex = metricHeaders.indexOf('totalRevenue');
        if (revenueIndex !== -1) {
            totalRevenue = parseFloat(metricValues[revenueIndex].value ?? '0');
        }

        const leadsIndex = metricHeaders.indexOf('conversions');
        if (leadsIndex !== -1) {
            totalLeads = parseInt(metricValues[leadsIndex].value ?? '0', 10);
        }

        const sessionsIndex = metricHeaders.indexOf('sessions');
        if (sessionsIndex !== -1) {
            totalSessions = parseInt(metricValues[sessionsIndex].value ?? '0', 10);
        }
    }

    return { totalRevenue, totalLeads, totalSessions };

  } catch (error: any) {
    console.error('GA4 Revenue Report API Error:', error);
    let detailedErrorMessage = 'An error occurred while fetching the GA4 Revenue report. ';
    if (error.code === 403) {
      detailedErrorMessage = 'Permission Denied by Google. Please check that the "Google Analytics Data API" is enabled in your Google Cloud project and that the connected account has viewer permissions for this property.';
    } else {
      detailedErrorMessage += `Details: ${error.message || 'Unknown error.'}`;
    }
    throw new Error(detailedErrorMessage);
  }
}
