
import { OAuth2Client } from 'google-auth-library';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');
  const userId = url.searchParams.get('state'); // Read user ID from state

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;
  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_BASE_URL environment variable is not set.");
  }

  const integrationPageUrl = new URL('/dashboard/ga4-integration', baseUrl);

  if (error) {
    console.error('OAuth Error:', error);
    integrationPageUrl.searchParams.set('status', 'error');
    integrationPageUrl.searchParams.set('message', 'Authorization was denied.');
    return NextResponse.redirect(integrationPageUrl);
  }

  if (!code) {
    integrationPageUrl.searchParams.set('status', 'error');
    integrationPageUrl.searchParams.set('message', 'Missing authorization code from Google.');
    return NextResponse.redirect(integrationPageUrl);
  }

  if (!userId) {
    integrationPageUrl.searchParams.set('status', 'error');
    integrationPageUrl.searchParams.set('message', 'User could not be identified for saving tokens.');
    return NextResponse.redirect(integrationPageUrl);
  }

  try {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
      throw new Error("Missing Google OAuth server environment variables.");
    }
    
    const redirectUri = `${baseUrl}/api/auth/google/callback`;

    const oAuth2Client = new OAuth2Client(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      redirectUri
    );

    const { tokens } = await oAuth2Client.getToken(code);
    
    // Save tokens to Firestore
    const tokenDocRef = doc(db, 'ga4_tokens', userId);
    await setDoc(tokenDocRef, {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiryDate: tokens.expiry_date,
      updatedAt: serverTimestamp(),
    }, { merge: true });

    integrationPageUrl.searchParams.set('status', 'success');
    return NextResponse.redirect(integrationPageUrl);

  } catch (err: any) {
    console.error("Failed to exchange token:", err.message);
    integrationPageUrl.searchParams.set('status', 'error');
    integrationPageUrl.searchParams.set('message', 'Failed to exchange authorization code for tokens.');
    return NextResponse.redirect(integrationPageUrl);
  }
}
