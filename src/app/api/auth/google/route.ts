import { OAuth2Client } from 'google-auth-library';
import { NextRequest, NextResponse } from 'next/server';

const SCOPES = {
    ga4: 'https://www.googleapis.com/auth/analytics.readonly',
    gsc: 'https://www.googleapis.com/auth/webmasters.readonly',
};

export async function GET(req: NextRequest) {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    throw new Error("Missing Google OAuth environment variables.");
  }
  
  const redirectUri = `${process.env.NEXT_PUBLIC_BASE_URL}/dashboard/ga4-integration/callback`;

  if (!process.env.NEXT_PUBLIC_BASE_URL) {
    throw new Error("NEXT_PUBLIC_BASE_URL environment variable is not set.");
  }
  
  const userId = req.nextUrl.searchParams.get('userId');
  const service = req.nextUrl.searchParams.get('service') as keyof typeof SCOPES | null;

  if (!userId) {
      return NextResponse.json({ message: 'User ID is missing.' }, { status: 400 });
  }
  if (!service || !SCOPES[service]) {
      return NextResponse.json({ message: 'A valid service (ga4 or gsc) must be specified.' }, { status: 400 });
  }

  const oAuth2Client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    redirectUri
  );

  const authorizeUrl = oAuth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES[service],
    prompt: 'consent',
    state: `${userId}|${service}`, // Pass user ID and service in state parameter
  });

  return NextResponse.redirect(authorizeUrl);
}
