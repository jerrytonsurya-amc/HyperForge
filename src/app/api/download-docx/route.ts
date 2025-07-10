
import { NextResponse, type NextRequest } from 'next/server';

// This functionality has been removed to resolve a build issue with the 'html-to-docx' package.
export async function POST(req: NextRequest) {
    return NextResponse.json({ message: 'This feature is currently unavailable.' }, { status: 404 });
}
