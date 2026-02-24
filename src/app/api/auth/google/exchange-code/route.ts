
import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';

export async function POST(req: NextRequest) {
  try {
    const { code, state } = await req.json();

    if (!code) {
      return NextResponse.json({ message: 'Authorization code is missing.' }, { status: 400 });
    }
    if (!state) {
      return NextResponse.json({ message: 'State parameter is missing.' }, { status: 400 });
    }

    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET || !process.env.NEXT_PUBLIC_BASE_URL) {
      throw new Error("Missing Google OAuth server environment variables.");
    }
    
    const redirectUri = `${process.env.NEXT_PUBLIC_BASE_URL}/dashboard/ga4-integration/callback`;

    const oAuth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      redirectUri
    );

    const { tokens } = await oAuth2Client.getToken(code);
    oAuth2Client.setCredentials(tokens);
    
    const [stateUserId, service] = state.split('|');

    let sites: string[] | undefined = undefined;
    let initialReportSite: string | undefined = undefined;
    let initialTotalClicks: number | undefined = undefined;
    let initialTotalImpressions: number | undefined = undefined;
    
    let properties: { property: string, displayName: string }[] | undefined = undefined;
    let initialTotalSessions: number | undefined = undefined;
    let initialTotalLeads: number | undefined = undefined;
    let initialPropertyId: string | undefined = undefined;
    let initialTotalRevenue: number | undefined = undefined;

    if (service === 'gsc') {
        const searchConsole = google.searchconsole({
            version: 'v1',
            auth: oAuth2Client,
        });

        const sitesResponse = await searchConsole.sites.list({});
        if (sitesResponse.data.siteEntry) {
            sites = sitesResponse.data.siteEntry.map(entry => entry.siteUrl).filter((url): url is string => !!url);
        }

        if (sites && sites.length > 0) {
            initialReportSite = sites[0];
            const endDate = new Date();
            const startDate = new Date();
            startDate.setDate(endDate.getDate() - 29);

            const reportResponse = await searchConsole.searchanalytics.query({
                siteUrl: initialReportSite,
                requestBody: {
                    startDate: startDate.toISOString().split('T')[0],
                    endDate: endDate.toISOString().split('T')[0],
                    type: 'web',
                }
            });

            if (reportResponse.data.rows && reportResponse.data.rows.length > 0) {
                initialTotalClicks = reportResponse.data.rows[0].clicks ?? 0;
                initialTotalImpressions = reportResponse.data.rows[0].impressions ?? 0;
            } else {
                initialTotalClicks = 0;
                initialTotalImpressions = 0;
            }
        }
    } else if (service === 'ga4') {
        const analyticsAdmin = google.analyticsadmin({
            version: 'v1beta',
            auth: oAuth2Client,
            universeDomain: 'googleapis.com'
        });

        const analyticsData = google.analyticsdata({
            version: 'v1beta',
            auth: oAuth2Client,
            universeDomain: 'googleapis.com'
        });

        const accounts = await analyticsAdmin.accountSummaries.list();
        properties = accounts.data.accountSummaries
            ?.flatMap(summary => summary.propertySummaries)
            ?.filter(p => p?.property)
            ?.map(p => ({
                property: p!.property!,
                displayName: p!.displayName!,
            })) ?? [];
        
        if (properties.length > 0) {
            const propertyId = properties[0].property!.split('/')[1];
            initialPropertyId = propertyId;

            const reportResponse = await analyticsData.properties.runReport({
                property: `properties/${propertyId}`,
                requestBody: {
                    dateRanges: [{
                        startDate: '29daysAgo',
                        endDate: 'today',
                    }],
                    metrics: [{ name: 'sessions' }, { name: 'conversions' }],
                }
            });
            
            if (reportResponse.data.rows && reportResponse.data.rows.length > 0) {
                const metricHeaders = reportResponse.data.metricHeaders?.map(h => h.name) || [];
                const metricValues = reportResponse.data.rows[0].metricValues || [];
                
                const sessionsIndex = metricHeaders.indexOf('sessions');
                if (sessionsIndex > -1) {
                    initialTotalSessions = parseInt(metricValues[sessionsIndex].value ?? '0', 10);
                } else {
                    initialTotalSessions = 0;
                }
                
                const leadsIndex = metricHeaders.indexOf('conversions');
                if (leadsIndex > -1) {
                    initialTotalLeads = parseInt(metricValues[leadsIndex].value ?? '0', 10);
                } else {
                    initialTotalLeads = 0;
                }
            } else {
                initialTotalSessions = 0;
                initialTotalLeads = 0;
            }

            const revenueResponse = await analyticsData.properties.runReport({
                property: `properties/${propertyId}`,
                requestBody: {
                    dateRanges: [{ startDate: '29daysAgo', endDate: 'today', }],
                    metrics: [{ name: 'totalRevenue' }],
                    dimensionFilter: {
                        filter: {
                            fieldName: 'pagePath',
                            stringFilter: { matchType: 'CONTAINS', value: '/articles/' }
                        }
                    }
                }
            });

            if (revenueResponse.data.rows && revenueResponse.data.rows.length > 0) {
                initialTotalRevenue = parseFloat(revenueResponse.data.rows[0].metricValues?.[0].value ?? '0');
            } else {
                initialTotalRevenue = 0;
            }
        }
    }
    
    return NextResponse.json({
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiryDate: tokens.expiry_date,
        sites,
        initialReportSite,
        initialTotalClicks,
        initialTotalImpressions,
        properties,
        initialTotalSessions,
        initialTotalLeads,
        initialPropertyId,
        initialTotalRevenue,
    });

  } catch (err: any) {
    console.error("Failed to exchange code for token:", err.message);
    return NextResponse.json({ message: `Failed to exchange authorization code for tokens. Details: ${err.message}` }, { status: 500 });
  }
}
