
import { OAuth2Client } from 'google-auth-library';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const { code } = await req.json();

    if (!code) {
      return NextResponse.json({ message: 'Authorization code is missing.' }, { status: 400 });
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
    
    return NextResponse.json({
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiryDate: tokens.expiry_date,
    });

  } catch (err: any) {
    console.error("Failed to exchange code for token:", err.message);
    return NextResponse.json({ message: 'Failed to exchange authorization code for tokens.' }, { status: 500 });
  }
}
