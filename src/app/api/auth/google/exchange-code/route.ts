
import { OAuth2Client } from 'google-auth-library';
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

    const oAuth2Client = new OAuth2Client(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      redirectUri
    );

    const { tokens } = await oAuth2Client.getToken(code);
    
    const [stateUserId, service] = state.split('|');

    let sites: string[] | undefined = undefined;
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
    }
    
    return NextResponse.json({
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiryDate: tokens.expiry_date,
        sites: sites,
    });

  } catch (err: any) {
    console.error("Failed to exchange code for token:", err.message);
    return NextResponse.json({ message: 'Failed to exchange authorization code for tokens.' }, { status: 500 });
  }
}
