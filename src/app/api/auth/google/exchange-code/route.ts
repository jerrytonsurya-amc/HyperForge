
import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';
import { addDays, format } from 'date-fns';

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
    let initialReport: any[] | undefined = undefined;
    let initialReportSite: string | undefined = undefined;
    
    let properties: { property: string, displayName: string }[] | undefined = undefined;
    let initialLocationReport: { country: string; sessions: string }[] | undefined = undefined;
    let initialPropertyId: string | undefined = undefined;

    if (service === 'gsc') {
        oAuth2Client.setCredentials(tokens);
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
            const startDate = format(addDays(new Date(), -29), 'yyyy-MM-dd');
            const endDate = format(new Date(), 'yyyy-MM-dd');
            
            const reportResponse = await searchConsole.searchanalytics.query({
                siteUrl: initialReportSite,
                requestBody: {
                    startDate,
                    endDate,
                    dimensions: ['page'],
                    type: 'web',
                    rowLimit: 250,
                }
            });

            if (reportResponse.data.rows) {
                initialReport = reportResponse.data.rows.map(row => ({
                    page: row.keys?.[0] ?? 'N/A',
                    clicks: row.clicks ?? 0,
                    impressions: row.impressions ?? 0,
                    ctr: row.ctr ?? 0,
                    position: row.position ?? 0
                }));
            }
        }
    } else if (service === 'ga4') {
        oAuth2Client.setCredentials(tokens);

        const analyticsAdmin = google.analyticsadmin({
            version: 'v1beta',
            auth: oAuth2Client,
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

            const analyticsData = google.analyticsdata({
                version: 'v1beta',
                auth: oAuth2Client
            });

            const reportResponse = await analyticsData.properties.runReport({
                property: `properties/${propertyId}`,
                requestBody: {
                    dateRanges: [{
                        startDate: '29daysAgo',
                        endDate: 'today',
                    }],
                    dimensions: [{ name: 'country' }],
                    metrics: [{ name: 'sessions' }],
                    orderBys: [{
                        metric: {
                            metricName: 'sessions'
                        },
                        desc: true
                    }]
                }
            });
            
            initialLocationReport = reportResponse.data.rows?.map(row => ({
                country: row.dimensionValues?.[0].value ?? 'N/A',
                sessions: row.metricValues?.[0].value ?? '0',
            })) ?? [];
        }
    }
    
    return NextResponse.json({
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiryDate: tokens.expiry_date,
        sites,
        initialReport,
        initialReportSite,
        properties,
        initialLocationReport,
        initialPropertyId,
    });

  } catch (err: any) {
    console.error("Failed to exchange code for token:", err.message);
    return NextResponse.json({ message: `Failed to exchange authorization code for tokens. Details: ${err.message}` }, { status: 500 });
  }
}
