
import { OAuth2Client } from 'google-auth-library';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');
  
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
    
    // **CRITICAL**: In a real application, you MUST securely store these tokens.
    // For this example, we are just logging them to the server console.
    // A good approach would be to encrypt the refresh_token and store it in Firestore
    // in a collection that is only accessible by the server (e.g., using Admin SDK or strict security rules).
    console.log('Access Token:', tokens.access_token);
    console.log('Refresh Token:', tokens.refresh_token);
    console.log('Token Expiry Date:', tokens.expiry_date);

    // Storing tokens would happen here. For example:
    // await saveGATokensForUser(userId, tokens);

    integrationPageUrl.searchParams.set('status', 'success');
    return NextResponse.redirect(integrationPageUrl);

  } catch (err: any) {
    console.error("Failed to exchange token:", err.message);
    integrationPageUrl.searchParams.set('status', 'error');
    integrationPageUrl.searchParams.set('message', 'Failed to exchange authorization code for tokens.');
    return NextResponse.redirect(integrationPageUrl);
  }
}
