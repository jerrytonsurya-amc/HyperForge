
import { NextResponse, type NextRequest } from 'next/server';
import HTMLtoDOCX from 'html-to-docx';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { htmlContent, fileName = 'document' } = body;

    if (!htmlContent) {
      return NextResponse.json({ message: 'htmlContent is required' }, { status: 400 });
    }

    const fileBuffer = await HTMLtoDOCX(htmlContent);

    const safeFileName = fileName.replace(/[^a-z0-9_.-]/gi, '_') || 'document';

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Disposition': `attachment; filename="${safeFileName}.docx"`,
        'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      },
    });
  } catch (error: any) {
    console.error('Error generating DOCX:', error);
    return NextResponse.json({ message: `Error generating DOCX: ${error.message}` }, { status: 500 });
  }
}
